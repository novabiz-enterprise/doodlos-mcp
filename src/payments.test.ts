import { describe, expect, it } from "vitest";

import {
  createMaxPriceSelector,
  USDC_BASE_ADDRESS,
  X402_NETWORK,
} from "./payments.js";

function requirement(amount: string, overrides: Record<string, unknown> = {}) {
  return {
    scheme: "exact",
    network: X402_NETWORK,
    asset: USDC_BASE_ADDRESS,
    amount,
    payTo: "0x8645B13Fd77a385fC07F053D078426e4706ba324",
    maxTimeoutSeconds: 300,
    extra: { name: "USD Coin", version: "2" },
    ...overrides,
  } as never;
}

describe("createMaxPriceSelector", () => {
  it("picks the cheapest requirement under the cap", () => {
    const select = createMaxPriceSelector(10);
    const chosen = select(2, [
      requirement("2500000"),
      requirement("500000"),
      requirement("9000000"),
    ]) as unknown as { amount: string };
    expect(chosen.amount).toBe("500000");
  });

  it("accepts the 360 s maximum at the default 10 USDC cap", () => {
    const select = createMaxPriceSelector(10);
    const chosen = select(2, [requirement("9000000")]) as unknown as {
      amount: string;
    };
    expect(chosen.amount).toBe("9000000");
  });

  it("refuses a requirement above the cap", () => {
    const select = createMaxPriceSelector(1);
    expect(() => select(2, [requirement("2500000")])).toThrow(
      /exceeds DOODLOS_MAX_PRICE_USDC=1/,
    );
  });

  it("ignores other networks and assets", () => {
    const select = createMaxPriceSelector(10);
    expect(() =>
      select(2, [
        requirement("500000", { network: "eip155:84532" }),
        requirement("500000", { asset: "0x0000000000000000000000000000000000000001" }),
      ]),
    ).toThrow(/Refusing to pay/);
  });

  it("supports v1 maxAmountRequired", () => {
    const select = createMaxPriceSelector(10);
    const chosen = select(1, [
      requirement("0", {
        amount: undefined,
        maxAmountRequired: "500000",
      }),
    ]) as unknown as { maxAmountRequired: string };
    expect(chosen.maxAmountRequired).toBe("500000");
  });
});
