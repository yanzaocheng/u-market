import { createPublicClient, decodeEventLog, http, parseAbiItem } from "viem";
import { getChainConfig, getChainRpcUrl, type UsdtChainKey } from "../chains";
import { tokenUnitsToMicro } from "../../usdt";

const ERC20_TRANSFER_EVENT = parseAbiItem(
  "event Transfer(address indexed from, address indexed to, uint256 value)"
);

export interface VerificationResult {
  verified: boolean;
  reason?: string;
  fromAddress?: string;
  receivedMicro?: bigint;
  confirmations?: number;
}

export async function verifyEvmUsdtTx(params: {
  chain: Exclude<UsdtChainKey, "TRC20">;
  txHash: `0x${string}`;
  expectedToAddress: string;
  expectedAmountMicro: bigint;
}): Promise<VerificationResult> {
  const cfg = getChainConfig(params.chain);
  const rpcUrl = getChainRpcUrl(params.chain);

  const client = createPublicClient({
    transport: http(rpcUrl, { timeout: 15_000 }),
  });

  const receipt = await client
    .getTransactionReceipt({ hash: params.txHash })
    .catch(() => null);

  if (!receipt) {
    return {
      verified: false,
      reason: "暂未在链上查询到该交易，请等待区块打包后重试",
    };
  }

  if (receipt.status !== "success") {
    return {
      verified: false,
      reason: "该链上交易执行失败（reverted），请核对钱包记录",
    };
  }

  const latestBlock = await client.getBlockNumber();
  const confirmations = Number(latestBlock - receipt.blockNumber + 1n);
  if (confirmations < cfg.minConfirmations) {
    return {
      verified: false,
      confirmations,
      reason: `交易确认中（当前 ${confirmations}/${cfg.minConfirmations} 个区块确认），请稍候重试`,
    };
  }

  const targetContract = cfg.usdtContract.toLowerCase();
  const targetTo = params.expectedToAddress.toLowerCase();

  for (const log of receipt.logs) {
    if (log.address.toLowerCase() !== targetContract) continue;
    try {
      const decoded = decodeEventLog({
        abi: [ERC20_TRANSFER_EVENT],
        data: log.data,
        topics: log.topics,
      });
      const to = (decoded.args.to as string).toLowerCase();
      const from = decoded.args.from as string;
      const value = decoded.args.value as bigint;
      const receivedMicro = tokenUnitsToMicro(value, cfg.tokenDecimals);

      if (to === targetTo && receivedMicro >= params.expectedAmountMicro) {
        return {
          verified: true,
          fromAddress: from,
          receivedMicro,
          confirmations,
        };
      }
    } catch {
      continue;
    }
  }

  return {
    verified: false,
    reason: "未在该交易中匹配到指向平台收款地址且金额足额的 USDT 转账记录",
  };
}
