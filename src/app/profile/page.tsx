"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Trash2, LogOut, ArrowUpRight, Globe, KeyRound } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useI18n } from "@/components/providers/I18nProvider";
import { LOCALE_META, SUPPORTED_LOCALES } from "@/lib/i18n/config";

interface Address {
  id: string;
  recipientName: string;
  phone: string;
  region: string;
  detailAddress: string;
  isDefault: boolean;
}

export default function ProfilePage() {
  const router = useRouter();
  const { user, unreadChatCount, loading: authLoading, refreshAuth, logout, toast } = useAuth();
  const { locale, setLocale, dict } = useI18n();
  const t = dict.profile;

  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [walletAddress, setWalletAddress] = useState("");
  const [saving, setSaving] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingCreds, setSavingCreds] = useState(false);

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [newAddr, setNewAddr] = useState({
    recipientName: "",
    phone: "",
    region: "",
    detailAddress: "",
  });

  const loadAddresses = useCallback(async () => {
    const res = await fetch("/api/addresses", { cache: "no-store" });
    if (res.ok) {
      const json = await res.json();
      setAddresses(json.addresses ?? []);
    }
  }, []);

  useEffect(() => {
    if (user) {
      setUsername(user.username);
      setBio(user.bio || "");
      setWalletAddress(user.walletAddress || "");
      loadAddresses();
    }
  }, [user, loadAddresses]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, bio, walletAddress }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error || t.saveFailed, "error");
        return;
      }
      await refreshAuth();
      toast(t.profileSaved, "success");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = newEmail.trim();
    if (!trimmedEmail && !newPassword) {
      toast(t.credentialsNothingChanged, "error");
      return;
    }
    if (newPassword && newPassword !== confirmPassword) {
      toast(t.passwordMismatch, "error");
      return;
    }
    setSavingCreds(true);
    try {
      const res = await fetch("/api/auth/credentials", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword,
          newEmail: trimmedEmail || undefined,
          newPassword: newPassword || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error || t.saveFailed, "error");
        return;
      }
      setCurrentPassword("");
      setNewEmail("");
      setNewPassword("");
      setConfirmPassword("");
      await refreshAuth();
      toast(t.credentialsSaved, "success");
    } finally {
      setSavingCreds(false);
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/addresses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newAddr),
    });
    const json = await res.json();
    if (!res.ok) {
      toast(json.error || t.addFailed, "error");
      return;
    }
    setNewAddr({ recipientName: "", phone: "", region: "", detailAddress: "" });
    setShowAdd(false);
    toast(t.addressSaved, "success");
    loadAddresses();
  };

  const handleDeleteAddress = async (id: string) => {
    const res = await fetch(`/api/addresses/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast(t.addressDeleted, "info");
      loadAddresses();
    }
  };

  const handleLogout = async () => {
    await logout();
    router.push("/");
  };

  if (!authLoading && !user) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center">
        <p className="font-semibold text-zinc-900">{t.needLogin}</p>
        <Link
          href="/auth/login?next=/profile"
          className="inline-block mt-4 px-5 py-2.5 rounded-lg bg-zinc-900 text-white text-xs font-semibold"
        >
          {dict.common.loginNow}
        </Link>
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-5 sm:pt-8 pb-12 space-y-6">
      {/* Account Card */}
      <section className="bg-white rounded-xl border border-zinc-200 overflow-hidden">
        <div className="p-5 sm:p-6 flex items-center justify-between gap-4 border-b border-zinc-200">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-zinc-900 text-white font-semibold text-lg flex items-center justify-center">
              {user.username.slice(0, 1).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold text-zinc-950">{user.username}</h1>
                {user.role === "ADMIN" && (
                  <span className="px-2 py-0.5 rounded bg-orange-50 border border-orange-200 text-orange-700 text-[10px] font-semibold">
                    {t.adminBadge}
                  </span>
                )}
              </div>
              <p className="font-mono-num text-xs text-zinc-500 mt-0.5">
                {user.email}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-200 hover:border-zinc-900 text-xs font-medium text-zinc-700 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" /> {t.logoutBtn}
          </button>
        </div>

        {user.role === "ADMIN" ? (
          <div className="grid grid-cols-2 divide-x divide-zinc-200">
            <Link
              href="/admin"
              className="p-4 hover:bg-orange-50/50 transition-colors flex flex-col justify-between"
            >
              <span className="text-[11px] text-orange-700 font-medium">
                {t.hubAdmin}
              </span>
              <div className="mt-1.5 flex items-center justify-between">
                <span className="text-sm font-semibold text-orange-900">
                  {t.hubAdminAction}
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 text-orange-700" />
              </div>
            </Link>

            <Link
              href="/messages"
              className="p-4 hover:bg-zinc-50 transition-colors flex flex-col justify-between"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] text-zinc-500">{t.hubMessages}</span>
                {unreadChatCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-orange-600 text-white font-mono-num text-[10px] font-semibold">
                    {unreadChatCount > 99 ? "99+" : unreadChatCount}
                  </span>
                )}
              </div>
              <div className="mt-1.5 flex items-center justify-between">
                <span className="text-sm font-semibold text-zinc-950">
                  {t.hubMessagesAction}
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 text-zinc-400" />
              </div>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 divide-x divide-zinc-200">
            <Link
              href="/wallet"
              className="p-4 hover:bg-zinc-50 transition-colors flex flex-col justify-between"
            >
              <span className="text-[11px] text-zinc-500">{t.hubWallet}</span>
              <div className="mt-1.5 flex items-center justify-between">
                <span className="font-mono-num text-sm font-bold text-zinc-950">
                  {user.balanceUsdt} U
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 text-zinc-400" />
              </div>
            </Link>

            <Link
              href="/messages"
              className="p-4 hover:bg-zinc-50 transition-colors flex flex-col justify-between"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] text-zinc-500">{t.hubMessages}</span>
                {unreadChatCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-orange-600 text-white font-mono-num text-[10px] font-semibold">
                    {unreadChatCount > 99 ? "99+" : unreadChatCount}
                  </span>
                )}
              </div>
              <div className="mt-1.5 flex items-center justify-between">
                <span className="text-sm font-semibold text-zinc-950">
                  {t.hubMessagesAction}
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 text-zinc-400" />
              </div>
            </Link>

            <Link
              href="/seller/products"
              className="p-4 hover:bg-zinc-50 transition-colors flex flex-col justify-between"
            >
              <span className="text-[11px] text-zinc-500">{t.hubSeller}</span>
              <div className="mt-1.5 flex items-center justify-between">
                <span className="text-sm font-semibold text-zinc-950">
                  {t.hubSellerAction}
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 text-zinc-400" />
              </div>
            </Link>

            <Link
              href="/orders"
              className="p-4 hover:bg-zinc-50 transition-colors flex flex-col justify-between"
            >
              <span className="text-[11px] text-zinc-500">{t.hubOrders}</span>
              <div className="mt-1.5 flex items-center justify-between">
                <span className="text-sm font-semibold text-zinc-950">
                  {t.hubOrdersAction}
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 text-zinc-400" />
              </div>
            </Link>

            <Link
              href="/sell"
              className="p-4 hover:bg-zinc-50 transition-colors flex flex-col justify-between"
            >
              <span className="text-[11px] text-zinc-500">{t.hubPublish}</span>
              <div className="mt-1.5 flex items-center justify-between">
                <span className="text-sm font-semibold text-orange-700">
                  {t.hubPublishAction}
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 text-orange-700" />
              </div>
            </Link>
          </div>
        )}
      </section>

      {/* Language Preference Card */}
      <section className="bg-white rounded-xl border border-zinc-200 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-sm font-bold text-zinc-950 flex items-center gap-1.5">
            <Globe className="w-4 h-4 text-zinc-500" />
            {t.languageTitle}
          </h2>
          <p className="text-xs text-zinc-500 mt-0.5">{t.languageDesc}</p>
        </div>
        <div className="inline-flex bg-zinc-100 p-0.5 rounded-lg shrink-0">
          {SUPPORTED_LOCALES.map((loc) => (
            <button
              key={loc}
              type="button"
              onClick={() => setLocale(loc)}
              className={`px-4 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                locale === loc
                  ? "bg-white text-zinc-950 font-semibold shadow-2xs"
                  : "text-zinc-500 hover:text-zinc-900"
              }`}
            >
              {LOCALE_META[loc].name}
            </button>
          ))}
        </div>
      </section>

      {/* Profile Settings */}
      <section className="bg-white rounded-xl border border-zinc-200 p-5 sm:p-6">
        <h2 className="text-sm font-bold text-zinc-950 mb-4">{t.settingsTitle}</h2>
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                {t.nicknameLabel}
              </label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg border border-zinc-300 text-sm outline-none focus:border-zinc-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                {t.defaultWalletLabel}
              </label>
              <input
                type="text"
                value={walletAddress}
                onChange={(e) => setWalletAddress(e.target.value)}
                placeholder="T... / 0x..."
                className="w-full px-3.5 py-2 rounded-lg border border-zinc-300 font-mono-num text-xs sm:text-sm outline-none focus:border-zinc-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">
              {t.bioLabel}
            </label>
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg border border-zinc-300 text-sm outline-none focus:border-zinc-900"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs sm:text-sm font-semibold cursor-pointer"
          >
            {saving ? dict.common.saving : dict.common.save}
          </button>
        </form>
      </section>

      {/* Account Security: Change Login Email & Password */}
      <section className="bg-white rounded-xl border border-zinc-200 p-5 sm:p-6">
        <div className="mb-4">
          <h2 className="text-sm font-bold text-zinc-950 flex items-center gap-1.5">
            <KeyRound className="w-4 h-4 text-orange-600" />
            {t.securityTitle}
          </h2>
          <p className="text-xs text-zinc-500 mt-1">{t.securityDesc}</p>
        </div>

        <form onSubmit={handleSaveCredentials} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                {t.currentPasswordLabel}
              </label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder={t.currentPasswordPlaceholder}
                className="w-full px-3.5 py-2 rounded-lg border border-zinc-300 text-sm outline-none focus:border-zinc-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                {t.newEmailLabel}
              </label>
              <input
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder={t.newEmailPlaceholder}
                className="w-full px-3.5 py-2 rounded-lg border border-zinc-300 font-mono-num text-xs sm:text-sm outline-none focus:border-zinc-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                {t.newPasswordLabel}
              </label>
              <input
                type="password"
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder={t.newPasswordPlaceholder}
                className="w-full px-3.5 py-2 rounded-lg border border-zinc-300 text-sm outline-none focus:border-zinc-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                {t.confirmPasswordLabel}
              </label>
              <input
                type="password"
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder={t.confirmPasswordPlaceholder}
                className="w-full px-3.5 py-2 rounded-lg border border-zinc-300 text-sm outline-none focus:border-zinc-900"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingCreds}
            className="px-5 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 disabled:opacity-60 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
          >
            {savingCreds ? dict.common.saving : t.credentialsSaveBtn}
          </button>
        </form>
      </section>

      {/* Shipping Addresses (Marketplace Users Only) */}
      {user.role !== "ADMIN" && (
        <section className="bg-white rounded-xl border border-zinc-200 p-5 sm:p-6 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-zinc-950">
            {t.addressBookTitle}
            <span className="ml-1.5 font-mono-num text-xs text-zinc-400">
              ({addresses.length})
            </span>
          </h2>
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="text-xs font-semibold text-orange-700 hover:underline cursor-pointer"
          >
            {showAdd ? dict.common.cancel : t.addAddressBtn}
          </button>
        </div>

        {showAdd && (
          <form
            onSubmit={handleAddAddress}
            className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-4 rounded-xl bg-zinc-50 border border-zinc-200"
          >
            <input
              type="text"
              required
              placeholder={dict.checkout.recipientPlaceholder}
              value={newAddr.recipientName}
              onChange={(e) =>
                setNewAddr((s) => ({ ...s, recipientName: e.target.value }))
              }
              className="px-3 py-2 rounded-lg border border-zinc-300 bg-white text-xs outline-none focus:border-zinc-900"
            />
            <input
              type="text"
              required
              placeholder={dict.checkout.phonePlaceholder}
              value={newAddr.phone}
              onChange={(e) => setNewAddr((s) => ({ ...s, phone: e.target.value }))}
              className="px-3 py-2 rounded-lg border border-zinc-300 bg-white text-xs outline-none focus:border-zinc-900"
            />
            <input
              type="text"
              required
              placeholder={dict.checkout.regionPlaceholder}
              value={newAddr.region}
              onChange={(e) => setNewAddr((s) => ({ ...s, region: e.target.value }))}
              className="px-3 py-2 rounded-lg border border-zinc-300 bg-white text-xs outline-none focus:border-zinc-900"
            />
            <input
              type="text"
              required
              placeholder={dict.checkout.detailPlaceholder}
              value={newAddr.detailAddress}
              onChange={(e) =>
                setNewAddr((s) => ({ ...s, detailAddress: e.target.value }))
              }
              className="px-3 py-2 rounded-lg border border-zinc-300 bg-white text-xs outline-none focus:border-zinc-900"
            />
            <div className="sm:col-span-2 flex justify-end">
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-zinc-900 text-white text-xs font-semibold cursor-pointer"
              >
                {t.saveAddressBtn}
              </button>
            </div>
          </form>
        )}

        {addresses.length === 0 ? (
          <p className="text-xs text-zinc-400 py-6 text-center">
            {t.emptyAddresses}
          </p>
        ) : (
          <div className="divide-y divide-zinc-100">
            {addresses.map((addr) => (
              <div
                key={addr.id}
                className="py-3 flex items-center justify-between gap-3 text-xs sm:text-sm"
              >
                <div>
                  <div className="font-semibold text-zinc-950">
                    {addr.recipientName}
                    <span className="ml-2 font-mono-num font-normal text-zinc-500">
                      {addr.phone}
                    </span>
                    {addr.isDefault && (
                      <span className="ml-2 px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-600 text-[10px] font-medium">
                        {t.defaultTag}
                      </span>
                    )}
                  </div>
                  <div className="text-zinc-500 text-xs mt-0.5">
                    {addr.region} {addr.detailAddress}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteAddress(addr.id)}
                  className="p-2 text-zinc-400 hover:text-rose-600 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
        </section>
      )}
    </div>
  );
}
