export type PaymentMode = "x402" | "api_key" | "unconfigured";

export const DEFAULT_BASE_URL = "https://doodlos.com";
export const DEFAULT_MAX_PRICE_USDC = 10;

export interface DoodlosConfig {
  baseUrl: string;
  x402PrivateKey?: `0x${string}`;
  apiKey?: string;
  maxPriceUsdc: number;
}

function normalizePrivateKey(raw: string | undefined): `0x${string}` | undefined {
  if (!raw) return undefined;
  const value = raw.trim();
  if (!value) return undefined;
  const prefixed = value.startsWith("0x") ? value : `0x${value}`;
  if (!/^0x[0-9a-fA-F]{64}$/.test(prefixed)) {
    throw new Error(
      "Invalid X402_PRIVATE_KEY: expected a 32-byte hex private key (0x followed by 64 hex characters).",
    );
  }
  return prefixed as `0x${string}`;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): DoodlosConfig {
  const baseUrl = (env.DOODLOS_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, "");
  const rawMax =
    (env.DOODLOS_MAX_PRICE_USDC || "").trim() || String(DEFAULT_MAX_PRICE_USDC);
  const maxPriceUsdc = Number(rawMax);
  if (!Number.isFinite(maxPriceUsdc) || maxPriceUsdc <= 0) {
    throw new Error(
      "Invalid DOODLOS_MAX_PRICE_USDC: expected a positive number of USDC (e.g. 10).",
    );
  }
  return {
    baseUrl,
    x402PrivateKey: normalizePrivateKey(
      env.X402_PRIVATE_KEY || env.EVM_PRIVATE_KEY,
    ),
    apiKey: (env.DOODLOS_API_KEY || "").trim() || undefined,
    maxPriceUsdc,
  };
}

export function paymentMode(config: DoodlosConfig): PaymentMode {
  if (config.x402PrivateKey) return "x402";
  if (config.apiKey) return "api_key";
  return "unconfigured";
}
