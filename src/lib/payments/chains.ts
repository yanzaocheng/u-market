export type UsdtChainKey = "TRC20" | "BSC" | "POLYGON" | "ETH";

export interface UsdtChainConfig {
  key: UsdtChainKey;
  name: string;
  shortName: string;
  networkLabel: string;
  family: "TRON" | "EVM";
  evmChainId?: number;
  evmChainIdHex?: string;
  usdtContract: string;
  tokenDecimals: number;
  minConfirmations: number;
  withdrawFeeMicro: bigint;
  minWithdrawMicro: bigint;
  estimatedArrival: string;
  explorerTxBaseUrl: string;
  badgeColor: string;
}

export const SUPPORTED_CHAINS: UsdtChainKey[] = ["TRC20", "BSC", "POLYGON", "ETH"];

export const CHAIN_CONFIGS: Record<UsdtChainKey, UsdtChainConfig> = {
  TRC20: {
    key: "TRC20",
    name: "TRON (TRC-20)",
    shortName: "TRC-20",
    networkLabel: "波场主网 · 最常用",
    family: "TRON",
    usdtContract: "TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t",
    tokenDecimals: 6,
    minConfirmations: 1,
    withdrawFeeMicro: 1_000_000n, // 1.00 USDT
    minWithdrawMicro: 5_000_000n, // 5.00 USDT
    estimatedArrival: "约 1-2 分钟",
    explorerTxBaseUrl: "https://tronscan.org/#/transaction/",
    badgeColor: "bg-red-50 text-red-700 border-red-200",
  },
  BSC: {
    key: "BSC",
    name: "BNB Smart Chain (BEP-20)",
    shortName: "BSC",
    networkLabel: "币安智能链 · 低手续费",
    family: "EVM",
    evmChainId: 56,
    evmChainIdHex: "0x38",
    usdtContract: "0x55d398326f99059fF775485246999027B3197955",
    tokenDecimals: 18,
    minConfirmations: 3,
    withdrawFeeMicro: 500_000n, // 0.50 USDT
    minWithdrawMicro: 5_000_000n,
    estimatedArrival: "约 1 分钟",
    explorerTxBaseUrl: "https://bscscan.com/tx/",
    badgeColor: "bg-amber-50 text-amber-700 border-amber-200",
  },
  POLYGON: {
    key: "POLYGON",
    name: "Polygon PoS",
    shortName: "Polygon",
    networkLabel: "Polygon · 极速低 Gas",
    family: "EVM",
    evmChainId: 137,
    evmChainIdHex: "0x89",
    usdtContract: "0xc2132D05D31c914a87C6611C10748AEb04B58e8F",
    tokenDecimals: 6,
    minConfirmations: 5,
    withdrawFeeMicro: 500_000n, // 0.50 USDT
    minWithdrawMicro: 5_000_000n,
    estimatedArrival: "约 1 分钟",
    explorerTxBaseUrl: "https://polygonscan.com/tx/",
    badgeColor: "bg-purple-50 text-purple-700 border-purple-200",
  },
  ETH: {
    key: "ETH",
    name: "Ethereum (ERC-20)",
    shortName: "ERC-20",
    networkLabel: "以太坊主网",
    family: "EVM",
    evmChainId: 1,
    evmChainIdHex: "0x1",
    usdtContract: "0xdAC17F958D2ee523a2206206994597C13D831ec7",
    tokenDecimals: 6,
    minConfirmations: 3,
    withdrawFeeMicro: 5_000_000n, // 5.00 USDT
    minWithdrawMicro: 20_000_000n, // 20.00 USDT
    estimatedArrival: "约 2-5 分钟",
    explorerTxBaseUrl: "https://etherscan.io/tx/",
    badgeColor: "bg-indigo-50 text-indigo-700 border-indigo-200",
  },
};

export function isSupportedChain(chain: string): chain is UsdtChainKey {
  return SUPPORTED_CHAINS.includes(chain as UsdtChainKey);
}

export function getChainConfig(chain: UsdtChainKey): UsdtChainConfig {
  return CHAIN_CONFIGS[chain];
}

export function getPlatformReceivingAddress(chain: UsdtChainKey): string {
  switch (chain) {
    case "TRC20":
      return (
        process.env.PLATFORM_USDT_TRC20_ADDRESS ||
        "TYMwiDu22V6XG3yk6W9cTVBz48okKLRczh"
      );
    case "BSC":
      return (
        process.env.PLATFORM_USDT_BSC_ADDRESS ||
        "0x71C7656EC7ab88b098defB751B7401B5f6d8976F"
      );
    case "POLYGON":
      return (
        process.env.PLATFORM_USDT_POLYGON_ADDRESS ||
        "0x71C7656EC7ab88b098defB751B7401B5f6d8976F"
      );
    case "ETH":
      return (
        process.env.PLATFORM_USDT_ETH_ADDRESS ||
        "0x71C7656EC7ab88b098defB751B7401B5f6d8976F"
      );
  }
}

export function getChainRpcUrl(chain: UsdtChainKey): string {
  switch (chain) {
    case "TRC20":
      return process.env.TRONGRID_API_URL || "https://api.trongrid.io";
    case "BSC":
      return process.env.BSC_RPC_URL || "https://bsc-dataseed.binance.org";
    case "POLYGON":
      return process.env.POLYGON_RPC_URL || "https://polygon-rpc.com";
    case "ETH":
      return process.env.ETH_RPC_URL || "https://ethereum-rpc.publicnode.com";
  }
}

export function isValidChainAddress(chain: UsdtChainKey, address: string): boolean {
  const trimmed = address.trim();
  if (CHAIN_CONFIGS[chain].family === "TRON") {
    return /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(trimmed);
  }
  return /^0x[a-fA-F0-9]{40}$/.test(trimmed);
}

export function isValidTxHash(chain: UsdtChainKey, txHash: string): boolean {
  const trimmed = txHash.trim();
  if (CHAIN_CONFIGS[chain].family === "TRON") {
    return /^[a-fA-F0-9]{64}$/.test(trimmed);
  }
  return /^0x[a-fA-F0-9]{64}$/.test(trimmed);
}

export function isMockPaymentAllowed(): boolean {
  return process.env.ALLOW_MOCK_PAYMENT === "true";
}

export function getExplorerTxUrl(chain: UsdtChainKey, txHash: string): string | null {
  if (!txHash || txHash.startsWith("mock_") || txHash.startsWith("demo_")) {
    return null;
  }
  return `${CHAIN_CONFIGS[chain].explorerTxBaseUrl}${txHash}`;
}
