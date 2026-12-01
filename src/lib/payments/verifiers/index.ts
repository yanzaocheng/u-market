import { isValidTxHash, type UsdtChainKey } from "../chains";
import { verifyEvmUsdtTx, type VerificationResult } from "./evm";
import { verifyTronUsdtTx } from "./tron";

export async function verifyOnChainUsdtTx(params: {
  chain: UsdtChainKey;
  txHash: string;
  expectedToAddress: string;
  expectedAmountMicro: bigint;
}): Promise<VerificationResult> {
  const txHash = params.txHash.trim();

  if (!isValidTxHash(params.chain, txHash)) {
    return {
      verified: false,
      reason:
        params.chain === "TRC20"
          ? "TRC-20 交易哈希格式错误（应为 64 位十六进制字符，无 0x 前缀）"
          : "EVM 交易哈希格式错误（应为 0x 开头的 66 位十六进制字符）",
    };
  }

  if (params.chain === "TRC20") {
    return verifyTronUsdtTx({
      txHash,
      expectedToAddress: params.expectedToAddress,
      expectedAmountMicro: params.expectedAmountMicro,
    });
  }

  return verifyEvmUsdtTx({
    chain: params.chain,
    txHash: txHash as `0x${string}`,
    expectedToAddress: params.expectedToAddress,
    expectedAmountMicro: params.expectedAmountMicro,
  });
}
