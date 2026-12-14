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
export declare class OnyxcinePdfError extends Error {
    readonly status: number;
    readonly code: string;
    readonly creditRefunded?: boolean;
    readonly creditsRemaining?: number;
    readonly retryAfterSec?: number;
    constructor(message: string, details: {
        status: number;
        code: string;
        creditRefunded?: boolean;
        creditsRemaining?: number;
        retryAfterSec?: number;
    });
}
export declare function validateBaseUrl(raw: string): string;
export declare class OnyxcinePdf {
    private readonly apiKey;
    private readonly baseUrl;
    private readonly timeoutMs;
    private readonly retryOnBusy;
    private readonly fetchImpl;
    constructor(config?: OnyxcinePdfConfig);
    listTemplates(): Promise<TemplateListResponse>;
    renderTemplate(template: PdfTemplateId, data: Record<string, unknown>, options?: PdfRenderOptions): Promise<RenderResult>;
    renderMarkdown(params: RenderMarkdownParams): Promise<RenderResult>;
    renderHtml(params: RenderHtmlParams): Promise<RenderResult>;
    renderUrl(params: RenderUrlParams): Promise<RenderResult>;
    renderOgImage(params: RenderOgImageParams): Promise<RenderResult>;
    private requireApiKey;
    private postBinary;
}
