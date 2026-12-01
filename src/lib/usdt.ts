export const USDT_DECIMALS = 6;
export const MICRO_PER_USDT = 1_000_000n;

/**
 * Parse a decimal USDT string or number (up to 6 decimal places) into exact micro-USDT BigInt.
 */
export function parseUsdtToMicro(input: string | number): bigint {
  const raw = typeof input === "number" ? input.toFixed(6) : input.trim();
  if (!/^\d+(\.\d{1,6})?$/.test(raw)) {
    throw new Error("USDT 金额格式无效，最多支持 6 位小数且必须大于等于 0");
  }
  const [intPart, fracPart = ""] = raw.split(".");
  const paddedFrac = fracPart.padEnd(USDT_DECIMALS, "0");
  return BigInt(intPart) * MICRO_PER_USDT + BigInt(paddedFrac);
}

/**
 * Format a micro-USDT BigInt into human-readable decimal string.
 * @param micro Amount in micro-USDT (can be negative for ledger deltas)
 * @param minDecimals Minimum decimals to show (default 2)
 * @param maxDecimals Maximum decimals to show (default 4)
 */
export function formatUsdt(
  micro: bigint | string | number,
  minDecimals = 2,
  maxDecimals = 4
): string {
  const value = typeof micro === "bigint" ? micro : BigInt(micro);
  const negative = value < 0n;
  const abs = negative ? -value : value;
  const whole = abs / MICRO_PER_USDT;
  const frac = (abs % MICRO_PER_USDT).toString().padStart(USDT_DECIMALS, "0");

  // Trim trailing zeros while preserving at least minDecimals and at most maxDecimals
  const sliced = frac.slice(0, Math.min(USDT_DECIMALS, Math.max(minDecimals, maxDecimals)));
  let trimmed = sliced.replace(/0+$/, "");
  if (trimmed.length < minDecimals) {
    trimmed = frac.slice(0, minDecimals);
  }
  return `${negative ? "-" : ""}${whole.toString()}${trimmed.length > 0 ? `.${trimmed}` : ""}`;
}

/**
 * Format exact payable amount (always 4 decimal places so micro-offset is crystal clear).
 */
export function formatPayAmountUsdt(micro: bigint | string): string {
  return formatUsdt(micro, 4, 6);
}

/**
 * Compute platform escrow fee and seller net payout in micro-USDT.
 * Ensures platformFeeMicro + sellerNetMicro === subtotalMicro with zero drift.
 */
export function calculatePlatformFee(
  subtotalMicro: bigint,
  feeBps?: number
): { platformFeeMicro: bigint; sellerNetMicro: bigint; feeBps: number } {
  const envBps = Number(process.env.PLATFORM_FEE_BPS ?? "200");
  const bps = feeBps !== undefined ? feeBps : Number.isFinite(envBps) ? envBps : 200;
  if (bps < 0 || bps > 5000) {
    throw new Error("Invalid platform fee basis points");
  }
  const platformFeeMicro = (subtotalMicro * BigInt(bps)) / 10_000n;
  const sellerNetMicro = subtotalMicro - platformFeeMicro;
  return { platformFeeMicro, sellerNetMicro, feeBps: bps };
}

/**
 * Convert micro-USDT (6 decimals) to chain raw token units (e.g. 18 decimals on BSC, 6 on TRC20/Polygon/ETH).
 */
export function microToTokenUnits(micro: bigint, tokenDecimals: number): bigint {
  if (tokenDecimals === USDT_DECIMALS) return micro;
  if (tokenDecimals > USDT_DECIMALS) {
    return micro * 10n ** BigInt(tokenDecimals - USDT_DECIMALS);
  }
  return micro / 10n ** BigInt(USDT_DECIMALS - tokenDecimals);
}

/**
 * Convert chain raw token units to micro-USDT (6 decimals).
 */
export function tokenUnitsToMicro(units: bigint, tokenDecimals: number): bigint {
  if (tokenDecimals === USDT_DECIMALS) return units;
  if (tokenDecimals > USDT_DECIMALS) {
    return units / 10n ** BigInt(tokenDecimals - USDT_DECIMALS);
  }
  return units * 10n ** BigInt(USDT_DECIMALS - tokenDecimals);
}
