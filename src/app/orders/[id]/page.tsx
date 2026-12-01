"use client";

import React, { useEffect, useState, useCallback, use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { encodeFunctionData } from "viem";
import {
  ArrowLeft,
  Copy,
  Check,
  Wallet,
  ExternalLink,
  Truck,
  Star,
  RefreshCw,
  MessageSquare,
} from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useI18n } from "@/components/providers/I18nProvider";
import { OrderStatusBadge, ChainBadge } from "@/components/ui/Badges";
import { microToTokenUnits } from "@/lib/usdt";

interface OrderDetailResponse {
  order: {
    id: string;
    orderNo: string;
    buyerId: string;
    sellerId: string;
    productType: "PHYSICAL" | "VIRTUAL";
    status: string;
    subtotalUsdt: string;
    platformFeeUsdt: string;
    sellerNetUsdt: string;
    payChain: "TRC20" | "BSC" | "POLYGON" | "ETH";
    payToAddress: string;
    payAmountMicro: string;
    payAmountUsdt: string;
    payExpiresAt: string;
    paidAt: string | null;
    txHash: string | null;
    buyerNote: string | null;
    shippingSnapshot: {
      recipientName: string;
      phone: string;
      region: string;
      detailAddress: string;
    } | null;
    trackingCarrier: string | null;
    trackingNumber: string | null;
    virtualDeliveryContent: string | null;
    shippedAt: string | null;
    completedAt: string | null;
    refundReason: string | null;
    adminResolutionNote: string | null;
    createdAt: string;
    buyer: { id: string; username: string };
    seller: { id: string; username: string };
    items: Array<{
      id: string;
      productId: string;
      titleSnapshot: string;
      imageSnapshot: string;
      unitPriceUsdt: string;
      quantity: number;
    }>;
    review: { id: string; rating: number; comment: string; createdAt: string } | null;
  };
  paymentMeta: {
    qrDataUrl: string;
    chainConfig: {
      key: "TRC20" | "BSC" | "POLYGON" | "ETH";
      name: string;
      shortName: string;
      networkLabel: string;
      family: "TRON" | "EVM";
      evmChainId?: number;
      evmChainIdHex?: string;
      usdtContract: string;
      tokenDecimals: number;
      estimatedArrival: string;
    };
    explorerTxUrl: string | null;
    allowMockPayment: boolean;
  };
  viewerRole: "buyer" | "seller" | "admin";
}

declare global {
  interface Window {
    ethereum?: {
      request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
    };
  }
}

const CHAIN_TABS = [
  { key: "TRC20", label: "TRC-20" },
  { key: "BSC", label: "BSC" },
  { key: "POLYGON", label: "Polygon" },
  { key: "ETH", label: "ERC-20" },
] as const;

export default function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const { user, refreshAuth, toast } = useAuth();
  const { dict, locale, localizeProduct } = useI18n();
  const t = dict.orderDetail;

  const [data, setData] = useState<OrderDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [remainingSec, setRemainingSec] = useState(0);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [txHashInput, setTxHashInput] = useState("");
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const [carrier, setCarrier] = useState(locale === "en" ? "SF Express / DHL" : "顺丰速运");
  const [trackingNo, setTrackingNo] = useState("");
  const [virtualContent, setVirtualContent] = useState("");

  const [showRefundForm, setShowRefundForm] = useState(false);
  const [refundReason, setRefundReason] = useState("");

  const [rating, setRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");

  const loadOrder = useCallback(async () => {
    try {
      const res = await fetch(`/api/orders/${id}`, { cache: "no-store" });
      if (!res.ok) {
        setData(null);
        return;
      }
      const json: OrderDetailResponse = await res.json();
      setData(json);
      const diff = Math.max(
        0,
        Math.floor((new Date(json.order.payExpiresAt).getTime() - Date.now()) / 1000)
      );
      setRemainingSec(diff);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (user) loadOrder();
  }, [user, loadOrder]);

  useEffect(() => {
    if (!data || data.order.status !== "PENDING_PAYMENT") return;
    const timer = setInterval(() => {
      setRemainingSec((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [data]);

  const copyText = async (text: string, key: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      toast(`${dict.common.copied} ${label}`, "success");
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      toast(dict.common.copyFailed, "error");
    }
  };

  const handleSwitchChain = async (chain: "TRC20" | "BSC" | "POLYGON" | "ETH") => {
    if (!data || data.order.payChain === chain) return;
    setBusyAction("switch");
    try {
      const res = await fetch(`/api/orders/${id}/switch-chain`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chain }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error || t.switchFailed, "error");
        return;
      }
      toast(`${t.switchSuccessPrefix} ${chain}${t.switchSuccessSuffix}`, "info");
      await loadOrder();
    } finally {
      setBusyAction(null);
    }
  };

  const handleVerifyTx = async (overrideHash?: string) => {
    const hash = (overrideHash ?? txHashInput).trim();
    if (!hash) {
      toast(t.txEmptyErr, "error");
      return;
    }
    setBusyAction("verify");
    try {
      const res = await fetch(`/api/orders/${id}/verify-tx`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ txHash: hash }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error || t.verifyFailed, "error");
        return;
      }
      toast(t.verifySuccess, "success");
      await loadOrder();
    } finally {
      setBusyAction(null);
    }
  };

  const handleWalletDirectPay = async () => {
    if (!data) return;
    const cfg = data.paymentMeta.chainConfig;
    if (cfg.family !== "EVM" || !cfg.evmChainIdHex) return;

    if (typeof window === "undefined" || !window.ethereum) {
      toast(t.walletNotFound, "error");
      return;
    }

    setBusyAction("wallet");
    try {
      const accounts = (await window.ethereum.request({
        method: "eth_requestAccounts",
      })) as string[];
      if (!accounts || accounts.length === 0) {
        toast(t.walletNoAccount, "error");
        return;
      }

      try {
        await window.ethereum.request({
          method: "wallet_switchEthereumChain",
          params: [{ chainId: cfg.evmChainIdHex }],
        });
      } catch {
        toast(`${t.walletSwitchFailPrefix} ${cfg.name} ${t.walletSwitchFailSuffix}`, "error");
        return;
      }

      const rawAmount = microToTokenUnits(
        BigInt(data.order.payAmountMicro),
        cfg.tokenDecimals
      );

      const calldata = encodeFunctionData({
        abi: [
          {
            name: "transfer",
            type: "function",
            stateMutability: "nonpayable",
            inputs: [
              { name: "to", type: "address" },
              { name: "value", type: "uint256" },
            ],
            outputs: [{ name: "", type: "bool" }],
          },
        ],
        functionName: "transfer",
        args: [data.order.payToAddress as `0x${string}`, rawAmount],
      });

      const txHash = (await window.ethereum.request({
        method: "eth_sendTransaction",
        params: [
          {
            from: accounts[0],
            to: cfg.usdtContract,
            data: calldata,
          },
        ],
      })) as string;

      setTxHashInput(txHash);
      toast(t.walletBroadcast, "info");
      await handleVerifyTx(txHash);
    } catch (e) {
      const msg = e instanceof Error ? e.message : t.walletCancelled;
      toast(msg, "error");
    } finally {
      setBusyAction(null);
    }
  };

  const handleMockPay = async () => {
    setBusyAction("mock");
    try {
      const res = await fetch(`/api/orders/${id}/mock-pay`, { method: "POST" });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error || t.mockFailed, "error");
        return;
      }
      toast(t.mockSuccess, "success");
      await loadOrder();
    } finally {
      setBusyAction(null);
    }
  };

  const handleCancelOrder = async () => {
    if (!confirm(t.confirmCancel)) return;
    setBusyAction("cancel");
    try {
      const res = await fetch(`/api/orders/${id}/cancel`, { method: "POST" });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error || t.cancelFailed, "error");
        return;
      }
      toast(t.cancelSuccess, "info");
      await loadOrder();
    } finally {
      setBusyAction(null);
    }
  };

  const handleShip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;
    setBusyAction("ship");
    try {
      const payload =
        data.order.productType === "PHYSICAL"
          ? { trackingCarrier: carrier, trackingNumber: trackingNo }
          : { virtualDeliveryContent: virtualContent };
      const res = await fetch(`/api/orders/${id}/ship`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error || t.shipFailed, "error");
        return;
      }
      toast(t.shipSuccess, "success");
      await loadOrder();
    } finally {
      setBusyAction(null);
    }
  };

  const handleConfirmReceipt = async () => {
    if (!confirm(t.confirmReceiptDialog)) return;
    setBusyAction("confirm");
    try {
      const res = await fetch(`/api/orders/${id}/confirm`, { method: "POST" });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error || t.confirmReceiptFailed, "error");
        return;
      }
      toast(t.confirmReceiptSuccess, "success");
      await Promise.all([loadOrder(), refreshAuth()]);
    } finally {
      setBusyAction(null);
    }
  };

  const handleRequestRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction("refund");
    try {
      const res = await fetch(`/api/orders/${id}/refund`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: refundReason }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error || t.refundFailed, "error");
        return;
      }
      toast(t.refundSubmitted, "info");
      setShowRefundForm(false);
      await loadOrder();
    } finally {
      setBusyAction(null);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction("review");
    try {
      const res = await fetch(`/api/orders/${id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, comment: reviewComment }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error || t.reviewFailed, "error");
        return;
      }
      toast(t.reviewSuccess, "success");
      await loadOrder();
    } finally {
      setBusyAction(null);
    }
  };

  const handleStartOrderChat = async () => {
    if (!data || !user) return;
    const peerUserId =
      data.viewerRole === "seller" ? data.order.buyerId : data.order.sellerId;
    if (!peerUserId || peerUserId === user.id) return;
    setBusyAction("chat");
    try {
      const res = await fetch("/api/chat/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          peerUserId,
          orderId: data.order.id,
          productId: data.order.items[0]?.productId ?? null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error || dict.product.chatOpenFailed, "error");
        return;
      }
      router.push(`/messages?c=${json.conversationId}&ctx=order`);
    } finally {
      setBusyAction(null);
    }
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto p-10 text-center text-sm text-zinc-400">
        {t.loading}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="max-w-md mx-auto p-14 text-center">
        <p className="font-semibold text-zinc-900">{t.notFound}</p>
        <Link
          href="/orders"
          className="inline-block mt-4 px-5 py-2 rounded-lg bg-zinc-900 text-white text-xs font-semibold"
        >
          {t.backToList}
        </Link>
      </div>
    );
  }

  const { order, paymentMeta, viewerRole } = data;
  const mins = String(Math.floor(remainingSec / 60)).padStart(2, "0");
  const secs = String(remainingSec % 60).padStart(2, "0");

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-5 sm:pt-8 pb-12 space-y-5">
      <div className="flex items-center justify-between gap-2">
        <Link
          href={viewerRole === "seller" ? "/orders?role=seller" : "/orders"}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-950 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> {t.backToList}
        </Link>
        <button
          type="button"
          onClick={loadOrder}
          className="inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-950 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" /> {t.refreshStatus}
        </button>
      </div>

      <section className="bg-white rounded-xl border border-zinc-200 px-5 py-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="font-mono-num text-xs text-zinc-500">
            {t.orderNoPrefix} {order.orderNo}
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <OrderStatusBadge status={order.status} />
            <ChainBadge chain={order.payChain} />
          </div>
        </div>

        {order.status === "PENDING_PAYMENT" && (
          <div className="text-right">
            <div className="text-[11px] text-zinc-400">{t.expiresIn}</div>
            <div className="font-mono-num text-lg font-bold text-zinc-950">
              {mins}:{secs}
            </div>
          </div>
        )}
      </section>

      {order.status === "PENDING_PAYMENT" && viewerRole === "buyer" && (
        <section className="bg-white rounded-xl border border-zinc-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-zinc-950">{t.cashierTitle}</h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                {paymentMeta.chainConfig.name}
              </p>
            </div>
            <div className="inline-flex bg-zinc-100 p-0.5 rounded-lg">
              {CHAIN_TABS.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  disabled={busyAction === "switch"}
                  onClick={() => handleSwitchChain(c.key)}
                  className={`px-3 py-1.5 rounded-md font-mono-num text-xs font-medium transition-colors cursor-pointer ${
                    order.payChain === c.key
                      ? "bg-white text-zinc-950 font-semibold shadow-2xs"
                      : "text-zinc-500 hover:text-zinc-900"
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <div className="p-5 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
              <div className="sm:col-span-5 flex flex-col items-center">
                <div className="p-3 bg-white rounded-xl border border-zinc-200">
                  <img
                    src={paymentMeta.qrDataUrl}
                    alt="USDT QR"
                    className="w-44 h-44"
                  />
                </div>
                <span className="text-[11px] text-zinc-400 mt-2 text-center">
                  {t.scanHintPrefix} {paymentMeta.chainConfig.shortName}{" "}
                  {t.scanHintSuffix}
                </span>
              </div>

              <div className="sm:col-span-7 space-y-3.5">
                <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200">
                  <div className="text-[11px] font-medium text-zinc-500">
                    {t.exactAmountLabel}
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <span className="font-mono-num text-2xl font-bold text-zinc-950">
                      {order.payAmountUsdt}{" "}
                      <span className="text-xs font-semibold text-zinc-500">
                        USDT
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        copyText(
                          order.payAmountUsdt,
                          "amount",
                          t.exactAmountCopyName
                        )
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium cursor-pointer shrink-0"
                    >
                      {copiedKey === "amount" ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {t.copyAmount}
                    </button>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200">
                  <div className="text-[11px] font-medium text-zinc-500">
                    {t.addressLabel} ({paymentMeta.chainConfig.shortName})
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <code className="font-mono-num text-xs font-medium text-zinc-900 break-all">
                      {order.payToAddress}
                    </code>
                    <button
                      type="button"
                      onClick={() =>
                        copyText(order.payToAddress, "addr", t.addressCopyName)
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white hover:border-zinc-900 text-zinc-900 text-xs font-medium cursor-pointer shrink-0"
                    >
                      {copiedKey === "addr" ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {dict.common.copy}
                    </button>
                  </div>
                </div>

                {paymentMeta.chainConfig.family === "EVM" && (
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={handleWalletDirectPay}
                    className="w-full py-2.5 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Wallet className="w-4 h-4" />
                    {busyAction === "wallet"
                      ? t.walletSigning
                      : `${t.walletPayBtn} (${paymentMeta.chainConfig.shortName} USDT)`}
                  </button>
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-zinc-200 space-y-2">
              <label className="block text-xs font-medium text-zinc-700">
                {t.txHashLabel}
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={txHashInput}
                  onChange={(e) => setTxHashInput(e.target.value)}
                  placeholder={
                    order.payChain === "TRC20"
                      ? t.txPlaceholderTron
                      : t.txPlaceholderEvm
                  }
                  className="flex-1 px-3.5 py-2.5 rounded-lg border border-zinc-300 font-mono-num text-xs outline-none focus:border-zinc-900"
                />
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => handleVerifyTx()}
                  className="px-5 py-2.5 rounded-lg bg-orange-600 hover:bg-orange-700 disabled:opacity-60 text-white text-xs sm:text-sm font-semibold cursor-pointer shrink-0"
                >
                  {busyAction === "verify" ? t.verifyingBtn : t.verifyBtn}
                </button>
              </div>
            </div>

            {paymentMeta.allowMockPayment && (
              <div className="rounded-xl border border-dashed border-orange-300 bg-orange-50/60 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="text-xs text-zinc-700">
                  <div className="font-semibold text-zinc-950">{t.mockTitle}</div>
                  <p className="mt-0.5 text-[11px] text-zinc-500">{t.mockDesc}</p>
                </div>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={handleMockPay}
                  className="px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold cursor-pointer shrink-0"
                >
                  {busyAction === "mock" ? t.mockingBtn : t.mockBtn}
                </button>
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={handleCancelOrder}
                className="text-xs text-zinc-400 hover:text-rose-600 font-medium cursor-pointer"
              >
                {t.cancelOrder}
              </button>
            </div>
          </div>
        </section>
      )}

      {order.virtualDeliveryContent && (
        <section className="rounded-xl bg-zinc-950 text-zinc-50 p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-orange-400">
              {t.virtualVaultTitle}
            </h2>
            <button
              type="button"
              onClick={() =>
                copyText(
                  order.virtualDeliveryContent || "",
                  "vkey",
                  t.virtualKeyCopyName
                )
              }
              className="inline-flex items-center gap-1 px-3 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-xs font-medium cursor-pointer"
            >
              {copiedKey === "vkey" ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              {dict.common.copy}
            </button>
          </div>
          <pre className="p-3.5 rounded-lg bg-zinc-900 border border-zinc-800 font-mono-num text-xs sm:text-sm text-zinc-100 whitespace-pre-wrap break-all select-all">
            {order.virtualDeliveryContent}
          </pre>
        </section>
      )}

      {order.productType === "PHYSICAL" && order.trackingNumber && (
        <section className="bg-white rounded-xl border border-zinc-200 px-5 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Truck className="w-4 h-4 text-zinc-700 shrink-0" />
            <div className="text-xs sm:text-sm">
              <div className="font-semibold text-zinc-950">
                {t.shippedPrefix} {order.trackingCarrier}
              </div>
              <div className="font-mono-num text-zinc-500 mt-0.5">
                {order.trackingNumber}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              copyText(order.trackingNumber || "", "track", t.trackingCopyName)
            }
            className="px-3 py-1.5 rounded-lg border border-zinc-200 hover:border-zinc-900 text-xs font-medium text-zinc-800 cursor-pointer shrink-0"
          >
            {t.copyTracking}
          </button>
        </section>
      )}

      {order.status === "PAID" && viewerRole === "seller" && (
        <section className="bg-white rounded-xl border border-zinc-300 p-5 space-y-3.5">
          <h2 className="text-sm font-bold text-zinc-950">{t.sellerShipTitle}</h2>
          <form onSubmit={handleShip} className="space-y-3">
            {order.productType === "PHYSICAL" ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-600 mb-1">
                    {t.carrierLabel}
                  </label>
                  <input
                    type="text"
                    required
                    value={carrier}
                    onChange={(e) => setCarrier(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm outline-none focus:border-zinc-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-600 mb-1">
                    {t.trackingLabel}
                  </label>
                  <input
                    type="text"
                    required
                    value={trackingNo}
                    onChange={(e) => setTrackingNo(e.target.value)}
                    placeholder={t.trackingPlaceholder}
                    className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm font-mono-num outline-none focus:border-zinc-900"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-zinc-600 mb-1">
                  {t.virtualDeliverLabel}
                </label>
                <textarea
                  rows={3}
                  required
                  value={virtualContent}
                  onChange={(e) => setVirtualContent(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-xs font-mono-num outline-none focus:border-zinc-900"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={busyAction !== null}
              className="px-5 py-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs sm:text-sm font-semibold cursor-pointer"
            >
              {busyAction === "ship" ? dict.common.submitting : t.confirmShipBtn}
            </button>
          </form>
        </section>
      )}

      {viewerRole === "buyer" &&
        (order.status === "PAID" || order.status === "SHIPPED") && (
          <section className="bg-white rounded-xl border border-zinc-200 p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-zinc-600">
                {order.status === "SHIPPED"
                  ? t.buyerShippedHint
                  : t.buyerPaidHint}
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowRefundForm((v) => !v)}
                  className="px-3.5 py-2 rounded-lg border border-zinc-300 hover:border-zinc-900 text-zinc-700 text-xs font-medium cursor-pointer"
                >
                  {t.requestRefundBtn}
                </button>
                {order.status === "SHIPPED" && (
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={handleConfirmReceipt}
                    className="px-5 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs sm:text-sm font-semibold cursor-pointer"
                  >
                    {busyAction === "confirm"
                      ? t.settlingBtn
                      : t.confirmReceiptBtn}
                  </button>
                )}
              </div>
            </div>

            {showRefundForm && (
              <form
                onSubmit={handleRequestRefund}
                className="pt-3 border-t border-zinc-200 space-y-2.5"
              >
                <textarea
                  rows={2}
                  required
                  minLength={4}
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                  placeholder={t.refundPlaceholder}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-xs outline-none focus:border-zinc-900"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowRefundForm(false)}
                    className="px-3 py-1.5 text-xs text-zinc-500 cursor-pointer"
                  >
                    {dict.common.cancel}
                  </button>
                  <button
                    type="submit"
                    disabled={busyAction !== null}
                    className="px-4 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    {t.submitRefundBtn}
                  </button>
                </div>
              </form>
            )}
          </section>
        )}

      {(order.refundReason || order.adminResolutionNote) && (
        <section className="bg-white border border-rose-200 rounded-xl p-4 text-xs space-y-1.5">
          <div className="font-semibold text-rose-700">{t.disputeRecordTitle}</div>
          {order.refundReason && (
            <p className="text-zinc-700">
              {t.disputeReasonPrefix}
              {order.refundReason}
            </p>
          )}
          {order.adminResolutionNote && (
            <p className="text-zinc-900 font-medium">
              {t.disputeResolutionPrefix}
              {order.adminResolutionNote}
            </p>
          )}
        </section>
      )}

      {viewerRole === "buyer" && order.status === "COMPLETED" && !order.review && (
        <section className="bg-white rounded-xl border border-zinc-200 p-5 space-y-3">
          <h2 className="text-sm font-semibold text-zinc-950">{t.reviewTitle}</h2>
          <form onSubmit={handleSubmitReview} className="space-y-3">
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating(n)}
                  className="cursor-pointer"
                >
                  <Star
                    className={`w-5 h-5 ${
                      n <= rating ? "fill-zinc-900 text-zinc-900" : "text-zinc-300"
                    }`}
                  />
                </button>
              ))}
              <span className="font-mono-num text-xs font-semibold text-zinc-600 ml-1">
                {rating}.0
              </span>
            </div>
            <textarea
              rows={2}
              required
              minLength={2}
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder={t.reviewPlaceholder}
              className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-xs sm:text-sm outline-none focus:border-zinc-900"
            />
            <button
              type="submit"
              disabled={busyAction !== null}
              className="px-4 py-2 rounded-lg bg-zinc-900 text-white text-xs font-semibold hover:bg-zinc-800 cursor-pointer"
            >
              {t.submitReviewBtn}
            </button>
          </form>
        </section>
      )}

      <section className="bg-white rounded-xl border border-zinc-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500 pb-3 border-b border-zinc-100">
          <div className="flex items-center gap-4">
            <span>
              {t.sellerPrefix}
              {order.seller.username}
            </span>
            <span>
              {t.buyerPrefix}
              {order.buyer.username}
            </span>
          </div>
          {(viewerRole === "buyer" || viewerRole === "seller") && (
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleStartOrderChat}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-orange-300 bg-orange-50/70 hover:bg-orange-100/80 text-orange-700 text-xs font-semibold transition-colors cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              {viewerRole === "seller" ? t.contactBuyer : t.contactSeller}
            </button>
          )}
        </div>

        <div className="space-y-3">
          {order.items.map((item) => {
            const locTitle = localizeProduct(item.titleSnapshot).title;
            return (
              <div key={item.id} className="flex items-center gap-3.5">
                <img
                  src={item.imageSnapshot}
                  alt={locTitle}
                  className="w-16 h-16 rounded-lg object-cover bg-zinc-100 border border-zinc-200/70 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <Link
                    href={`/products/${item.productId}`}
                    className="text-sm font-medium text-zinc-950 hover:text-orange-700 line-clamp-2"
                  >
                    {locTitle}
                  </Link>
                  <div className="font-mono-num text-xs text-zinc-500 mt-1">
                    {item.unitPriceUsdt} USDT × {item.quantity}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {order.shippingSnapshot && (
          <div className="pt-3 border-t border-zinc-100 text-xs text-zinc-600 space-y-0.5">
            <div className="font-semibold text-zinc-900 mb-1">
              {t.shippingAddressTitle}
            </div>
            <div>
              {order.shippingSnapshot.recipientName} · {order.shippingSnapshot.phone}
            </div>
            <div>
              {order.shippingSnapshot.region} {order.shippingSnapshot.detailAddress}
            </div>
          </div>
        )}

        {order.buyerNote && (
          <div className="pt-3 border-t border-zinc-100 text-xs text-zinc-600">
            <span className="font-semibold text-zinc-900">{t.buyerNotePrefix}</span>
            {order.buyerNote}
          </div>
        )}

        <div className="pt-3 border-t border-zinc-200 space-y-2 text-xs">
          <div className="flex justify-between text-zinc-600">
            <span>{t.subtotalLabel}</span>
            <span className="font-mono-num font-medium text-zinc-900">
              {order.subtotalUsdt} USDT
            </span>
          </div>
          <div className="flex justify-between text-zinc-600">
            <span>{t.paidAmountLabel}</span>
            <span className="font-mono-num font-semibold text-zinc-950">
              {order.payAmountUsdt} USDT
            </span>
          </div>
          {viewerRole !== "buyer" && (
            <>
              <div className="flex justify-between text-zinc-500">
                <span>{t.platformFeeLabel}</span>
                <span className="font-mono-num">-{order.platformFeeUsdt} USDT</span>
              </div>
              <div className="flex justify-between font-semibold text-zinc-950 pt-1">
                <span>{t.sellerNetLabel}</span>
                <span className="font-mono-num text-orange-700">
                  {order.sellerNetUsdt} USDT
                </span>
              </div>
            </>
          )}
          {order.txHash && (
            <div className="pt-2 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-2 text-zinc-500">
              <span>{t.txHashRowLabel}</span>
              <div className="flex items-center gap-1.5 font-mono-num text-[11px] text-zinc-800">
                <span className="max-w-52 truncate">{order.txHash}</span>
                {paymentMeta.explorerTxUrl && (
                  <a
                    href={paymentMeta.explorerTxUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-orange-700 hover:underline inline-flex items-center gap-0.5"
                  >
                    {t.explorerLink} <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
