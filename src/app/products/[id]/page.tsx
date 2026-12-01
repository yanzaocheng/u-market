"use client";

import React, { useEffect, useState, use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ShoppingBag, Star, Send, Minus, Plus, MessageSquare } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useI18n } from "@/components/providers/I18nProvider";
import { ProductTypeBadge, ConditionText } from "@/components/ui/Badges";

interface ProductDetailData {
  product: {
    id: string;
    sellerId: string;
    title: string;
    description: string;
    images: string[];
    productType: "PHYSICAL" | "VIRTUAL";
    virtualDeliveryMode: "AUTO_STOCK" | "MANUAL" | null;
    priceUsdt: string;
    stock: number;
    condition: string;
    status: string;
    salesCount: number;
    viewCount: number;
    createdAt: string;
    seller: { id: string; username: string; avatarUrl: string | null; bio: string | null };
    category: { id: string; slug: string; name: string };
  };
  sellerSummary: {
    totalSales: number;
    activeListings: number;
    avgRating: number;
    reviewCount: number;
  };
  reviews: Array<{
    id: string;
    rating: number;
    comment: string;
    createdAt: string;
    buyer: { id: string; username: string };
  }>;
  messages: Array<{
    id: string;
    content: string;
    createdAt: string;
    sender: { id: string; username: string };
  }>;
}

export default function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const { user, setCartCount, toast } = useAuth();
  const { dict, tCategory, localizeProduct, formatDateTime } = useI18n();

  const [data, setData] = useState<ProductDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeImage, setActiveImage] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [addingCart, setAddingCart] = useState(false);
  const [startingChat, setStartingChat] = useState(false);
  const [msgText, setMsgText] = useState("");
  const [sendingMsg, setSendingMsg] = useState(false);
  const [activeTab, setActiveTab] = useState<"messages" | "reviews">("messages");

  const loadDetail = async () => {
    try {
      const res = await fetch(`/api/products/${id}`, { cache: "no-store" });
      if (!res.ok) {
        setData(null);
        return;
      }
      setData(await res.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDetail();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const handleAddToCart = async () => {
    if (!user) {
      toast(dict.product.loginToCart, "info");
      router.push(`/auth/login?next=/products/${id}`);
      return;
    }
    setAddingCart(true);
    try {
      const res = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: id, quantity }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error || dict.product.addCartFailed, "error");
        return;
      }
      setCartCount(json.cartCount);
      toast(dict.product.addedToCart, "success");
    } finally {
      setAddingCart(false);
    }
  };

  const handleBuyNow = () => {
    if (!user) {
      toast(dict.product.loginToBuy, "info");
      router.push(`/auth/login?next=/products/${id}`);
      return;
    }
    router.push(`/checkout?productId=${id}&qty=${quantity}`);
  };

  const handleChatSeller = async () => {
    if (!data) return;
    if (!user) {
      toast(dict.product.loginToChat, "info");
      router.push(`/auth/login?next=/products/${id}`);
      return;
    }
    if (user.id === data.product.sellerId) return;
    setStartingChat(true);
    try {
      const res = await fetch("/api/chat/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          peerUserId: data.product.sellerId,
          productId: data.product.id,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error || dict.product.chatOpenFailed, "error");
        return;
      }
      router.push(`/messages?c=${json.conversationId}`);
    } finally {
      setStartingChat(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast(dict.product.loginToMessage, "info");
      router.push(`/auth/login?next=/products/${id}`);
      return;
    }
    if (!msgText.trim()) return;
    setSendingMsg(true);
    try {
      const res = await fetch(`/api/products/${id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: msgText.trim() }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error || dict.product.msgFailed, "error");
        return;
      }
      setMsgText("");
      toast(dict.product.msgSent, "success");
      loadDetail();
    } finally {
      setSendingMsg(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 animate-pulse">
        <div className="lg:col-span-6 aspect-square rounded-xl bg-zinc-200/70" />
        <div className="lg:col-span-6 space-y-4">
          <div className="h-5 bg-zinc-200/70 rounded w-1/3" />
          <div className="h-8 bg-zinc-200/70 rounded w-5/6" />
          <div className="h-10 bg-zinc-200/70 rounded w-1/2" />
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <p className="text-base font-semibold text-zinc-900">
          {dict.product.notFound}
        </p>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 mt-4 px-4 py-2 rounded-lg bg-zinc-900 text-white text-xs font-semibold"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> {dict.product.backHome}
        </Link>
      </div>
    );
  }

  const { product, sellerSummary, reviews, messages } = data;
  const localized = localizeProduct(product.title, product.description);
  const isOwner = user?.id === product.sellerId;
  const isAdmin = user?.role === "ADMIN";
  const canBuy = product.status === "ACTIVE" && product.stock > 0 && !isOwner && !isAdmin;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-4 sm:pt-7 pb-12">
      {/* Breadcrumb */}
      <div className="flex items-center justify-between mb-5 text-xs text-zinc-500">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 hover:text-zinc-950 font-medium transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> {dict.product.backToAll}
        </Link>
        <div className="flex items-center gap-3 font-mono-num">
          <span>{tCategory(product.category.slug, product.category.name)}</span>
          <span className="text-zinc-300">/</span>
          <span>
            {dict.product.views} {product.viewCount}
          </span>
          <span>
            {dict.product.sold} {product.salesCount}
          </span>
        </div>
      </div>

      {/* Main Editorial Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-start">
        <div className="lg:col-span-6 space-y-3">
          <div className="aspect-square rounded-xl overflow-hidden bg-zinc-100 border border-zinc-200">
            <img
              src={product.images[activeImage] || product.images[0]}
              alt={localized.title}
              className="w-full h-full object-cover"
            />
          </div>
          {product.images.length > 1 && (
            <div className="flex gap-2.5 overflow-x-auto no-scrollbar">
              {product.images.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveImage(idx)}
                  className={`w-16 h-16 rounded-lg overflow-hidden border transition-colors shrink-0 cursor-pointer ${
                    activeImage === idx
                      ? "border-zinc-950 ring-1 ring-zinc-950"
                      : "border-zinc-200 opacity-75 hover:opacity-100"
                  }`}
                >
                  <img src={img} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 space-y-5">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <ProductTypeBadge
                productType={product.productType}
                virtualDeliveryMode={product.virtualDeliveryMode}
              />
              <span className="text-xs text-zinc-500">
                <ConditionText condition={product.condition} />
              </span>
              <span className="text-zinc-300">·</span>
              <span className="text-xs font-mono-num text-zinc-500">
                {dict.product.stockPrefix} {product.stock} {dict.product.stockSuffix}
              </span>
            </div>

            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-950 leading-snug">
              {localized.title}
            </h1>

            <div className="mt-4 pb-5 border-b border-zinc-200 flex items-baseline justify-between gap-4">
              <div className="flex items-baseline gap-1.5">
                <span className="font-mono-num text-3xl sm:text-4xl font-bold text-orange-600 tracking-tight">
                  {product.priceUsdt}
                </span>
                <span className="font-mono-num text-sm font-semibold text-zinc-500">
                  USDT
                </span>
              </div>
              <span className="text-xs font-mono-num text-zinc-400">
                TRC-20 / BSC / Polygon / ERC-20
              </span>
            </div>
          </div>

          <div className="space-y-4 pb-5 border-b border-zinc-200">
            {canBuy && (
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-600">
                  {dict.product.quantity}
                </span>
                <div className="inline-flex items-center border border-zinc-200 bg-white rounded-lg overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="w-9 h-9 flex items-center justify-center hover:bg-zinc-100 text-zinc-700 cursor-pointer"
                    aria-label={dict.product.decreaseQty}
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-10 text-center font-mono-num text-sm font-semibold text-zinc-950">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
                    className="w-9 h-9 flex items-center justify-center hover:bg-zinc-100 text-zinc-700 cursor-pointer"
                    aria-label={dict.product.increaseQty}
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            <div className="hidden lg:flex items-center gap-3">
              {isAdmin ? (
                <Link
                  href="/admin"
                  className="w-full py-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-sm font-semibold text-center transition-colors"
                >
                  {dict.common.adminManageInConsole}
                </Link>
              ) : isOwner ? (
                <Link
                  href="/seller/products"
                  className="w-full py-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-sm font-semibold text-center transition-colors"
                >
                  {dict.product.manageMyProduct}
                </Link>
              ) : product.stock <= 0 || product.status !== "ACTIVE" ? (
                <button
                  type="button"
                  disabled
                  className="w-full py-3 rounded-xl bg-zinc-200 text-zinc-500 text-sm font-semibold cursor-not-allowed"
                >
                  {dict.product.unavailable}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleBuyNow}
                    className="flex-[1.35] py-3 px-5 rounded-xl bg-orange-600 hover:bg-orange-700 active:scale-[0.985] text-white text-sm font-semibold transition-all cursor-pointer"
                  >
                    {dict.product.buyNowUsdt}
                  </button>
                  <button
                    type="button"
                    disabled={addingCart}
                    onClick={handleAddToCart}
                    className="flex-1 py-3 px-4 rounded-xl border border-zinc-300 bg-white hover:border-orange-600 hover:text-orange-700 text-zinc-900 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    {addingCart ? dict.product.addingCart : dict.product.addToCart}
                  </button>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-zinc-500 pt-1">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-orange-600" />
                {dict.product.escrowTerm1}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-zinc-400" />
                {dict.product.escrowTerm2}
              </span>
              {product.productType === "VIRTUAL" &&
                product.virtualDeliveryMode === "AUTO_STOCK" && (
                  <span className="inline-flex items-center gap-1.5 text-orange-700 font-medium">
                    <span className="w-1.5 h-1.5 rounded-full bg-orange-600" />
                    {dict.product.escrowTermAuto}
                  </span>
                )}
            </div>
          </div>

          <div className="flex items-start gap-3.5 pb-5 border-b border-zinc-200">
            <div className="w-10 h-10 rounded-lg bg-zinc-900 text-white font-semibold text-sm flex items-center justify-center shrink-0">
              {product.seller.username.slice(0, 1).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-sm text-zinc-950 truncate">
                  {product.seller.username}
                </span>
                <span className="inline-flex items-center gap-1 font-mono-num text-xs font-medium text-zinc-700 shrink-0">
                  <Star className="w-3.5 h-3.5 fill-zinc-900 text-zinc-900" />
                  {sellerSummary.avgRating.toFixed(1)}
                  <span className="text-zinc-400">({sellerSummary.reviewCount})</span>
                </span>
              </div>
              <p className="text-xs text-zinc-500 mt-1 leading-relaxed line-clamp-2">
                {product.seller.bio || dict.product.sellerDefaultBio}
              </p>
              <div className="mt-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-4 text-[11px] font-mono-num text-zinc-400">
                  <span>
                    {dict.product.sellerActiveListings} {sellerSummary.activeListings}
                  </span>
                  <span>
                    {dict.product.sellerTotalSales} {sellerSummary.totalSales}
                  </span>
                </div>
                {!isOwner && (
                  <button
                    type="button"
                    disabled={startingChat}
                    onClick={handleChatSeller}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-orange-300 bg-orange-50/70 hover:bg-orange-100/80 text-orange-700 text-xs font-semibold transition-colors cursor-pointer shrink-0"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    {dict.product.chatSeller}
                  </button>
                )}
              </div>
            </div>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-2.5">
              {dict.product.descriptionHeading}
            </h2>
            <div className="text-sm text-zinc-700 whitespace-pre-line leading-[1.7] max-w-[65ch]">
              {localized.description}
            </div>
          </div>
        </div>
      </div>

      {/* Q&A & Reviews */}
      <section className="mt-10 bg-white rounded-xl border border-zinc-200 overflow-hidden">
        <div className="flex items-center gap-6 px-5 border-b border-zinc-200 text-sm">
          <button
            type="button"
            onClick={() => setActiveTab("messages")}
            className={`py-3.5 border-b-2 transition-colors cursor-pointer ${
              activeTab === "messages"
                ? "border-orange-600 text-zinc-950 font-semibold"
                : "border-transparent text-zinc-500 hover:text-zinc-900"
            }`}
          >
            {dict.product.tabMessages}
            <span className="ml-1.5 font-mono-num text-xs text-zinc-400">
              {messages.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("reviews")}
            className={`py-3.5 border-b-2 transition-colors cursor-pointer ${
              activeTab === "reviews"
                ? "border-orange-600 text-zinc-950 font-semibold"
                : "border-transparent text-zinc-500 hover:text-zinc-900"
            }`}
          >
            {dict.product.tabReviews}
            <span className="ml-1.5 font-mono-num text-xs text-zinc-400">
              {reviews.length}
            </span>
          </button>
        </div>

        <div className="p-5">
          {activeTab === "messages" ? (
            <div className="space-y-4">
              {messages.length === 0 ? (
                <p className="text-xs text-zinc-400 py-6 text-center">
                  {dict.product.emptyMessages}
                </p>
              ) : (
                <div className="divide-y divide-zinc-100">
                  {messages.map((m) => (
                    <div key={m.id} className="py-3 first:pt-0 text-sm">
                      <div className="flex items-center justify-between gap-2 text-xs mb-1">
                        <span className="font-semibold text-zinc-900">
                          {m.sender.username}
                          {m.sender.id === product.sellerId && (
                            <span className="ml-2 px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-600 text-[10px] font-medium">
                              {dict.product.sellerTag}
                            </span>
                          )}
                        </span>
                        <span className="font-mono-num text-zinc-400 text-[11px]">
                          {formatDateTime(m.createdAt)}
                        </span>
                      </div>
                      <p className="text-zinc-700 text-xs sm:text-sm leading-relaxed">
                        {m.content}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={handleSendMessage} className="flex gap-2 pt-2">
                <input
                  type="text"
                  value={msgText}
                  onChange={(e) => setMsgText(e.target.value)}
                  placeholder={dict.product.msgPlaceholder}
                  className="flex-1 px-3.5 py-2.5 rounded-lg border border-zinc-200 bg-zinc-50 focus:bg-white focus:border-zinc-900 text-xs sm:text-sm outline-none transition-colors"
                />
                <button
                  type="submit"
                  disabled={sendingMsg || !msgText.trim()}
                  className="px-4 py-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 disabled:bg-zinc-300 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" /> {dict.product.send}
                </button>
              </form>
            </div>
          ) : reviews.length === 0 ? (
            <p className="text-xs text-zinc-400 py-8 text-center">
              {dict.product.emptyReviews}
            </p>
          ) : (
            <div className="divide-y divide-zinc-100">
              {reviews.map((r) => (
                <div key={r.id} className="py-3.5 first:pt-0">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-semibold text-zinc-900">
                      {r.buyer.username}
                    </span>
                    <div className="flex items-center gap-0.5">
                      {Array.from({ length: r.rating }).map((_, i) => (
                        <Star
                          key={i}
                          className="w-3.5 h-3.5 fill-zinc-900 text-zinc-900"
                        />
                      ))}
                    </div>
                  </div>
                  <p className="text-xs sm:text-sm text-zinc-700 leading-relaxed">
                    {r.comment}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Mobile Sticky Bottom Bar */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-zinc-200 px-3.5 py-2.5 pb-safe">
        <div className="flex items-center gap-2">
          {!isOwner && (
            <button
              type="button"
              disabled={startingChat}
              onClick={handleChatSeller}
              className="min-w-[44px] min-h-[44px] flex flex-col items-center justify-center px-1.5 text-orange-700 cursor-pointer"
            >
              <MessageSquare className="w-5 h-5" />
              <span className="text-[10px] font-semibold">
                {dict.product.chatSellerShort}
              </span>
            </button>
          )}
          {!isAdmin && (
            <Link
              href="/cart"
              className="min-w-[44px] min-h-[44px] flex flex-col items-center justify-center px-1.5 text-zinc-600"
            >
              <ShoppingBag className="w-5 h-5" />
              <span className="text-[10px] font-medium">{dict.nav.cart}</span>
            </Link>
          )}

          {isAdmin ? (
            <Link
              href="/admin"
              className="flex-1 py-3 rounded-xl bg-zinc-900 text-white text-xs font-semibold text-center"
            >
              {dict.common.adminManageInConsole}
            </Link>
          ) : isOwner ? (
            <Link
              href="/seller/products"
              className="flex-1 py-3 rounded-xl bg-zinc-900 text-white text-xs font-semibold text-center"
            >
              {dict.product.manageMyProduct}
            </Link>
          ) : !canBuy ? (
            <button
              type="button"
              disabled
              className="flex-1 py-3 rounded-xl bg-zinc-200 text-zinc-500 text-xs font-semibold"
            >
              {dict.product.unavailableShort}
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={addingCart}
                onClick={handleAddToCart}
                className="flex-1 py-3 rounded-xl border border-zinc-300 bg-white text-zinc-900 text-xs font-semibold"
              >
                {dict.product.addToCart}
              </button>
              <button
                type="button"
                onClick={handleBuyNow}
                className="flex-[1.35] py-3 rounded-xl bg-orange-600 text-white text-xs font-semibold"
              >
                {dict.product.buyNowShort}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
