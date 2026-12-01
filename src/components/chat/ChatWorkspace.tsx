"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Check,
  CheckCheck,
  ImagePlus,
  MessageSquare,
  Package,
  ReceiptText,
  Search,
  Send,
} from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useI18n } from "@/components/providers/I18nProvider";
import { OrderStatusBadge, ProductTypeBadge } from "@/components/ui/Badges";

interface ChatPeer {
  id: string;
  username: string;
  avatarUrl: string | null;
  role: string;
  isBanned: boolean;
}

interface ChatProductRef {
  id: string;
  sellerId: string;
  title: string;
  image: string;
  priceUsdt: string;
  productType: string;
  status: string;
}

interface ChatOrderRef {
  id: string;
  orderNo: string;
  status: string;
  payAmountUsdt: string;
  productType: string;
  firstItemTitle: string;
  firstItemImage: string;
}

interface ConversationListItem {
  id: string;
  peer: ChatPeer;
  lastProduct: ChatProductRef | null;
  lastOrder: ChatOrderRef | null;
  lastMessageText: string | null;
  lastMessageAt: string;
  unreadCount: number;
}

interface ChatMessageItem {
  id: string;
  senderId: string;
  sender: {
    id: string;
    username: string;
    avatarUrl: string | null;
    role: string;
  };
  msgType: "TEXT" | "IMAGE" | "PRODUCT_CARD" | "ORDER_CARD";
  content: string;
  imageUrl: string | null;
  product: ChatProductRef | null;
  order: ChatOrderRef | null;
  isRead: boolean;
  createdAt: string;
}

interface ActiveConversationData {
  id: string;
  peer: ChatPeer;
  lastProduct: ChatProductRef | null;
  lastOrder: ChatOrderRef | null;
  lastMessageText: string | null;
  lastMessageAt: string;
}

export function ChatWorkspace() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading: authLoading, setUnreadChatCount, toast } = useAuth();
  const { dict, locale, localizeProduct } = useI18n();
  const t = dict.chat;

  const initialConvParam = searchParams.get("c");
  const preferredCtx = searchParams.get("ctx") === "order" ? "order" : "product";

  const [conversations, setConversations] = useState<ConversationListItem[]>([]);
  const [listLoading, setListLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(initialConvParam);
  const [contextTab, setContextTab] = useState<"product" | "order">(preferredCtx);

  const [activeConv, setActiveConv] = useState<ActiveConversationData | null>(null);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [threadLoading, setThreadLoading] = useState(false);

  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const prevMsgCountRef = useRef<number>(0);

  // Sync URL ?c= changes
  useEffect(() => {
    if (initialConvParam) {
      setSelectedId(initialConvParam);
    }
  }, [initialConvParam]);

  useEffect(() => {
    setContextTab(preferredCtx);
  }, [preferredCtx]);

  const formatTimeShort = useCallback(
    (iso: string) => {
      const d = new Date(iso);
      const now = new Date();
      const sameDay =
        d.getFullYear() === now.getFullYear() &&
        d.getMonth() === now.getMonth() &&
        d.getDate() === now.getDate();
      if (sameDay) {
        return d.toLocaleTimeString(locale === "en" ? "en-US" : "zh-CN", {
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        });
      }
      return `${String(d.getMonth() + 1).padStart(2, "0")}/${String(
        d.getDate()
      ).padStart(2, "0")}`;
    },
    [locale]
  );

  const formatPreview = useCallback(
    (raw: string | null) => {
      if (!raw) return "";
      if (raw.startsWith("[IMAGE]")) {
        const rest = raw.slice(7).trim();
        return rest ? `${t.previewImage} ${rest}` : t.previewImage;
      }
      if (raw.startsWith("[PRODUCT_CARD]")) {
        const rest = raw.slice(14).trim();
        const loc = rest ? localizeProduct(rest).title : "";
        return loc ? `${t.previewProduct} ${loc}` : t.previewProduct;
      }
      if (raw.startsWith("[ORDER_CARD]")) {
        const rest = raw.slice(12).trim();
        return rest ? `${t.previewOrder} ${rest}` : t.previewOrder;
      }
      return raw;
    },
    [t.previewImage, t.previewOrder, t.previewProduct, localizeProduct]
  );

  const loadConversations = useCallback(
    async (silent = false) => {
      if (!user) return;
      if (!silent) setListLoading(true);
      try {
        const url = searchQuery.trim()
          ? `/api/chat/conversations?q=${encodeURIComponent(searchQuery.trim())}`
          : "/api/chat/conversations";
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) return;
        const json = await res.json();
        const list: ConversationListItem[] = json.conversations ?? [];
        setConversations(list);
        if (typeof json.totalUnread === "number") {
          setUnreadChatCount(json.totalUnread);
        }
        // On desktop, auto-select first conversation if none chosen
        setSelectedId((curr) => {
          if (curr) return curr;
          if (typeof window !== "undefined" && window.innerWidth >= 1024 && list.length > 0) {
            return list[0].id;
          }
          return null;
        });
      } finally {
        if (!silent) setListLoading(false);
      }
    },
    [user, searchQuery, setUnreadChatCount]
  );

  const loadMessages = useCallback(
    async (convId: string, silent = false) => {
      if (!user) return;
      if (!silent) setThreadLoading(true);
      try {
        const res = await fetch(`/api/chat/conversations/${convId}/messages`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const json = await res.json();
        setActiveConv(json.conversation);
        setMessages(json.messages ?? []);
        if (typeof json.totalUnread === "number") {
          setUnreadChatCount(json.totalUnread);
        }
        // Clear local unread count for this conversation immediately
        setConversations((prev) =>
          prev.map((c) => (c.id === convId ? { ...c, unreadCount: 0 } : c))
        );
      } finally {
        if (!silent) setThreadLoading(false);
      }
    },
    [user, setUnreadChatCount]
  );

  // Initial & search-triggered conversation list fetch
  useEffect(() => {
    if (user) {
      loadConversations(false);
    }
  }, [user, loadConversations]);

  // Load selected conversation thread
  useEffect(() => {
    if (!user || !selectedId) {
      setActiveConv(null);
      setMessages([]);
      prevMsgCountRef.current = 0;
      return;
    }
    prevMsgCountRef.current = 0;
    loadMessages(selectedId, false);
  }, [user, selectedId, loadMessages]);

  // Real-time smart polling (pauses when tab is hidden)
  useEffect(() => {
    if (!user) return;
    const msgInterval = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      if (selectedId) {
        loadMessages(selectedId, true);
      }
    }, 2500);

    const listInterval = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      loadConversations(true);
    }, 5000);

    return () => {
      clearInterval(msgInterval);
      clearInterval(listInterval);
    };
  }, [user, selectedId, loadMessages, loadConversations]);

  // Auto-scroll smoothly when new messages arrive
  useEffect(() => {
    const count = messages.length;
    if (count === 0) return;
    const isInitialLoad = prevMsgCountRef.current === 0;
    const grew = count > prevMsgCountRef.current;
    prevMsgCountRef.current = count;

    if (isInitialLoad) {
      messagesEndRef.current?.scrollIntoView({ behavior: "auto" });
      return;
    }
    if (grew) {
      const container = scrollContainerRef.current;
      const nearBottom =
        !container ||
        container.scrollHeight - container.scrollTop - container.clientHeight < 180;
      const lastFromMe = messages[count - 1]?.senderId === user?.id;
      if (nearBottom || lastFromMe) {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
      }
    }
  }, [messages, user?.id]);

  const handleSelectConversation = (id: string) => {
    setSelectedId(id);
    router.replace(`/messages?c=${id}`, { scroll: false });
  };

  const handleBackMobile = () => {
    setSelectedId(null);
    router.replace("/messages", { scroll: false });
  };

  const sendPayload = async (payload: {
    msgType: "TEXT" | "IMAGE" | "PRODUCT_CARD" | "ORDER_CARD";
    content?: string;
    imageUrl?: string;
    productId?: string;
    orderId?: string;
  }) => {
    if (!selectedId || sending) return;
    setSending(true);
    try {
      const res = await fetch(`/api/chat/conversations/${selectedId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error || t.sendFailed, "error");
        return false;
      }
      const newMsg: ChatMessageItem = json.message;
      setMessages((prev) => [...prev, newMsg]);
      loadConversations(true);
      return true;
    } finally {
      setSending(false);
    }
  };

  const handleSendText = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const content = draft.trim();
    if (!content || !selectedId || sending) return;
    setDraft("");
    const ok = await sendPayload({ msgType: "TEXT", content });
    if (!ok) {
      setDraft(content);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendText();
    }
  };

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedId) return;
    e.target.value = "";
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: form });
      const json = await res.json();
      if (!res.ok || !json.url) {
        toast(json.error || t.uploadFailed, "error");
        return;
      }
      await sendPayload({ msgType: "IMAGE", imageUrl: json.url, content: "" });
    } catch {
      toast(t.uploadFailed, "error");
    } finally {
      setUploading(false);
    }
  };

  const handleSendProductCard = async () => {
    if (!activeConv?.lastProduct) return;
    const ok = await sendPayload({
      msgType: "PRODUCT_CARD",
      productId: activeConv.lastProduct.id,
      content: activeConv.lastProduct.title,
    });
    if (ok) toast(t.cardSent, "success");
  };

  const handleSendOrderCard = async () => {
    if (!activeConv?.lastOrder) return;
    const ok = await sendPayload({
      msgType: "ORDER_CARD",
      orderId: activeConv.lastOrder.id,
      content: activeConv.lastOrder.orderNo,
    });
    if (ok) toast(t.orderCardSent, "success");
  };

  const applyQuickReply = (text: string) => {
    setDraft(text);
    textareaRef.current?.focus();
  };

  if (!authLoading && !user) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center">
        <div className="w-12 h-12 rounded-xl bg-orange-50 border border-orange-200 text-orange-600 flex items-center justify-center mx-auto mb-3">
          <MessageSquare className="w-5 h-5" />
        </div>
        <p className="font-semibold text-zinc-900">{t.needLogin}</p>
        <Link
          href="/auth/login?next=/messages"
          className="inline-block mt-4 px-5 py-2.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold transition-colors"
        >
          {dict.common.loginNow}
        </Link>
      </div>
    );
  }

  if (!user) return null;

  const totalUnread = conversations.reduce((sum, c) => sum + c.unreadCount, 0);
  const quickReplies = [t.quick1, t.quick2, t.quick3, t.quick4];
  const hasProduct = Boolean(activeConv?.lastProduct);
  const hasOrder = Boolean(activeConv?.lastOrder);
  const showOrderCtx = hasOrder && (contextTab === "order" || !hasProduct);
  const showProductCtx = hasProduct && !showOrderCtx;

  return (
    <div className="max-w-6xl mx-auto px-0 sm:px-6 lg:pt-6 lg:pb-6">
      <div className="bg-white lg:rounded-xl lg:border lg:border-zinc-200 overflow-hidden flex h-[calc(100dvh-56px-60px)] lg:h-[calc(100dvh-64px-48px)] min-h-[520px]">
        {/* Left Pane: Conversation List */}
        <aside
          className={`${
            selectedId ? "hidden lg:flex" : "flex"
          } w-full lg:w-80 xl:w-[340px] flex-col border-r border-zinc-200 bg-white shrink-0`}
        >
          <div className="p-4 border-b border-zinc-200 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold text-zinc-950 tracking-tight">
                  {t.pageTitle}
                </h1>
                {totalUnread > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-orange-600 text-white font-mono-num text-[11px] font-semibold">
                    {totalUnread} {t.unreadUnit}
                  </span>
                )}
              </div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono-num text-zinc-400">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                {t.liveSyncTag}
              </span>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="w-full pl-8 pr-3 py-2 rounded-lg bg-zinc-100/90 border border-transparent focus:bg-white focus:border-zinc-900 outline-none text-xs text-zinc-900 placeholder:text-zinc-400 transition-colors"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-zinc-100">
            {listLoading ? (
              <div className="p-4 space-y-3 animate-pulse">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-zinc-200/70 shrink-0" />
                    <div className="flex-1 space-y-1.5">
                      <div className="h-3.5 bg-zinc-200/70 rounded w-1/2" />
                      <div className="h-3 bg-zinc-100 rounded w-4/5" />
                    </div>
                  </div>
                ))}
              </div>
            ) : conversations.length === 0 ? (
              <div className="px-5 py-12 text-center space-y-3">
                <div className="w-10 h-10 rounded-xl bg-zinc-100 text-zinc-400 flex items-center justify-center mx-auto">
                  <MessageSquare className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-zinc-900">{t.emptyListTitle}</p>
                  <p className="text-xs text-zinc-500 mt-1 leading-relaxed">
                    {t.emptyListDesc}
                  </p>
                </div>
                <Link
                  href="/"
                  className="inline-block px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold transition-colors"
                >
                  {t.browseStore}
                </Link>
              </div>
            ) : (
              conversations.map((conv) => {
                const isSelected = conv.id === selectedId;
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => handleSelectConversation(conv.id)}
                    className={`w-full text-left px-4 py-3.5 flex items-start gap-3 transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-orange-50/75 border-l-2 border-l-orange-600"
                        : "hover:bg-zinc-50 border-l-2 border-l-transparent"
                    }`}
                  >
                    <div className="relative shrink-0">
                      <div className="w-10 h-10 rounded-lg bg-zinc-900 text-white font-semibold text-sm flex items-center justify-center">
                        {conv.peer.username.slice(0, 1).toUpperCase()}
                      </div>
                      {conv.unreadCount > 0 && (
                        <span className="absolute -top-1.5 -right-1.5 min-w-4.5 h-4.5 px-1 rounded-full bg-orange-600 text-white font-mono-num text-[10px] font-semibold flex items-center justify-center ring-2 ring-white">
                          {conv.unreadCount > 99 ? "99+" : conv.unreadCount}
                        </span>
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-semibold text-sm text-zinc-950 truncate">
                            {conv.peer.username}
                          </span>
                          {conv.peer.role === "ADMIN" && (
                            <span className="px-1.5 py-0.2 rounded bg-orange-50 border border-orange-200 text-orange-700 text-[10px] font-semibold shrink-0">
                              {t.adminTag}
                            </span>
                          )}
                        </div>
                        <span className="font-mono-num text-[11px] text-zinc-400 shrink-0">
                          {formatTimeShort(conv.lastMessageAt)}
                        </span>
                      </div>

                      <p
                        className={`text-xs mt-1 truncate ${
                          conv.unreadCount > 0
                            ? "text-zinc-900 font-medium"
                            : "text-zinc-500"
                        }`}
                      >
                        {formatPreview(conv.lastMessageText) ||
                          (conv.lastProduct
                            ? localizeProduct(conv.lastProduct.title).title
                            : "...")}
                      </p>
                    </div>

                    {conv.lastProduct && (
                      <img
                        src={conv.lastProduct.image}
                        alt=""
                        className="w-10 h-10 rounded-md object-cover bg-zinc-100 border border-zinc-200/80 shrink-0"
                      />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Pane: Active Chat Thread (Full-screen overlay on mobile) */}
        <section
          className={`${
            selectedId
              ? "fixed inset-0 z-50 lg:static lg:z-auto flex"
              : "hidden lg:flex"
          } flex-1 flex-col bg-[#faf9f7] min-w-0`}
        >
          {!selectedId || !activeConv ? (
            threadLoading ? (
              <div className="flex-1 flex items-center justify-center text-xs text-zinc-400">
                {dict.common.loading}
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center px-6 text-center">
                <div className="w-12 h-12 rounded-xl bg-white border border-zinc-200 text-orange-600 flex items-center justify-center mb-3">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <p className="text-sm font-semibold text-zinc-900">
                  {t.selectPromptTitle}
                </p>
                <p className="text-xs text-zinc-500 mt-1 max-w-xs leading-relaxed">
                  {t.selectPromptDesc}
                </p>
              </div>
            )
          ) : (
            <>
              {/* Thread Top Header */}
              <div className="bg-white border-b border-zinc-200 px-3 sm:px-5 h-14 flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={handleBackMobile}
                    className="lg:hidden p-1.5 -ml-1 rounded-lg hover:bg-zinc-100 text-zinc-700 cursor-pointer"
                    aria-label={t.backToList}
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div className="w-8 h-8 rounded-lg bg-zinc-900 text-white text-xs font-semibold flex items-center justify-center shrink-0">
                    {activeConv.peer.username.slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-sm text-zinc-950 truncate">
                        {activeConv.peer.username}
                      </span>
                      {activeConv.peer.role === "ADMIN" && (
                        <span className="px-1.5 py-0.5 rounded bg-orange-50 border border-orange-200 text-orange-700 text-[10px] font-semibold">
                          {t.adminTag}
                        </span>
                      )}
                      {activeConv.peer.isBanned && (
                        <span className="px-1.5 py-0.5 rounded bg-rose-50 border border-rose-200 text-rose-700 text-[10px] font-semibold">
                          {t.bannedTag}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Context Switcher when both product & order exist */}
                {hasProduct && hasOrder && (
                  <div className="inline-flex bg-zinc-100 p-0.5 rounded-lg text-[11px] font-medium shrink-0">
                    <button
                      type="button"
                      onClick={() => setContextTab("product")}
                      className={`px-2 py-1 rounded-md cursor-pointer ${
                        contextTab === "product"
                          ? "bg-white text-zinc-950 font-semibold"
                          : "text-zinc-500"
                      }`}
                    >
                      <Package className="w-3 h-3 inline mr-1" />
                      {t.pinnedProductLabel}
                    </button>
                    <button
                      type="button"
                      onClick={() => setContextTab("order")}
                      className={`px-2 py-1 rounded-md cursor-pointer ${
                        contextTab === "order"
                          ? "bg-white text-zinc-950 font-semibold"
                          : "text-zinc-500"
                      }`}
                    >
                      <ReceiptText className="w-3 h-3 inline mr-1" />
                      {t.pinnedOrderLabel}
                    </button>
                  </div>
                )}
              </div>

              {/* Pinned Product Context Bar */}
              {showProductCtx && activeConv.lastProduct && (
                <div className="bg-white/95 border-b border-zinc-200 px-3 sm:px-5 py-2.5 flex items-center justify-between gap-3 shrink-0">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={activeConv.lastProduct.image}
                      alt=""
                      className="w-10 h-10 rounded-lg object-cover bg-zinc-100 border border-zinc-200 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-zinc-900 truncate">
                        {localizeProduct(activeConv.lastProduct.title).title}
                      </div>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="font-mono-num text-xs font-bold text-orange-600">
                          {activeConv.lastProduct.priceUsdt} USDT
                        </span>
                        <span className="text-[10px] text-zinc-400 hidden sm:inline">
                          {t.pinnedProductLabel}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {!activeConv.peer.isBanned && (
                      <button
                        type="button"
                        disabled={sending}
                        onClick={handleSendProductCard}
                        className="px-2.5 py-1.5 rounded-lg border border-orange-200 bg-orange-50/70 hover:bg-orange-100/70 text-orange-700 text-[11px] font-semibold cursor-pointer transition-colors"
                      >
                        {t.sendProductCard}
                      </button>
                    )}
                    <Link
                      href={`/products/${activeConv.lastProduct.id}`}
                      className="px-2.5 py-1.5 rounded-lg border border-zinc-200 hover:border-zinc-900 bg-white text-zinc-800 text-[11px] font-semibold transition-colors"
                    >
                      {activeConv.lastProduct.sellerId !== user.id
                        ? t.buyProduct
                        : t.viewProduct}
                    </Link>
                  </div>
                </div>
              )}

              {/* Pinned Order Context Bar */}
              {showOrderCtx && activeConv.lastOrder && (
                <div className="bg-white/95 border-b border-zinc-200 px-3 sm:px-5 py-2.5 flex items-center justify-between gap-3 shrink-0">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={activeConv.lastOrder.firstItemImage}
                      alt=""
                      className="w-10 h-10 rounded-lg object-cover bg-zinc-100 border border-zinc-200 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-num text-xs font-semibold text-zinc-900">
                          {activeConv.lastOrder.orderNo}
                        </span>
                        <OrderStatusBadge status={activeConv.lastOrder.status} />
                      </div>
                      <div className="font-mono-num text-xs font-bold text-orange-600 mt-0.5">
                        {activeConv.lastOrder.payAmountUsdt} USDT
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {!activeConv.peer.isBanned && (
                      <button
                        type="button"
                        disabled={sending}
                        onClick={handleSendOrderCard}
                        className="px-2.5 py-1.5 rounded-lg border border-orange-200 bg-orange-50/70 hover:bg-orange-100/70 text-orange-700 text-[11px] font-semibold cursor-pointer transition-colors"
                      >
                        {t.sendOrderCard}
                      </button>
                    )}
                    <Link
                      href={`/orders/${activeConv.lastOrder.id}`}
                      className="px-2.5 py-1.5 rounded-lg border border-zinc-200 hover:border-zinc-900 bg-white text-zinc-800 text-[11px] font-semibold transition-colors"
                    >
                      {t.viewOrder}
                    </Link>
                  </div>
                </div>
              )}

              {/* Message Stream */}
              <div
                ref={scrollContainerRef}
                className="flex-1 overflow-y-auto px-3.5 sm:px-5 py-4 space-y-3.5"
              >
                {messages.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-center px-6">
                    <p className="text-xs text-zinc-400 max-w-xs leading-relaxed">
                      {t.emptyThread}
                    </p>
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isMe = msg.senderId === user.id;

                    return (
                      <div
                        key={msg.id}
                        className={`flex items-end gap-2 ${
                          isMe ? "justify-end" : "justify-start"
                        }`}
                      >
                        {!isMe && (
                          <div className="w-7 h-7 rounded-md bg-zinc-900 text-white text-[11px] font-semibold flex items-center justify-center shrink-0 mb-4">
                            {msg.sender.username.slice(0, 1).toUpperCase()}
                          </div>
                        )}

                        <div
                          className={`max-w-[82%] sm:max-w-[70%] flex flex-col ${
                            isMe ? "items-end" : "items-start"
                          }`}
                        >
                          {msg.msgType === "PRODUCT_CARD" && msg.product ? (
                            <Link
                              href={`/products/${msg.product.id}`}
                              className="block w-64 sm:w-72 rounded-xl bg-white border border-zinc-200 hover:border-orange-400 p-3 transition-colors"
                            >
                              <div className="flex items-center gap-3">
                                <img
                                  src={msg.product.image}
                                  alt=""
                                  className="w-14 h-14 rounded-lg object-cover bg-zinc-100 border border-zinc-200 shrink-0"
                                />
                                <div className="flex-1 min-w-0">
                                  <div className="text-xs font-semibold text-zinc-950 line-clamp-2 leading-snug">
                                    {localizeProduct(msg.product.title).title}
                                  </div>
                                  <div className="mt-1.5 flex items-center justify-between gap-2">
                                    <span className="font-mono-num text-xs font-bold text-orange-600">
                                      {msg.product.priceUsdt} USDT
                                    </span>
                                    <ProductTypeBadge
                                      productType={msg.product.productType}
                                      virtualDeliveryMode={null}
                                    />
                                  </div>
                                </div>
                              </div>
                            </Link>
                          ) : msg.msgType === "ORDER_CARD" && msg.order ? (
                            <Link
                              href={`/orders/${msg.order.id}`}
                              className="block w-64 sm:w-72 rounded-xl bg-white border border-zinc-200 hover:border-orange-400 p-3 transition-colors space-y-2"
                            >
                              <div className="flex items-center justify-between gap-2 text-[11px]">
                                <span className="font-mono-num font-semibold text-zinc-700">
                                  {msg.order.orderNo}
                                </span>
                                <OrderStatusBadge status={msg.order.status} />
                              </div>
                              <div className="flex items-center gap-2.5">
                                <img
                                  src={msg.order.firstItemImage}
                                  alt=""
                                  className="w-11 h-11 rounded-md object-cover bg-zinc-100 border border-zinc-200 shrink-0"
                                />
                                <div className="min-w-0">
                                  <div className="text-xs text-zinc-800 truncate">
                                    {localizeProduct(msg.order.firstItemTitle).title}
                                  </div>
                                  <div className="font-mono-num text-xs font-bold text-orange-600 mt-0.5">
                                    {msg.order.payAmountUsdt} USDT
                                  </div>
                                </div>
                              </div>
                            </Link>
                          ) : msg.msgType === "IMAGE" && msg.imageUrl ? (
                            <a
                              href={msg.imageUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="block rounded-xl overflow-hidden border border-zinc-200 bg-white"
                            >
                              <img
                                src={msg.imageUrl}
                                alt="chat image"
                                className="max-w-[240px] max-h-[240px] object-cover block"
                              />
                            </a>
                          ) : (
                            <div
                              className={`px-3.5 py-2.5 rounded-2xl text-xs sm:text-sm leading-relaxed whitespace-pre-wrap break-words ${
                                isMe
                                  ? "bg-orange-600 text-white rounded-br-sm"
                                  : "bg-white border border-zinc-200 text-zinc-900 rounded-bl-sm"
                              }`}
                            >
                              {msg.content}
                            </div>
                          )}

                          <div className="mt-1 px-1 flex items-center gap-1.5 font-mono-num text-[10px] text-zinc-400">
                            <span>{formatTimeShort(msg.createdAt)}</span>
                            {isMe && (
                              <span
                                className={`inline-flex items-center gap-0.5 ${
                                  msg.isRead ? "text-orange-600" : "text-zinc-400"
                                }`}
                              >
                                {msg.isRead ? (
                                  <>
                                    <CheckCheck className="w-3 h-3" />
                                    {t.readLabel}
                                  </>
                                ) : (
                                  <>
                                    <Check className="w-3 h-3" />
                                    {t.sentLabel}
                                  </>
                                )}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Composer Area */}
              {activeConv.peer.isBanned ? (
                <div className="bg-zinc-100 border-t border-zinc-200 px-4 py-3 text-center text-xs text-zinc-500">
                  {t.peerBannedNotice}
                </div>
              ) : (
                <div className="bg-white border-t border-zinc-200 px-3 sm:px-4 pt-2.5 pb-3 pb-safe shrink-0 space-y-2">
                  {/* Quick Reply Chips */}
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                    {quickReplies.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => applyQuickReply(q)}
                        className="shrink-0 px-2.5 py-1 rounded-full bg-zinc-100 hover:bg-orange-50 hover:text-orange-700 border border-transparent hover:border-orange-200 text-[11px] text-zinc-600 transition-colors cursor-pointer"
                      >
                        {q}
                      </button>
                    ))}
                  </div>

                  {/* Input Form */}
                  <form onSubmit={handleSendText} className="flex items-end gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleUploadImage}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={uploading || sending}
                      onClick={() => fileInputRef.current?.click()}
                      className="p-2.5 rounded-lg border border-zinc-200 hover:border-orange-500 hover:text-orange-600 text-zinc-600 transition-colors cursor-pointer shrink-0"
                      title={uploading ? t.uploading : t.uploadImage}
                      aria-label={t.uploadImage}
                    >
                      <ImagePlus className="w-4 h-4" />
                    </button>

                    <textarea
                      ref={textareaRef}
                      rows={1}
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder={t.inputPlaceholder}
                      className="flex-1 resize-none max-h-28 px-3.5 py-2.5 rounded-lg border border-zinc-200 bg-zinc-50 focus:bg-white focus:border-zinc-900 outline-none text-xs sm:text-sm text-zinc-900 placeholder:text-zinc-400 transition-colors"
                    />

                    <button
                      type="submit"
                      disabled={sending || !draft.trim()}
                      className="px-4 py-2.5 rounded-lg bg-orange-600 hover:bg-orange-700 disabled:bg-zinc-200 disabled:text-zinc-400 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {t.sendBtn}
                    </button>
                  </form>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
