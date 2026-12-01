import { getChainConfig, getChainRpcUrl } from "../chains";
import type { VerificationResult } from "./evm";

const BASE58_ALPHABET =
  "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

/**
 * Decode a TRON Base58Check address (T...) to its 20-byte lowercase hex string (without 0x41 prefix)
 * so we can compare cleanly against TronGrid event `result.to` (0x... or 41...).
 */
function tronBase58ToHex20(base58: string): string {
  let num = 0n;
  for (const ch of base58) {
    const idx = BASE58_ALPHABET.indexOf(ch);
    if (idx < 0) throw new Error("Invalid Base58 character");
    num = num * 58n + BigInt(idx);
  }
  const hex = num.toString(16).padStart(50, "0"); // 25 bytes: 1 byte prefix (41) + 20 bytes addr + 4 bytes checksum
  return hex.slice(2, 42).toLowerCase();
}

function normalizeTronEventAddress(addr: string): string {
  const clean = addr.trim().toLowerCase();
  if (clean.startsWith("0x") && clean.length === 42) {
    return clean.slice(2);
  }
  if (clean.startsWith("41") && clean.length === 42) {
    return clean.slice(2);
  }
  if (addr.startsWith("T") && addr.length === 34) {
    return tronBase58ToHex20(addr);
  }
  return clean;
}

export async function verifyTronUsdtTx(params: {
  txHash: string;
  expectedToAddress: string;
  expectedAmountMicro: bigint;
}): Promise<VerificationResult> {
  const cfg = getChainConfig("TRC20");
  const baseUrl = getChainRpcUrl("TRC20").replace(/\/$/, "");
  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  if (process.env.TRONGRID_API_KEY) {
    headers["TRON-PRO-API-KEY"] = process.env.TRONGRID_API_KEY;
  }

  const res = await fetch(`${baseUrl}/v1/transactions/${params.txHash}/events`, {
    headers,
    signal: AbortSignal.timeout(15_000),
  }).catch(() => null);

  if (!res || !res.ok) {
    return {
      verified: false,
      reason: "波场节点查询失败或暂未索引该交易，请稍后重试",
    };
  }

  const json = (await res.json()) as {
    success?: boolean;
    data?: Array<{
      event_name?: string;
      contract_address?: string;
      result?: { from?: string; to?: string; value?: string };
    }>;
  };

  if (!json.data || json.data.length === 0) {
    return {
      verified: false,
      reason: "暂未在波场主网查询到该笔 TRC-20 转账事件，请等待约 30 秒确认后再核验",
    };
  }

  const expectedToHex = tronBase58ToHex20(params.expectedToAddress);
  const expectedContractHex = tronBase58ToHex20(cfg.usdtContract);

  for (const evt of json.data) {
    if (evt.event_name !== "Transfer" || !evt.result) continue;
    const contractHex = evt.contract_address
      ? normalizeTronEventAddress(evt.contract_address)
      : "";
    if (contractHex !== expectedContractHex) continue;

    const toHex = evt.result.to ? normalizeTronEventAddress(evt.result.to) : "";
    const receivedMicro = BigInt(evt.result.value || "0");

    if (toHex === expectedToHex && receivedMicro >= params.expectedAmountMicro) {
      return {
        verified: true,
        fromAddress: evt.result.from,
        receivedMicro,
        confirmations: 1,
      };
    }
  }

  return {
    verified: false,
    reason: "交易事件中未找到匹配平台收款地址与应付金额的 TRC-20 USDT 转账",
  };
}
