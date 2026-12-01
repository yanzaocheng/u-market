"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Search } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useI18n } from "@/components/providers/I18nProvider";

interface AdminUserRow {
  id: string;
  email: string;
  username: string;
  role: string;
  isBanned: boolean;
  walletAddress: string | null;
  balanceUsdt: string;
  frozenUsdt: string;
  productCount: number;
  buyerOrderCount: number;
  sellerOrderCount: number;
  createdAt: string;
}

export function AdminUsersPanel({ onMutate }: { onMutate?: () => void }) {
  const { user: currentAdmin, toast } = useAuth();
  const { dict, formatDateTime } = useI18n();
  const t = dict.admin;

  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [busyId, setBusyId] = useState<string | null>(null);

  const [adjustOpenId, setAdjustOpenId] = useState<string | null>(null);
  const [adjustDir, setAdjustDir] = useState<"CREDIT" | "DEBIT">("CREDIT");
  const [adjustAmount, setAdjustAmount] = useState("");
  const [adjustNote, setAdjustNote] = useState("");

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (roleFilter !== "ALL") params.set("role", roleFilter);
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      const res = await fetch(`/api/admin/users?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const json = await res.json();
        setUsers(json.users ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [q, roleFilter, statusFilter]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const patchUser = async (
    id: string,
    payload: Record<string, unknown>,
    successMsg: string
  ) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/users/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error || t.actionFailed, "error");
        return false;
      }
      toast(successMsg, "success");
      await loadUsers();
      onMutate?.();
      return true;
    } finally {
      setBusyId(null);
    }
  };

  const handleAdjustSubmit = async (e: React.FormEvent, userId: string) => {
    e.preventDefault();
    const ok = await patchUser(
      userId,
      {
        balanceAdjust: {
          direction: adjustDir,
          amountUsdt: adjustAmount,
          note: adjustNote,
        },
      },
      t.usersAdjustSuccess
    );
    if (ok) {
      setAdjustOpenId(null);
      setAdjustAmount("");
      setAdjustNote("");
    }
  };

  return (
    <div className="bg-white rounded-xl border border-zinc-200 overflow-hidden">
      {/* Filter Toolbar */}
      <div className="p-4 border-b border-zinc-200 flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t.usersSearchPlaceholder}
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-zinc-200 bg-zinc-50 focus:bg-white focus:border-zinc-900 text-xs outline-none"
          />
        </div>
        <div className="flex gap-2">
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-zinc-200 bg-white text-xs font-medium text-zinc-700 outline-none cursor-pointer"
          >
            <option value="ALL">{t.usersFilterAllRoles}</option>
            <option value="USER">{t.usersFilterUser}</option>
            <option value="ADMIN">{t.usersFilterAdmin}</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-zinc-200 bg-white text-xs font-medium text-zinc-700 outline-none cursor-pointer"
          >
            <option value="ALL">{t.usersFilterAllStatus}</option>
            <option value="ACTIVE">{t.usersFilterActive}</option>
            <option value="BANNED">{t.usersFilterBanned}</option>
          </select>
        </div>
      </div>

      {/* User Rows */}
      <div className="divide-y divide-zinc-100">
        {loading ? (
          <div className="py-12 text-center text-xs text-zinc-400">
            {dict.common.loading}
          </div>
        ) : users.length === 0 ? (
          <div className="py-12 text-center text-xs text-zinc-400">
            {t.usersEmpty}
          </div>
        ) : (
          users.map((u) => {
            const isSelf = u.id === currentAdmin?.id;
            return (
              <div key={u.id} className="p-4 space-y-3 text-xs">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-sm text-zinc-950">
                        {u.username}
                      </span>
                      <span className="font-mono-num text-zinc-400">{u.email}</span>
                      {u.role === "ADMIN" && (
                        <span className="px-2 py-0.5 rounded bg-orange-50 border border-orange-200 text-orange-800 text-[10px] font-semibold">
                          ADMIN
                        </span>
                      )}
                      {u.isBanned && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-rose-200 bg-rose-50 text-rose-700 text-[10px] font-semibold">
                          <span className="w-1.5 h-1.5 rounded-full bg-rose-600" />
                          {t.usersFilterBanned}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono-num text-zinc-500">
                      <span>
                        {t.usersBalanceLabel}:{" "}
                        <strong className="text-orange-600">{u.balanceUsdt} U</strong>
                      </span>
                      <span>
                        {t.usersFrozenLabel}: {u.frozenUsdt} U
                      </span>
                      <span>
                        {t.usersProductsLabel}: {u.productCount}
                      </span>
                      <span>
                        {t.usersOrdersLabel}: {u.buyerOrderCount + u.sellerOrderCount}
                      </span>
                      <span className="text-zinc-400">
                        {formatDateTime(u.createdAt)}
                      </span>
                    </div>
                  </div>

                  {/* Quick Actions */}
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setAdjustOpenId(adjustOpenId === u.id ? null : u.id)
                      }
                      className="px-3 py-1.5 rounded-lg border border-orange-200 bg-orange-50/60 hover:bg-orange-50 text-orange-800 font-semibold cursor-pointer"
                    >
                      {t.usersAdjustBtn}
                    </button>

                    {!isSelf && (
                      <>
                        <button
                          type="button"
                          disabled={busyId === u.id}
                          onClick={() =>
                            patchUser(
                              u.id,
                              { role: u.role === "ADMIN" ? "USER" : "ADMIN" },
                              t.usersUpdated
                            )
                          }
                          className="px-3 py-1.5 rounded-lg border border-zinc-200 hover:border-zinc-900 text-zinc-700 font-medium cursor-pointer"
                        >
                          {u.role === "ADMIN"
                            ? t.usersRevokeAdminBtn
                            : t.usersSetAdminBtn}
                        </button>

                        <button
                          type="button"
                          disabled={busyId === u.id}
                          onClick={() =>
                            patchUser(u.id, { isBanned: !u.isBanned }, t.usersUpdated)
                          }
                          className={`px-3 py-1.5 rounded-lg border font-medium cursor-pointer ${
                            u.isBanned
                              ? "border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                              : "border-zinc-200 text-rose-600 hover:border-rose-500"
                          }`}
                        >
                          {u.isBanned ? t.usersUnbanBtn : t.usersBanBtn}
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Inline Balance Adjustment Drawer */}
                {adjustOpenId === u.id && (
                  <form
                    onSubmit={(e) => handleAdjustSubmit(e, u.id)}
                    className="p-3.5 rounded-lg bg-zinc-50 border border-zinc-200 flex flex-col sm:flex-row gap-2"
                  >
                    <select
                      value={adjustDir}
                      onChange={(e) =>
                        setAdjustDir(e.target.value as "CREDIT" | "DEBIT")
                      }
                      className="px-3 py-2 rounded-lg border border-zinc-300 bg-white text-xs font-semibold outline-none"
                    >
                      <option value="CREDIT">{t.usersAdjustCredit}</option>
                      <option value="DEBIT">{t.usersAdjustDebit}</option>
                    </select>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={adjustAmount}
                      onChange={(e) => setAdjustAmount(e.target.value)}
                      placeholder={t.usersAdjustAmountPlaceholder}
                      className="sm:w-36 px-3 py-2 rounded-lg border border-zinc-300 bg-white font-mono-num text-xs outline-none focus:border-zinc-900"
                    />
                    <input
                      type="text"
                      required
                      minLength={2}
                      value={adjustNote}
                      onChange={(e) => setAdjustNote(e.target.value)}
                      placeholder={t.usersAdjustNotePlaceholder}
                      className="flex-1 px-3 py-2 rounded-lg border border-zinc-300 bg-white text-xs outline-none focus:border-zinc-900"
                    />
                    <button
                      type="submit"
                      disabled={busyId === u.id}
                      className="px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 text-white font-semibold cursor-pointer"
                    >
                      {t.usersAdjustConfirm}
                    </button>
                  </form>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
