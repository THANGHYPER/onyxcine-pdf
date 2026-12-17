# onyxcine-pdf

Zero-dependency TypeScript/JavaScript SDK for [Onyxcine PDF API](https://onyxcine.com/pdf) — generate invoices, receipts, AI markdown reports, proposals, certificates, HTML/URL PDFs, and `1200x630` Open Graph social cards from Cloudflare Workers, Next.js App Router, Vercel Edge, or Node.js without bundling Chromium/Puppeteer.

- **Playground & Free API Key (50 renders/mo, 15s Email OTP, code `FOUNDING15` for 15% off direct plans):** https://onyxcine.com/pdf
- **RapidAPI Hub (1-Click PayPal / Card Billing):** https://rapidapi.com/StudioOnyxcine/api/onyxcine-pdf-og-image-api
- **API Reference:** https://onyxcine.com/pdf/docs
- **Serverless Bundle & TCO Benchmark (CC-BY-4.0):** https://onyxcine.com/pdf/benchmark
- **Support:** support@onyxcine.com

## Install

```bash
npm install onyxcine-pdf
```

Zero runtime dependencies (`0 KB` Chromium overhead — uses native `fetch()`). Supports both ESM (`import`) and CommonJS (`require`).

## Quick Start

```ts
import { OnyxcinePdf } from "onyxcine-pdf";

const pdfClient = new OnyxcinePdf({
  apiKey: process.env.ONYXCINE_PDF_API_KEY,
});

// 1. Render a structured commercial invoice PDF
const invoice = await pdfClient.renderTemplate("invoice", {
  brandName: "Northstar Creative LLC",
  invoiceNumber: "INV-2026-001",
  currency: "$",
  items: [{ description: "Monthly Retainer", qty: 1, unitPrice: 950 }],
});

// 2. Convert LLM Markdown (with GFM tables) to a styled PDF
const report = await pdfClient.renderMarkdown({
  title: "Q4 Executive Summary",
  brandName: "Onyxcine Studio",
  markdown: "| Metric | Value |\n|---|---|\n| Startup | 20 ms |\n| Bundle | 0 KB |",
});

// 3. Render custom HTML/CSS or a 1200x630 Open Graph card
const ogCard = await pdfClient.renderOgImage({
  template: "og-card",
  data: { brandName: "Onyxcine", title: "Serverless PDF API" },
  options: { type: "png" },
});
```

## Related Open-Source Ecosystem

- **GitHub Action (CI/CD — Official Marketplace):** [`onyxcine-pdf-action`](https://github.com/marketplace/actions/onyxcine-pdf-og-image-generator) · [Repo](https://github.com/THANGHYPER/onyxcine-pdf-action)
- **MCP Server (`npx -y onyxcine-pdf-mcp`):** [`onyxcine-pdf-mcp`](https://github.com/THANGHYPER/onyxcine-pdf-mcp)
- **n8n Community Node (`npm i n8n-nodes-onyxcine-pdf`):** [`n8n-nodes-onyxcine-pdf`](https://github.com/THANGHYPER/n8n-nodes-onyxcine-pdf)
- **6 Typed JSON Templates & Next.js Starter:** [`nextjs-invoice-pdf-templates`](https://github.com/THANGHYPER/nextjs-invoice-pdf-templates)

## License

MIT
