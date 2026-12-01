import { describe, it, expect } from "vitest";
import {
  isValidChainAddress,
  isValidTxHash,
  SUPPORTED_CHAINS,
  CHAIN_CONFIGS,
} from "@/lib/payments/chains";

describe("Multi-chain USDT validators and configuration", () => {
  it("validates TRON TRC-20 addresses and rejects invalid ones", () => {
    expect(
      isValidChainAddress("TRC20", "TYMwiDu22V6XG3yk6W9cTVBz48okKLRczh")
    ).toBe(true);
    expect(
      isValidChainAddress("TRC20", "0x71C7656EC7ab88b098defB751B7401B5f6d8976F")
    ).toBe(false);
    expect(isValidChainAddress("TRC20", "T123")).toBe(false);
  });

  it("validates EVM addresses across BSC, Polygon, and ETH", () => {
    const evmAddr = "0x71C7656EC7ab88b098defB751B7401B5f6d8976F";
    expect(isValidChainAddress("BSC", evmAddr)).toBe(true);
    expect(isValidChainAddress("POLYGON", evmAddr)).toBe(true);
    expect(isValidChainAddress("ETH", evmAddr)).toBe(true);
    expect(
      isValidChainAddress("BSC", "TYMwiDu22V6XG3yk6W9cTVBz48okKLRczh")
    ).toBe(false);
  });

  it("validates TRON and EVM transaction hashes", () => {
    const tronTx = "a".repeat(64);
    const evmTx = `0x${"b".repeat(64)}`;
    expect(isValidTxHash("TRC20", tronTx)).toBe(true);
    expect(isValidTxHash("TRC20", evmTx)).toBe(false);
    expect(isValidTxHash("BSC", evmTx)).toBe(true);
    expect(isValidTxHash("POLYGON", tronTx)).toBe(false);
  });

  it("exposes valid metadata for all supported chains", () => {
    for (const c of SUPPORTED_CHAINS) {
      const cfg = CHAIN_CONFIGS[c];
      expect(cfg.usdtContract.length).toBeGreaterThan(20);
      expect(cfg.minWithdrawMicro).toBeGreaterThan(cfg.withdrawFeeMicro);
    }
  });
});
