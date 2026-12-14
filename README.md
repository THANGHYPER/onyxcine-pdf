# onyxcine-pdf

Zero-dependency TypeScript/JavaScript SDK for [Onyxcine PDF API](https://onyxcine.com/pdf) — generate invoices, receipts, AI markdown reports, proposals, certificates, HTML/URL PDFs, and `1200x630` Open Graph social cards from Cloudflare Workers, Next.js App Router, Vercel Edge, or Node.js without bundling Chromium/Puppeteer.

- **Playground & Free API Key (50 renders/mo, 15s Email OTP):** https://onyxcine.com/pdf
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

## License

MIT
