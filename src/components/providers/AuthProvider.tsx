"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { X } from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";

export interface AuthUser {
  id: string;
  email: string;
  username: string;
  avatarUrl: string | null;
  bio: string | null;
  role: string;
  walletAddress: string | null;
  balanceMicro: string;
  balanceUsdt: string;
  frozenMicro: string;
  frozenUsdt: string;
}

interface ToastItem {
  id: number;
  type: "success" | "error" | "info";
  message: string;
}

interface AppContextValue {
  user: AuthUser | null;
  cartCount: number;
  unreadChatCount: number;
  demoMode: boolean;
  loading: boolean;
  refreshAuth: () => Promise<void>;
  refreshUnreadChat: () => Promise<void>;
  setCartCount: (n: number) => void;
  setUnreadChatCount: (n: number) => void;
  logout: () => Promise<void>;
  toast: (message: string, type?: "success" | "error" | "info") => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { dict } = useI18n();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [cartCount, setCartCount] = useState(0);
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [demoMode, setDemoMode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const toast = useCallback(
    (message: string, type: "success" | "error" | "info" = "info") => {
      const id = Date.now() + Math.random();
      setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3200);
    },
    []
  );

  const refreshAuth = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user ?? null);
        setCartCount(data.cartCount ?? 0);
        setUnreadChatCount(data.unreadChatCount ?? 0);
        setDemoMode(Boolean(data.demoMode));
      }
    } catch {
      // ignore network error
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshUnreadChat = useCallback(async () => {
    try {
      const res = await fetch("/api/chat/unread", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setUnreadChatCount(data.unreadCount ?? 0);
      }
    } catch {
      // ignore network error
    }
  }, []);

  useEffect(() => {
    refreshAuth();
  }, [refreshAuth]);

  useEffect(() => {
    if (!user) return;
    const tick = () => {
      if (typeof document !== "undefined" && document.hidden) return;
      refreshUnreadChat();
    };
    const timer = setInterval(tick, 10000);
    const onFocus = () => refreshUnreadChat();
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [user, refreshUnreadChat]);

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setCartCount(0);
    setUnreadChatCount(0);
    toast(dict.common.logoutSuccess, "info");
  }, [toast, dict.common.logoutSuccess]);

  return (
    <AppContext.Provider
      value={{
        user,
        cartCount,
        unreadChatCount,
        demoMode,
        loading,
        refreshAuth,
        refreshUnreadChat,
        setCartCount,
        setUnreadChatCount,
        logout,
        toast,
      }}
    >
      {children}
      <div className="fixed top-4 right-4 left-4 sm:left-auto sm:w-96 z-50 flex flex-col gap-2 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-xl bg-zinc-900 text-zinc-50 border border-zinc-800 shadow-lg text-xs sm:text-sm font-medium animate-fade-up"
          >
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                t.type === "success"
                  ? "bg-emerald-400"
                  : t.type === "error"
                    ? "bg-rose-400"
                    : "bg-zinc-400"
              }`}
            />
            <span className="flex-1 leading-snug">{t.message}</span>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
              className="text-zinc-400 hover:text-white cursor-pointer"
              aria-label={dict.common.closeNotification}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
