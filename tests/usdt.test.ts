import { describe, it, expect } from "vitest";
import {
  parseUsdtToMicro,
  formatUsdt,
  formatPayAmountUsdt,
  calculatePlatformFee,
  microToTokenUnits,
  tokenUnitsToMicro,
} from "@/lib/usdt";

describe("USDT micro-precision accounting", () => {
  it("parses decimal USDT strings into exact micro-USDT without float drift", () => {
    expect(parseUsdtToMicro("0.1")).toBe(100_000n);
    expect(parseUsdtToMicro("18.50")).toBe(18_500_000n);
    expect(parseUsdtToMicro("29.0137")).toBe(29_013_700n);
    expect(parseUsdtToMicro("1000.123456")).toBe(1_000_123_456n);
    expect(parseUsdtToMicro(0.1) + parseUsdtToMicro(0.2)).toBe(300_000n);
  });

  it("rejects negative or invalid decimal strings", () => {
    expect(() => parseUsdtToMicro("-5")).toThrow();
    expect(() => parseUsdtToMicro("1.1234567")).toThrow();
    expect(() => parseUsdtToMicro("abc")).toThrow();
  });

  it("formats micro-USDT accurately including negative ledger deltas", () => {
    expect(formatUsdt(18_500_000n)).toBe("18.50");
    expect(formatUsdt(29_013_700n)).toBe("29.0137");
    expect(formatPayAmountUsdt(29_010_000n)).toBe("29.0100");
    expect(formatUsdt(-50_000_000n)).toBe("-50.00");
  });

  it("conserves subtotalMicro === platformFeeMicro + sellerNetMicro for every amount", () => {
    const samples = [100_000n, 1_333_333n, 18_500_000n, 999_999_999n];
    for (const sub of samples) {
      const { platformFeeMicro, sellerNetMicro } = calculatePlatformFee(sub, 200);
      expect(platformFeeMicro + sellerNetMicro).toBe(sub);
    }
  });

  it("scales accurately between 6-decimal micro-USDT and 18-decimal BSC USDT", () => {
    const micro = 29_013_700n; // 29.0137 USDT
    const bscRaw = microToTokenUnits(micro, 18);
    expect(bscRaw).toBe(29_013_700_000_000_000_000n);
    expect(tokenUnitsToMicro(bscRaw, 18)).toBe(micro);
    expect(microToTokenUnits(micro, 6)).toBe(micro);
  });
});
