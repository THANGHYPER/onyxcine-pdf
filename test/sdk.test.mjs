import assert from "node:assert/strict";
import http from "node:http";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const require = createRequire(import.meta.url);
const pkgRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("ESM and CJS entrypoints expose OnyxcinePdf, render all modes, retry 503, and enforce guards", async () => {
  const esm = await import(pathToFileURL(path.join(pkgRoot, "dist/index.mjs")).href);
  const cjs = require(path.join(pkgRoot, "dist/index.cjs"));
  assert.equal(typeof esm.OnyxcinePdf, "function");
  assert.equal(typeof cjs.OnyxcinePdf, "function");

  let failOnceWith503 = true;
  const server = http.createServer((req, res) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      const body = raw ? JSON.parse(raw) : null;

      if (req.url === "/api/v1/pdf/templates" && req.method === "GET") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: true, count: 6, templates: [{ id: "invoice", name: "Invoice", description: "Tax invoice", sampleData: {} }] }));
        return;
      }

      if (failOnceWith503 && req.url === "/api/v1/pdf") {
        failOnceWith503 = false;
        res.writeHead(503, { "Content-Type": "application/json", "Retry-After": "1" });
        res.end(JSON.stringify({ ok: false, error: "queue_busy" }));
        return;
      }

      if (req.url === "/api/v1/pdf" && req.method === "POST") {
        if (body?.html === "FAIL_402") {
          res.writeHead(402, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ ok: false, error: "credits_exhausted", message: "Out of credits oxpdf_live_tok_999", creditsRemaining: 0 }));
          return;
        }
        res.writeHead(200, {
          "Content-Type": "application/pdf",
          "Content-Disposition": 'inline; filename="invoice.pdf"',
          "X-Onyxcine-Credits-Remaining": "49",
          "X-Onyxcine-Render-Ms": "240",
          "X-Onyxcine-Queue-Wait-Ms": "0",
        });
        res.end(Buffer.from("%PDF-1.4\n%SDK\n"));
        return;
      }

      if (req.url === "/api/v1/screenshot" && req.method === "POST") {
        res.writeHead(200, {
          "Content-Type": "image/png",
          "Content-Disposition": 'inline; filename="og-card.png"',
          "X-Onyxcine-Credits-Remaining": "48",
          "X-Onyxcine-Render-Ms": "510",
        });
        res.end(Buffer.from("PNGmockDATA"));
        return;
      }

      res.writeHead(404);
      res.end("Not found");
    });
  });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const client = new esm.OnyxcinePdf({ apiKey: "oxpdf_live_tok_999", baseUrl });

    const list = await client.listTemplates();
    assert.equal(list.count, 6);

    // Also verifies 503 Retry-After recovery on first call
    const inv = await client.renderTemplate("invoice", { invoiceNumber: "INV-1" }, { format: "letter" });
    assert.equal(inv.contentType, "application/pdf");
    assert.equal(inv.filename, "invoice.pdf");
    assert.equal(inv.creditsRemaining, 49);
    assert.equal(inv.renderMs, 240);
    assert.equal(Buffer.from(inv.toBase64(), "base64").toString("utf8"), "%PDF-1.4\n%SDK\n");

    const md = await client.renderMarkdown({ markdown: "# Executive Report" });
    assert.equal(md.byteLength > 0, true);

    const html = await client.renderHtml({ html: "<h1>Hello</h1>" });
    assert.equal(html.byteLength > 0, true);

    const urlPdf = await client.renderUrl({ url: "https://example.com" });
    assert.equal(urlPdf.byteLength > 0, true);

    const og = await client.renderOgImage({ template: "og-card", data: { title: "Hi" } });
    assert.equal(og.contentType, "image/png");

    // Verify CJS entrypoint works too
    const cjsClient = new cjs.OnyxcinePdf({ apiKey: "oxpdf_live_tok_999", baseUrl });
    const cjsRes = await cjsClient.renderHtml({ html: "<p>CJS</p>" });
    assert.equal(cjsRes.contentType, "application/pdf");

    // Guards
    assert.throws(() => new esm.OnyxcinePdf({ apiKey: "k", baseUrl: "http://evil.example" }), /must use https:\/\//i);
    await assert.rejects(
      new esm.OnyxcinePdf({ apiKey: "", baseUrl }).renderHtml({ html: "<p>x</p>" }),
      /Missing Onyxcine PDF API key/i,
    );
    await assert.rejects(client.renderUrl({ url: "http://127.0.0.1/secret" }), /blocked local or private host/i);
    await assert.rejects(
      client.renderHtml({ html: "FAIL_402" }),
      (err) => {
        assert.ok(err instanceof esm.OnyxcinePdfError);
        assert.equal(err.status, 402);
        assert.equal(err.code, "credits_exhausted");
        assert.equal(err.creditsRemaining, 0);
        assert.ok(err.message.includes("[REDACTED]"));
        assert.ok(!err.message.includes("oxpdf_live_tok_999"));
        return true;
      },
    );
  } finally {
    server.close();
  }
});
