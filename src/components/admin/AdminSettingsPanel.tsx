"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useI18n } from "@/components/providers/I18nProvider";

export function AdminSettingsPanel({ onMutate }: { onMutate?: () => void }) {
  const { toast } = useAuth();
  const { dict } = useI18n();
  const t = dict.admin;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [feePercent, setFeePercent] = useState("2.00");
  const [expiryMinutes, setExpiryMinutes] = useState("30");
  const [trc20Address, setTrc20Address] = useState("");
  const [bscAddress, setBscAddress] = useState("");
  const [polygonAddress, setPolygonAddress] = useState("");
  const [ethAddress, setEthAddress] = useState("");
  const [allowMockPayment, setAllowMockPayment] = useState(true);

  useEffect(() => {
    fetch("/api/admin/settings", { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        if (json.config) {
          setFeePercent((json.config.platformFeeBps / 100).toFixed(2));
          setExpiryMinutes(String(json.config.paymentExpiryMinutes));
          setTrc20Address(json.config.trc20Address);
          setBscAddress(json.config.bscAddress);
          setPolygonAddress(json.config.polygonAddress);
          setEthAddress(json.config.ethAddress);
          setAllowMockPayment(Boolean(json.config.allowMockPayment));
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const bps = Math.round(Number(feePercent) * 100);
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          platformFeeBps: bps,
          paymentExpiryMinutes: Number(expiryMinutes) || 30,
          trc20Address,
          bscAddress,
          polygonAddress,
          ethAddress,
          allowMockPayment,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error || t.actionFailed, "error");
        return;
      }
      toast(t.settingsSaved, "success");
      onMutate?.();
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-zinc-200 py-12 text-center text-xs text-zinc-400">
        {dict.common.loading}
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSave}
      className="bg-white rounded-xl border border-zinc-200 p-5 sm:p-6 space-y-6"
    >
      <div className="pb-4 border-b border-zinc-200">
        <h2 className="text-sm font-bold text-zinc-950">{t.settingsTitle}</h2>
        <p className="text-xs text-zinc-500 mt-1">{t.settingsDesc}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-zinc-700 mb-1.5">
            {t.settingsFeeLabel}
          </label>
          <input
            type="number"
            step="0.05"
            min="0"
            max="20"
            required
            value={feePercent}
            onChange={(e) => setFeePercent(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-300 font-mono-num text-sm font-semibold outline-none focus:border-zinc-900"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-700 mb-1.5">
            {t.settingsExpiryLabel}
          </label>
          <input
            type="number"
            min="5"
            max="180"
            required
            value={expiryMinutes}
            onChange={(e) => setExpiryMinutes(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-300 font-mono-num text-sm font-semibold outline-none focus:border-zinc-900"
          />
        </div>
      </div>

      <div className="space-y-3 pt-2 border-t border-zinc-100">
        <h3 className="text-xs font-bold text-zinc-950">
          {t.settingsAddressesTitle}
        </h3>

        <div className="grid grid-cols-1 gap-3">
          <div>
            <label className="block text-[11px] font-mono-num font-semibold text-zinc-600 mb-1">
              TRON (TRC-20)
            </label>
            <input
              type="text"
              required
              value={trc20Address}
              onChange={(e) => setTrc20Address(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg border border-zinc-300 font-mono-num text-xs outline-none focus:border-zinc-900"
            />
          </div>

          <div>
            <label className="block text-[11px] font-mono-num font-semibold text-zinc-600 mb-1">
              BNB Smart Chain (BSC · BEP-20)
            </label>
            <input
              type="text"
              required
              value={bscAddress}
              onChange={(e) => setBscAddress(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg border border-zinc-300 font-mono-num text-xs outline-none focus:border-zinc-900"
            />
          </div>

          <div>
            <label className="block text-[11px] font-mono-num font-semibold text-zinc-600 mb-1">
              Polygon PoS
            </label>
            <input
              type="text"
              required
              value={polygonAddress}
              onChange={(e) => setPolygonAddress(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg border border-zinc-300 font-mono-num text-xs outline-none focus:border-zinc-900"
            />
          </div>

          <div>
            <label className="block text-[11px] font-mono-num font-semibold text-zinc-600 mb-1">
              Ethereum (ERC-20)
            </label>
            <input
              type="text"
              required
              value={ethAddress}
              onChange={(e) => setEthAddress(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg border border-zinc-300 font-mono-num text-xs outline-none focus:border-zinc-900"
            />
          </div>
        </div>
      </div>

      {/* Mock Payment Toggle */}
      <label className="flex items-start gap-3 p-4 rounded-xl bg-zinc-50 border border-zinc-200 cursor-pointer">
        <input
          type="checkbox"
          checked={allowMockPayment}
          onChange={(e) => setAllowMockPayment(e.target.checked)}
          className="mt-0.5 w-4 h-4 accent-orange-600"
        />
        <div className="text-xs">
          <div className="font-semibold text-zinc-950">{t.settingsMockLabel}</div>
          <p className="text-zinc-500 mt-0.5">{t.settingsMockHint}</p>
        </div>
      </label>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="px-6 py-2.5 rounded-lg bg-orange-600 hover:bg-orange-700 disabled:opacity-60 text-white text-xs sm:text-sm font-semibold cursor-pointer"
        >
          {saving ? dict.common.saving : t.settingsSaveBtn}
        </button>
      </div>
    </form>
  );
}
