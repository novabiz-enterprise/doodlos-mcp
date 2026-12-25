import { describe, expect, it } from "vitest";

import { loadConfig, paymentMode } from "./config.js";

const PRIVATE_KEY =
  "0x0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

describe("loadConfig", () => {
  it("uses defaults when env is empty", () => {
    const config = loadConfig({});
    expect(config.baseUrl).toBe("https://doodlos.com");
    expect(config.maxPriceUsdc).toBe(10);
    expect(paymentMode(config)).toBe("unconfigured");
  });

  it("normalizes the x402 private key and strips trailing slashes", () => {
    const config = loadConfig({
      DOODLOS_BASE_URL: "https://example.test/",
      X402_PRIVATE_KEY: PRIVATE_KEY.slice(2),
      DOODLOS_MAX_PRICE_USDC: "9",
    });
    expect(config.baseUrl).toBe("https://example.test");
    expect(config.x402PrivateKey).toBe(PRIVATE_KEY);
    expect(config.maxPriceUsdc).toBe(9);
    expect(paymentMode(config)).toBe("x402");
  });

  it("accepts EVM_PRIVATE_KEY as an alias and prefers x402 over API key", () => {
    const config = loadConfig({
      EVM_PRIVATE_KEY: PRIVATE_KEY,
      DOODLOS_API_KEY: "sk-test",
    });
    expect(config.x402PrivateKey).toBe(PRIVATE_KEY);
    expect(paymentMode(config)).toBe("x402");
  });

  it("falls back to API key mode", () => {
    const config = loadConfig({ DOODLOS_API_KEY: "sk-test" });
    expect(config.apiKey).toBe("sk-test");
    expect(paymentMode(config)).toBe("api_key");
  });

  it("rejects an invalid private key", () => {
    expect(() => loadConfig({ X402_PRIVATE_KEY: "0x1234" })).toThrow(
      /Invalid X402_PRIVATE_KEY/,
    );
  });

  it("falls back to the default when DOODLOS_MAX_PRICE_USDC is empty", () => {
    const config = loadConfig({ DOODLOS_MAX_PRICE_USDC: "  " });
    expect(config.maxPriceUsdc).toBe(10);
  });

  it("rejects an invalid max price", () => {
    expect(() => loadConfig({ DOODLOS_MAX_PRICE_USDC: "0" })).toThrow(
      /Invalid DOODLOS_MAX_PRICE_USDC/,
    );
  });
});
