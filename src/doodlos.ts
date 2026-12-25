import { loadConfig, paymentMode, type DoodlosConfig } from "./config.js";
import { createX402Fetch } from "./payments.js";

export type AspectRatio = "16:9" | "9:16" | "1:1";

export interface GenerateVideoInput {
  prompt: string;
  duration?: number;
  aspect_ratio?: AspectRatio;
  language?: string;
  music?: string;
  voice?: boolean;
}

export interface GenerateVideoResult {
  [key: string]: unknown;
  payment_mode: string;
  payment?: Record<string, unknown>;
  content_url?: string;
  hint: string;
}

export interface GetVideoResult {
  [key: string]: unknown;
  payment_mode: string;
  content_url?: string;
  hint?: string;
}

export class DoodlosError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly body?: unknown;

  constructor(status: number, message: string, code?: string, body?: unknown) {
    super(message);
    this.name = "DoodlosError";
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

function decodePaymentResponse(res: Response): Record<string, unknown> | undefined {
  const raw =
    res.headers.get("payment-response") ?? res.headers.get("x-payment-response");
  if (!raw) return undefined;
  try {
    const parsed: unknown = JSON.parse(
      Buffer.from(raw, "base64").toString("utf-8"),
    );
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, unknown>)
      : undefined;
  } catch {
    return undefined;
  }
}

async function readError(res: Response): Promise<DoodlosError> {
  const text = await res.text().catch(() => "");
  let body: unknown = text;
  try {
    body = text ? JSON.parse(text) : undefined;
  } catch {
    // keep raw text
  }
  const rec = body && typeof body === "object" ? (body as Record<string, unknown>) : null;
  const error = rec && typeof rec.error === "object" ? (rec.error as Record<string, unknown>) : null;
  const rawError =
    (error && typeof error.message === "string" && error.message) ||
    (rec && typeof rec.message === "string" && rec.message) ||
    (rec && typeof rec.error === "string" && rec.error) ||
    undefined;
  const code =
    error && typeof error.code === "string"
      ? error.code
      : rec && typeof rec.code === "string"
        ? rec.code
        : rawError;
  const message =
    res.status === 402
      ? rawError === "insufficient_balance"
        ? "x402 payment rejected: insufficient_balance. Fund the buyer wallet with USDC on Base (and a little ETH for gas), then retry."
        : `x402 payment rejected: ${rawError ?? "payment did not verify"}. Check the 402 requirements and your wallet balance.`
      : rawError ?? `Doodlos API request failed with HTTP ${res.status}`;
  return new DoodlosError(res.status, message, code, body);
}

export class DoodlosClient {
  readonly config: DoodlosConfig;
  readonly mode: ReturnType<typeof paymentMode>;
  private readonly paidFetch?: typeof globalThis.fetch;

  constructor(config: DoodlosConfig = loadConfig()) {
    this.config = config;
    this.mode = paymentMode(config);
    if (this.mode === "x402" && config.x402PrivateKey) {
      this.paidFetch = createX402Fetch(
        config.x402PrivateKey,
        config.maxPriceUsdc,
      );
    }
  }

  private get baseUrl(): string {
    return this.config.baseUrl;
  }

  private ensurePayment(): void {
    if (this.mode === "unconfigured") {
      throw new Error(
        "No payment configured. Set X402_PRIVATE_KEY (a Base wallet holding USDC) or DOODLOS_API_KEY in the MCP server environment.",
      );
    }
  }

  private authHeaders(): Record<string, string> {
    return this.mode === "api_key" && this.config.apiKey
      ? { Authorization: `Bearer ${this.config.apiKey}` }
      : {};
  }

  contentUrl(id: string): string {
    const encoded = encodeURIComponent(id);
    return this.mode === "api_key"
      ? `${this.baseUrl}/api/v1/videos/${encoded}/content`
      : `${this.baseUrl}/api/x402/videos/${encoded}/content`;
  }

  async generateVideo(input: GenerateVideoInput): Promise<GenerateVideoResult> {
    this.ensurePayment();
    const duration = Math.min(360, Math.max(20, Math.round(input.duration ?? 20)));
    const aspectRatio = input.aspect_ratio ?? "16:9";
    const language = input.language ?? "en";
    const voice = input.voice ?? true;

    let url: string;
    let body: Record<string, unknown>;
    let fetcher: typeof globalThis.fetch;
    let headers: Record<string, string>;

    if (this.mode === "x402") {
      url = `${this.baseUrl}/api/x402/videos`;
      body = {
        prompt: input.prompt,
        duration,
        aspect_ratio: aspectRatio,
        language,
        voice,
        ...(input.music ? { music: input.music } : {}),
      };
      fetcher = this.paidFetch ?? globalThis.fetch;
      headers = { "Content-Type": "application/json" };
    } else {
      url = `${this.baseUrl}/api/v1/videos`;
      body = {
        prompt: input.prompt,
        seconds: duration,
        aspect_ratio: aspectRatio,
        language,
        voice,
        ...(input.music ? { music: input.music } : {}),
      };
      fetcher = globalThis.fetch;
      headers = { "Content-Type": "application/json", ...this.authHeaders() };
    }

    const res = await fetcher(url, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(120_000),
    });
    if (!res.ok) throw await readError(res);

    const job = (await res.json()) as Record<string, unknown>;
    const id = typeof job.id === "string" ? job.id : undefined;
    const payment = decodePaymentResponse(res);
    const status = typeof job.status === "string" ? job.status : undefined;

    return {
      ...job,
      payment_mode: this.mode,
      ...(payment ? { payment } : {}),
      ...(id ? { content_url: this.contentUrl(id) } : {}),
      hint:
        status === "completed"
          ? "Video is ready. Fetch content_url for the MP4 (307 redirect to storage)."
          : "Call get_video with this job id every 15-30 seconds until status is 'completed', then fetch content_url for the MP4.",
    };
  }

  async getVideo(id: string): Promise<GetVideoResult> {
    const cleanId = id.trim();
    if (!cleanId) throw new Error("Video id is required.");
    const encoded = encodeURIComponent(cleanId);
    const url =
      this.mode === "api_key"
        ? `${this.baseUrl}/api/v1/videos/${encoded}`
        : `${this.baseUrl}/api/x402/videos/${encoded}`;
    const res = await globalThis.fetch(url, {
      method: "GET",
      headers: this.authHeaders(),
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) throw await readError(res);

    const job = (await res.json()) as Record<string, unknown>;
    const status = typeof job.status === "string" ? job.status : undefined;
    const progress = typeof job.progress === "number" ? job.progress : undefined;

    let hint: string | undefined;
    if (status === "completed") {
      hint = "Video is ready. Fetch content_url for the MP4 (307 redirect to storage).";
    } else if (status === "failed") {
      hint = "Generation failed. Check the error field, then start a new generate_video call.";
    } else {
      hint = `Video is still ${status ?? "pending"}${progress !== undefined ? ` (${progress}%)` : ""}. Poll get_video again in 15-30 seconds.`;
    }

    return {
      ...job,
      payment_mode: this.mode,
      content_url: this.contentUrl(cleanId),
      hint,
    };
  }
}
