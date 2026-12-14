export type PdfTemplateId = "invoice" | "receipt" | "ai-report" | "proposal" | "certificate";

export interface PdfRenderOptions {
  format?: "a4" | "letter";
  landscape?: boolean;
  marginTop?: string;
  marginRight?: string;
  marginBottom?: string;
  marginLeft?: string;
  printBackground?: boolean;
}

export interface ScreenshotOptions {
  type?: "png" | "webp";
  width?: number;
  height?: number;
  fullPage?: boolean;
}

export interface RenderMarkdownParams {
  markdown: string;
  title?: string;
  subtitle?: string;
  brandName?: string;
  accentColor?: string;
  footerText?: string;
  options?: PdfRenderOptions;
}

export interface RenderHtmlParams {
  html: string;
  options?: PdfRenderOptions;
}

export interface RenderUrlParams {
  url: string;
  options?: PdfRenderOptions;
}

export interface RenderOgImageParams {
  template?: "og-card";
  data?: Record<string, unknown>;
  html?: string;
  url?: string;
  options?: ScreenshotOptions;
}

export interface PdfTemplateInfo {
  id: string;
  name: string;
  description: string;
  sampleData: Record<string, unknown>;
}

export interface TemplateListResponse {
  ok: boolean;
  count: number;
  templates: PdfTemplateInfo[];
}

export interface RenderResult {
  bytes: Uint8Array;
  contentType: string;
  filename: string;
  byteLength: number;
  renderMs?: number;
  queueWaitMs?: number;
  creditsRemaining?: number;
  toBase64(): string;
}

export interface OnyxcinePdfConfig {
  apiKey?: string;
  baseUrl?: string;
  timeoutMs?: number;
  retryOnBusy?: boolean;
  fetch?: typeof fetch;
}

export class OnyxcinePdfError extends Error {
  readonly status: number;
  readonly code: string;
  readonly creditRefunded?: boolean;
  readonly creditsRemaining?: number;
  readonly retryAfterSec?: number;

  constructor(
    message: string,
    details: {
      status: number;
      code: string;
      creditRefunded?: boolean;
      creditsRemaining?: number;
      retryAfterSec?: number;
    },
  ) {
    super(message);
    this.name = "OnyxcinePdfError";
    this.status = details.status;
    this.code = details.code;
    this.creditRefunded = details.creditRefunded;
    this.creditsRemaining = details.creditsRemaining;
    this.retryAfterSec = details.retryAfterSec;
  }
}

const DEFAULT_BASE_URL = "https://onyxcine.com";
const DEFAULT_TIMEOUT_MS = 35_000;

export function validateBaseUrl(raw: string): string {
  const clean = String(raw || DEFAULT_BASE_URL).trim().replace(/\/+$/, "");
  let parsed: URL;
  try {
    parsed = new URL(clean);
  } catch {
    throw new Error("Invalid Onyxcine baseUrl.");
  }
  const host = parsed.hostname.toLowerCase();
  const isLocalHttp =
    parsed.protocol === "http:" && (host === "localhost" || host === "127.0.0.1" || host === "[::1]");
  if (parsed.protocol !== "https:" && !isLocalHttp) {
    throw new Error("Onyxcine baseUrl must use https:// (plaintext http is only allowed for localhost).");
  }
  return clean;
}

function isPrivateIpv4(host: string): boolean {
  const m = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return false;
  const [a, b] = [Number(m[1]), Number(m[2])];
  if (a === 10 || a === 127 || a === 0) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  return false;
}

function validateTargetUrl(raw: string): string {
  const clean = String(raw || "").trim();
  let parsed: URL;
  try {
    parsed = new URL(clean);
  } catch {
    throw new Error("Target URL is not a valid URL.");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("Target URL must start with https:// or http://.");
  }
  if (parsed.username || parsed.password) {
    throw new Error("Target URL must not contain embedded credentials.");
  }
  if (parsed.port && parsed.port !== "80" && parsed.port !== "443") {
    throw new Error("Target URL uses a disallowed port.");
  }
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".onion") ||
    host.endsWith(".arpa") ||
    isPrivateIpv4(host) ||
    host === "::1" ||
    host.startsWith("fc") ||
    host.startsWith("fd") ||
    host.startsWith("fe80") ||
    host.startsWith("::ffff:")
  ) {
    throw new Error("Target URL points to a blocked local or private host.");
  }
  return parsed.toString();
}

function bytesToBase64(bytes: Uint8Array): string {
  const globalBuf = (globalThis as {
    Buffer?: { from(data: Uint8Array): { toString(encoding: string): string } };
  }).Buffer;
  if (typeof globalBuf !== "undefined") {
    return globalBuf.from(bytes).toString("base64");
  }
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function parseFilename(disposition: string | null, fallback: string): string {
  const match = disposition?.match(/filename="([^"]+)"/i);
  return match?.[1] || fallback;
}

function redactKey(text: string, apiKey: string): string {
  if (!apiKey) return text;
  return text.split(apiKey).join("[REDACTED]");
}

function readEnvApiKey(): string {
  const g = globalThis as { process?: { env?: Record<string, string | undefined> } };
  return (g.process?.env?.ONYXCINE_PDF_API_KEY || "").trim();
}

export class OnyxcinePdf {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly retryOnBusy: boolean;
  private readonly fetchImpl: typeof fetch;

  constructor(config: OnyxcinePdfConfig = {}) {
    this.apiKey = String(config.apiKey ?? readEnvApiKey()).trim();
    this.baseUrl = validateBaseUrl(config.baseUrl ?? DEFAULT_BASE_URL);
    this.timeoutMs = typeof config.timeoutMs === "number" && config.timeoutMs > 0 ? config.timeoutMs : DEFAULT_TIMEOUT_MS;
    this.retryOnBusy = config.retryOnBusy !== false;
    this.fetchImpl = config.fetch ?? globalThis.fetch;
  }

  async listTemplates(): Promise<TemplateListResponse> {
    const res = await this.fetchImpl(`${this.baseUrl}/api/v1/pdf/templates`, {
      method: "GET",
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => `HTTP ${res.status}`);
      throw new OnyxcinePdfError(redactKey(txt, this.apiKey), { status: res.status, code: "templates_error" });
    }
    return (await res.json()) as TemplateListResponse;
  }

  async renderTemplate(
    template: PdfTemplateId,
    data: Record<string, unknown>,
    options?: PdfRenderOptions,
  ): Promise<RenderResult> {
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      throw new Error("Template data must be a JSON object.");
    }
    return this.postBinary("/api/v1/pdf", { template, data, options }, `${template}.pdf`);
  }

  async renderMarkdown(params: RenderMarkdownParams): Promise<RenderResult> {
    if (!params?.markdown || !params.markdown.trim()) {
      throw new Error("Field 'markdown' cannot be empty.");
    }
    return this.postBinary("/api/v1/pdf", params as unknown as Record<string, unknown>, "onyxcine-document.pdf");
  }

  async renderHtml(params: RenderHtmlParams): Promise<RenderResult> {
    if (!params?.html || !params.html.trim()) {
      throw new Error("Field 'html' cannot be empty.");
    }
    return this.postBinary("/api/v1/pdf", params as unknown as Record<string, unknown>, "onyxcine-document.pdf");
  }

  async renderUrl(params: RenderUrlParams): Promise<RenderResult> {
    const safeUrl = validateTargetUrl(params?.url ?? "");
    return this.postBinary("/api/v1/pdf", { url: safeUrl, options: params.options }, "onyxcine-document.pdf");
  }

  async renderOgImage(params: RenderOgImageParams): Promise<RenderResult> {
    const body: Record<string, unknown> = {};
    if (params.template === "og-card") {
      body.template = "og-card";
      body.data = params.data ?? {};
    } else if (typeof params.html === "string" && params.html.trim()) {
      body.html = params.html;
    } else if (params.url !== undefined) {
      body.url = validateTargetUrl(params.url);
    } else {
      throw new Error('Provide template: "og-card", non-empty html, or url.');
    }
    if (params.options) body.options = params.options;
    const ext = params.options?.type === "webp" ? "webp" : "png";
    return this.postBinary("/api/v1/screenshot", body, `og-card.${ext}`);
  }

  private requireApiKey(): string {
    if (!this.apiKey) {
      throw new Error(
        "Missing Onyxcine PDF API key. Pass { apiKey } or set ONYXCINE_PDF_API_KEY (50 free renders/mo at https://onyxcine.com/pdf#api-keys).",
      );
    }
    return this.apiKey;
  }

  private async postBinary(endpoint: string, body: Record<string, unknown>, fallbackFilename: string): Promise<RenderResult> {
    const key = this.requireApiKey();
    const requestInit: RequestInit = {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    };

    let res = await this.fetchImpl(`${this.baseUrl}${endpoint}`, {
      ...requestInit,
      signal: AbortSignal.timeout(this.timeoutMs),
    });

    if (res.status === 503 && this.retryOnBusy) {
      const retrySec = Number(res.headers.get("Retry-After") || "5");
      const waitMs = Math.min(12_000, Math.max(2_000, (Number.isFinite(retrySec) ? retrySec : 5) * 1000));
      await new Promise((resolve) => setTimeout(resolve, waitMs));
      res = await this.fetchImpl(`${this.baseUrl}${endpoint}`, {
        ...requestInit,
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    }

    if (!res.ok) {
      const rawText = await res.text().catch(() => "");
      let parsed: Record<string, unknown> = {};
      try {
        parsed = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
      } catch {}
      const msg = redactKey(
        String(parsed.message || rawText || `Onyxcine PDF API error (HTTP ${res.status})`),
        key,
      );
      throw new OnyxcinePdfError(msg, {
        status: res.status,
        code: String(parsed.error || `http_${res.status}`),
        creditRefunded: typeof parsed.creditRefunded === "boolean" ? parsed.creditRefunded : undefined,
        creditsRemaining: typeof parsed.creditsRemaining === "number" ? parsed.creditsRemaining : undefined,
        retryAfterSec: typeof parsed.retryAfterSec === "number" ? parsed.retryAfterSec : undefined,
      });
    }

    const bytes = new Uint8Array(await res.arrayBuffer());
    const contentType = res.headers.get("Content-Type") || "application/octet-stream";
    const filename = parseFilename(res.headers.get("Content-Disposition"), fallbackFilename);
    const renderMsHeader = res.headers.get("X-Onyxcine-Render-Ms");
    const queueWaitHeader = res.headers.get("X-Onyxcine-Queue-Wait-Ms");
    const creditsHeader = res.headers.get("X-Onyxcine-Credits-Remaining");

    return {
      bytes,
      contentType,
      filename,
      byteLength: bytes.byteLength,
      renderMs: renderMsHeader ? Number(renderMsHeader) : undefined,
      queueWaitMs: queueWaitHeader ? Number(queueWaitHeader) : undefined,
      creditsRemaining: creditsHeader ? Number(creditsHeader) : undefined,
      toBase64() {
        return bytesToBase64(bytes);
      },
    };
  }
}
