"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Plus, ArrowRight } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useI18n } from "@/components/providers/I18nProvider";
import { AdminTradeBlockedCard } from "@/components/ui/AdminTradeBlockedCard";

interface CheckoutItem {
  productId: string;
  cartItemId?: string;
  title: string;
  image: string;
  priceUsdt: string;
  priceMicro: string;
  quantity: number;
  productType: "PHYSICAL" | "VIRTUAL";
  virtualDeliveryMode?: string | null;
  sellerName: string;
}

interface Address {
  id: string;
  recipientName: string;
  phone: string;
  region: string;
  detailAddress: string;
  isDefault: boolean;
}

const CHAIN_LIST = [
  { key: "TRC20" as const, name: "TRON (TRC-20)" },
  { key: "BSC" as const, name: "BNB Chain (BEP-20)" },
  { key: "POLYGON" as const, name: "Polygon PoS" },
  { key: "ETH" as const, name: "Ethereum (ERC-20)" },
];

function CheckoutInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading: authLoading, refreshAuth, toast } = useAuth();
  const { dict, localizeProduct } = useI18n();

  const productId = searchParams.get("productId");
  const qtyParam = Math.max(1, Number(searchParams.get("qty") || "1") || 1);
  const groupKey = searchParams.get("groupKey");

  const [items, setItems] = useState<CheckoutItem[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [showAddAddress, setShowAddAddress] = useState(false);
  const [newAddr, setNewAddr] = useState({
    recipientName: "",
    phone: "",
    region: "",
    detailAddress: "",
  });
  const [payChain, setPayChain] = useState<"TRC20" | "BSC" | "POLYGON" | "ETH">(
    "TRC20"
  );
  const [buyerNote, setBuyerNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setLoading(false);
      return;
    }

    const load = async () => {
      try {
        const addrRes = await fetch("/api/addresses", { cache: "no-store" });
        if (addrRes.ok) {
          const addrJson = await addrRes.json();
          const list: Address[] = addrJson.addresses ?? [];
          setAddresses(list);
          if (list.length > 0) setSelectedAddressId(list[0].id);
          else setShowAddAddress(true);
        }

        if (productId) {
          const pRes = await fetch(`/api/products/${productId}`, {
            cache: "no-store",
          });
          if (pRes.ok) {
            const pJson = await pRes.json();
            const p = pJson.product;
            setItems([
              {
                productId: p.id,
                title: p.title,
                image: p.images[0] || "/icon.svg",
                priceUsdt: p.priceUsdt,
                priceMicro: p.priceMicro,
                quantity: Math.min(qtyParam, p.stock || 1),
                productType: p.productType,
                virtualDeliveryMode: p.virtualDeliveryMode,
                sellerName: p.seller?.username || dict.common.sellerFallback,
              },
            ]);
          }
        } else if (groupKey) {
          const cRes = await fetch("/api/cart", { cache: "no-store" });
          if (cRes.ok) {
            const cJson = await cRes.json();
            const grp = (cJson.groups ?? []).find(
              (g: { groupKey: string }) => g.groupKey === groupKey
            );
            if (grp) {
              setItems(
                grp.items.map(
                  (it: {
                    id: string;
                    productId: string;
                    title: string;
                    image: string;
                    priceUsdt: string;
                    priceMicro: string;
                    quantity: number;
                    productType: "PHYSICAL" | "VIRTUAL";
                    virtualDeliveryMode?: string | null;
                  }) => ({
                    productId: it.productId,
                    cartItemId: it.id,
                    title: it.title,
                    image: it.image,
                    priceUsdt: it.priceUsdt,
                    priceMicro: it.priceMicro,
                    quantity: it.quantity,
                    productType: it.productType,
                    virtualDeliveryMode: it.virtualDeliveryMode,
                    sellerName: grp.seller.username,
                  })
                )
              );
            }
          }
        }
      } finally {
        setLoading(false);
      }
    };

    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, authLoading, productId, qtyParam, groupKey]);

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/addresses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...newAddr, isDefault: addresses.length === 0 }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast(json.error || dict.checkout.addressSaveFailed, "error");
      return;
    }
    setAddresses((prev) => [json.address, ...prev]);
    setSelectedAddressId(json.address.id);
    setShowAddAddress(false);
    setNewAddr({ recipientName: "", phone: "", region: "", detailAddress: "" });
    toast(dict.checkout.addressSaved, "success");
  };

  const productType = items[0]?.productType ?? "PHYSICAL";
  const subtotalMicro = items.reduce(
    (acc, it) => acc + BigInt(it.priceMicro) * BigInt(it.quantity),
    0n
  );
  const subtotalDisplay = (Number(subtotalMicro) / 1_000_000).toFixed(2);

  const handlePlaceOrder = async () => {
    if (items.length === 0) return;
    if (productType === "PHYSICAL" && !selectedAddressId) {
      toast(dict.checkout.needAddress, "error");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: items.map((i) => ({
            productId: i.productId,
            quantity: i.quantity,
          })),
          payChain,
          shippingAddressId:
            productType === "PHYSICAL" ? selectedAddressId : undefined,
          buyerNote,
          clearCartItemIds: items
            .map((i) => i.cartItemId)
            .filter((x): x is string => Boolean(x)),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error || dict.checkout.orderCreateFailed, "error");
        return;
      }
      await refreshAuth();
      toast(dict.checkout.orderCreated, "success");
      router.push(`/orders/${json.order.id}`);
    } finally {
      setSubmitting(false);
    }
  };

  if (!authLoading && !user) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center">
        <p className="font-semibold text-zinc-900">{dict.checkout.needLogin}</p>
        <Link
          href="/auth/login"
          className="inline-block mt-4 px-5 py-2.5 rounded-lg bg-zinc-900 text-white text-xs font-semibold"
        >
          {dict.common.loginNow}
        </Link>
      </div>
    );
  }

  if (!authLoading && user?.role === "ADMIN") {
    return <AdminTradeBlockedCard />;
  }

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto p-10 text-center text-sm text-zinc-400">
        {dict.checkout.loading}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center">
        <p className="font-semibold text-zinc-900">{dict.checkout.noItems}</p>
        <Link
          href="/"
          className="inline-block mt-4 px-5 py-2.5 rounded-lg bg-zinc-900 text-white text-xs font-semibold"
        >
          {dict.checkout.backToShop}
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-5 sm:pt-8 pb-12 space-y-5">
      <div className="pb-4 border-b border-zinc-200">
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-950">
          {dict.checkout.pageTitle}
        </h1>
      </div>

      {productType === "PHYSICAL" ? (
        <section className="bg-white rounded-xl border border-zinc-200 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-zinc-950">
              {dict.checkout.addressTitle}
            </h2>
            <button
              type="button"
              onClick={() => setShowAddAddress((v) => !v)}
              className="text-xs font-semibold text-orange-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              {showAddAddress ? dict.checkout.collapse : dict.checkout.addAddress}
            </button>
          </div>

          {addresses.length > 0 && (
            <div className="space-y-2">
              {addresses.map((addr) => (
                <label
                  key={addr.id}
                  className={`flex items-start gap-3 p-3.5 rounded-lg border cursor-pointer transition-colors ${
                    selectedAddressId === addr.id
                      ? "border-zinc-950 bg-zinc-50 ring-1 ring-zinc-950"
                      : "border-zinc-200 hover:border-zinc-400"
                  }`}
                >
                  <input
                    type="radio"
                    name="shippingAddress"
                    checked={selectedAddressId === addr.id}
                    onChange={() => setSelectedAddressId(addr.id)}
                    className="mt-1 accent-zinc-900"
                  />
                  <div className="text-xs sm:text-sm">
                    <div className="font-semibold text-zinc-950">
                      {addr.recipientName}
                      <span className="ml-2 font-mono-num font-normal text-zinc-500">
                        {addr.phone}
                      </span>
                    </div>
                    <div className="text-zinc-600 text-xs mt-0.5">
                      {addr.region} {addr.detailAddress}
                    </div>
                  </div>
                </label>
              ))}
            </div>
          )}

          {showAddAddress && (
            <form
              onSubmit={handleSaveAddress}
              className="pt-3 border-t border-zinc-100 grid grid-cols-1 sm:grid-cols-2 gap-2.5"
            >
              <input
                type="text"
                required
                placeholder={dict.checkout.recipientPlaceholder}
                value={newAddr.recipientName}
                onChange={(e) =>
                  setNewAddr((s) => ({ ...s, recipientName: e.target.value }))
                }
                className="px-3 py-2 rounded-lg border border-zinc-300 text-xs outline-none focus:border-zinc-900"
              />
              <input
                type="text"
                required
                placeholder={dict.checkout.phonePlaceholder}
                value={newAddr.phone}
                onChange={(e) =>
                  setNewAddr((s) => ({ ...s, phone: e.target.value }))
                }
                className="px-3 py-2 rounded-lg border border-zinc-300 text-xs outline-none focus:border-zinc-900"
              />
              <input
                type="text"
                required
                placeholder={dict.checkout.regionPlaceholder}
                value={newAddr.region}
                onChange={(e) =>
                  setNewAddr((s) => ({ ...s, region: e.target.value }))
                }
                className="px-3 py-2 rounded-lg border border-zinc-300 text-xs outline-none focus:border-zinc-900"
              />
              <input
                type="text"
                required
                placeholder={dict.checkout.detailPlaceholder}
                value={newAddr.detailAddress}
                onChange={(e) =>
                  setNewAddr((s) => ({ ...s, detailAddress: e.target.value }))
                }
                className="px-3 py-2 rounded-lg border border-zinc-300 text-xs outline-none focus:border-zinc-900"
              />
              <div className="sm:col-span-2 flex justify-end">
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-zinc-900 text-white text-xs font-semibold hover:bg-zinc-800 cursor-pointer"
                >
                  {dict.checkout.saveAndUse}
                </button>
              </div>
            </form>
          )}
        </section>
      ) : (
        <section className="bg-white border border-zinc-200 rounded-xl px-5 py-4 flex items-center gap-3">
          <span className="w-2 h-2 rounded-full bg-orange-600 shrink-0" />
          <div className="text-xs text-zinc-700">
            <span className="font-semibold text-zinc-950">
              {dict.checkout.virtualNoticeBold}
            </span>{" "}
            {dict.checkout.virtualNoticeRest}
          </div>
        </section>
      )}

      <section className="bg-white rounded-xl border border-zinc-200 p-5 space-y-3.5">
        <div className="text-xs font-medium text-zinc-500 pb-2.5 border-b border-zinc-100">
          {dict.checkout.sellerPrefix}
          {items[0].sellerName}
        </div>
        {items.map((item) => {
          const locTitle = localizeProduct(item.title).title;
          return (
            <div key={item.productId} className="flex items-center gap-3.5">
              <img
                src={item.image}
                alt={locTitle}
                className="w-16 h-16 rounded-lg object-cover bg-zinc-100 border border-zinc-200/70 shrink-0"
              />
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-zinc-950 line-clamp-2">
                  {locTitle}
                </div>
                <div className="mt-1 flex items-center justify-between font-mono-num text-xs">
                  <span className="font-semibold text-zinc-950">
                    {item.priceUsdt} USDT
                  </span>
                  <span className="text-zinc-500">× {item.quantity}</span>
                </div>
              </div>
            </div>
          );
        })}

        <div className="pt-2 border-t border-zinc-100">
          <input
            type="text"
            value={buyerNote}
            onChange={(e) => setBuyerNote(e.target.value)}
            placeholder={dict.checkout.buyerNotePlaceholder}
            className="w-full px-3.5 py-2 rounded-lg bg-zinc-50 border border-zinc-200 text-xs outline-none focus:bg-white focus:border-zinc-900"
          />
        </div>
      </section>

      <section className="bg-white rounded-xl border border-zinc-200 p-5 space-y-3">
        <h2 className="text-sm font-bold text-zinc-950">
          {dict.checkout.selectChainTitle}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {CHAIN_LIST.map((c) => {
            const copy = dict.checkout.chains[c.key];
            return (
              <button
                key={c.key}
                type="button"
                onClick={() => setPayChain(c.key)}
                className={`p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
                  payChain === c.key
                    ? "border-zinc-950 bg-zinc-50 ring-1 ring-zinc-950"
                    : "border-zinc-200 hover:border-zinc-400"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono-num font-semibold text-xs sm:text-sm text-zinc-950">
                    {c.name}
                  </span>
                  <span className="text-[10px] font-medium text-zinc-500">
                    {copy.tag}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-500 mt-1">{copy.desc}</p>
              </button>
            );
          })}
        </div>
      </section>

      <section className="bg-white rounded-xl border border-zinc-200 p-5 space-y-4">
        <div className="flex items-baseline justify-between">
          <span className="text-sm text-zinc-600">{dict.checkout.totalLabel}</span>
          <span className="font-mono-num font-bold text-2xl text-zinc-950">
            {subtotalDisplay}{" "}
            <span className="text-xs font-medium text-zinc-500">USDT</span>
          </span>
        </div>

        <p className="text-xs text-zinc-500 leading-relaxed">
          {dict.checkout.escrowHint}
        </p>

        <button
          type="button"
          disabled={submitting}
          onClick={handlePlaceOrder}
          className="w-full py-3 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          {submitting ? dict.checkout.submittingBtn : dict.checkout.submitBtn}
          <ArrowRight className="w-4 h-4" />
        </button>
      </section>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-sm text-zinc-400">Loading...</div>}>
      <CheckoutInner />
    </Suspense>
  );
}
