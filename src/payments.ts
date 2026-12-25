import { ExactEvmScheme } from "@x402/evm/exact/client";
import {
  type SelectPaymentRequirements,
  wrapFetchWithPaymentFromConfig,
} from "@x402/fetch";
import { privateKeyToAccount } from "viem/accounts";

export const X402_NETWORK = "eip155:8453";
export const USDC_BASE_ADDRESS =
  "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";

function amountOf(requirement: unknown): bigint | null {
  if (!requirement || typeof requirement !== "object") return null;
  const rec = requirement as Record<string, unknown>;
  const raw = rec.amount ?? rec.maxAmountRequired;
  if (typeof raw !== "string" || !/^\d+$/.test(raw)) return null;
  try {
    return BigInt(raw);
  } catch {
    return null;
  }
}

/**
 * Picks the cheapest x402 requirement that is under the configured per-call
 * cap and payable in USDC on Base. Refuses anything above the cap so a
 * misconfigured or malicious 402 cannot drain the buyer wallet.
 */
export function createMaxPriceSelector(
  maxPriceUsdc: number,
): SelectPaymentRequirements {
  const maxAtomic = BigInt(Math.round(maxPriceUsdc * 1_000_000));
  return (_version, requirements) => {
    const candidates = (requirements ?? []).filter((requirement) => {
      const amount = amountOf(requirement);
      if (amount === null || amount > maxAtomic) return false;
      const rec = requirement as Record<string, unknown>;
      if (typeof rec.network === "string" && rec.network !== X402_NETWORK) {
        return false;
      }
      if (
        typeof rec.asset === "string" &&
        rec.asset.toLowerCase() !== USDC_BASE_ADDRESS.toLowerCase()
      ) {
        return false;
      }
      return true;
    });
    if (candidates.length === 0) {
      const prices = (requirements ?? [])
        .map((requirement) => amountOf(requirement))
        .filter((amount): amount is bigint => amount !== null)
        .map((amount) => `${Number(amount) / 1_000_000} USDC`);
      const seen = prices.length ? ` (offered: ${prices.join(", ")})` : "";
      throw new Error(
        `Refusing to pay: the x402 price exceeds DOODLOS_MAX_PRICE_USDC=${maxPriceUsdc} USDC${seen}. Increase DOODLOS_MAX_PRICE_USDC to allow more expensive calls.`,
      );
    }
    candidates.sort((a, b) => {
      const av = amountOf(a) ?? BigInt(0);
      const bv = amountOf(b) ?? BigInt(0);
      return av < bv ? -1 : av > bv ? 1 : 0;
    });
    return candidates[0];
  };
}

export function createX402Fetch(
  privateKey: `0x${string}`,
  maxPriceUsdc: number,
): typeof globalThis.fetch {
  const account = privateKeyToAccount(privateKey);
  return wrapFetchWithPaymentFromConfig(globalThis.fetch, {
    schemes: [
      {
        network: X402_NETWORK,
        client: new ExactEvmScheme(account),
      },
    ],
    paymentRequirementsSelector: createMaxPriceSelector(maxPriceUsdc),
  });
}
