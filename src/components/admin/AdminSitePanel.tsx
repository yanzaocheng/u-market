"use client";

import React, { useEffect, useRef, useState } from "react";
import { RotateCcw, Save, Upload } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useI18n } from "@/components/providers/I18nProvider";
import { useSiteConfig } from "@/components/providers/SiteConfigProvider";
import { DEFAULT_SITE_CONFIG } from "@/lib/platform-config";

interface SiteFormState {
  siteNameZh: string;
  siteNameEn: string;
  siteSubZh: string;
  siteSubEn: string;
  siteTaglineZh: string;
  siteTaglineEn: string;
  siteLogoUrl: string;
  siteFooterText: string;
  siteNoticeZh: string;
  siteNoticeEn: string;
}

export function AdminSitePanel() {
  const { toast } = useAuth();
  const { dict, locale } = useI18n();
  const { setSite } = useSiteConfig();
  const t = dict.admin;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [form, setForm] = useState<SiteFormState>({ ...DEFAULT_SITE_CONFIG });

  useEffect(() => {
    fetch("/api/admin/settings", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.config) {
          setForm({
            siteNameZh: d.config.siteNameZh ?? DEFAULT_SITE_CONFIG.siteNameZh,
            siteNameEn: d.config.siteNameEn ?? DEFAULT_SITE_CONFIG.siteNameEn,
            siteSubZh: d.config.siteSubZh ?? DEFAULT_SITE_CONFIG.siteSubZh,
            siteSubEn: d.config.siteSubEn ?? DEFAULT_SITE_CONFIG.siteSubEn,
            siteTaglineZh: d.config.siteTaglineZh ?? DEFAULT_SITE_CONFIG.siteTaglineZh,
            siteTaglineEn: d.config.siteTaglineEn ?? DEFAULT_SITE_CONFIG.siteTaglineEn,
            siteLogoUrl: d.config.siteLogoUrl ?? DEFAULT_SITE_CONFIG.siteLogoUrl,
            siteFooterText: d.config.siteFooterText ?? DEFAULT_SITE_CONFIG.siteFooterText,
            siteNoticeZh: d.config.siteNoticeZh ?? "",
            siteNoticeEn: d.config.siteNoticeEn ?? "",
          });
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const handleUploadLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok || !json.url) {
        toast(json.error || dict.sell.uploadFailed, "error");
        return;
      }
      setForm((s) => ({ ...s, siteLogoUrl: json.url }));
      toast(t.siteLogoUploaded, "success");
    } finally {
      setUploading(false);
    }
  };

  const handleResetLogo = () => {
    setForm((s) => ({ ...s, siteLogoUrl: DEFAULT_SITE_CONFIG.siteLogoUrl }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error || t.actionFailed, "error");
        return;
      }
      setSite({
        siteNameZh: json.config.siteNameZh,
        siteNameEn: json.config.siteNameEn,
        siteSubZh: json.config.siteSubZh,
        siteSubEn: json.config.siteSubEn,
        siteTaglineZh: json.config.siteTaglineZh,
        siteTaglineEn: json.config.siteTaglineEn,
        siteLogoUrl: json.config.siteLogoUrl,
        siteFooterText: json.config.siteFooterText,
        siteNoticeZh: json.config.siteNoticeZh,
        siteNoticeEn: json.config.siteNoticeEn,
      });
      toast(t.siteSaved, "success");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-zinc-200 p-8 text-center text-xs text-zinc-400">
        {dict.common.loading}
      </div>
    );
  }

  const previewName = locale === "en" ? form.siteNameEn : form.siteNameZh;
  const previewSub = locale === "en" ? form.siteSubEn : form.siteSubZh;
  const previewTagline = locale === "en" ? form.siteTaglineEn : form.siteTaglineZh;
  const previewNotice = locale === "en" ? form.siteNoticeEn : form.siteNoticeZh;
  const previewLogo = form.siteLogoUrl || DEFAULT_SITE_CONFIG.siteLogoUrl;

  return (
    <form
      onSubmit={handleSave}
      className="bg-white rounded-xl border border-zinc-200 p-5 sm:p-6 space-y-6"
    >
      <div className="pb-4 border-b border-zinc-200">
        <h2 className="text-base font-bold text-zinc-950">{t.siteTitle}</h2>
        <p className="text-xs text-zinc-500 mt-1">{t.siteDesc}</p>
      </div>

      {/* Live Header Preview */}
      <div className="rounded-xl border border-zinc-200 bg-[#faf9f7] overflow-hidden">
        <div className="px-4 py-2 border-b border-zinc-200 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
          {t.sitePreviewLabel}
        </div>
        {previewNotice && (
          <div className="bg-orange-600 text-white text-[11px] py-1 px-3 text-center font-medium">
            {previewNotice}
          </div>
        )}
        <div className="bg-white px-4 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={previewLogo}
              alt={previewName}
              className="w-8 h-8 rounded-lg object-cover border border-orange-600/15 bg-orange-600 shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-baseline gap-2">
                <span className="font-bold text-sm text-zinc-950 truncate">
                  {previewName || "游鱼市场"}
                </span>
                {previewSub && (
                  <span className="text-xs text-zinc-400 font-medium border-l border-zinc-200 pl-2 shrink-0">
                    {previewSub}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-zinc-500 truncate mt-0.5">
                {previewTagline}
              </p>
            </div>
          </div>
          <span className="font-mono-num text-[11px] text-zinc-400 shrink-0 hidden sm:inline">
            {form.siteFooterText}
          </span>
        </div>
      </div>

      {/* Logo Upload & URL */}
      <div className="space-y-3 pb-5 border-b border-zinc-200">
        <label className="block text-xs font-semibold text-zinc-800">
          {t.siteLogoLabel}
        </label>
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <img
            src={previewLogo}
            alt="Logo preview"
            className="w-16 h-16 rounded-xl object-cover border border-zinc-200 bg-orange-600 shrink-0"
          />
          <div className="flex-1 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handleUploadLogo}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                {uploading ? t.siteLogoUploading : t.siteLogoUploadBtn}
              </button>
              <button
                type="button"
                onClick={handleResetLogo}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-200 hover:border-orange-500 text-zinc-700 hover:text-orange-700 text-xs font-medium transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {t.siteLogoResetBtn}
              </button>
            </div>
            <p className="text-[11px] text-zinc-500">{t.siteLogoHint}</p>
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-zinc-500 mb-1">
            {t.siteLogoUrlLabel}
          </label>
          <input
            type="text"
            value={form.siteLogoUrl}
            onChange={(e) => setForm((s) => ({ ...s, siteLogoUrl: e.target.value }))}
            placeholder="/logo-freefish.png"
            className="w-full px-3 py-2 rounded-lg border border-zinc-300 font-mono-num text-xs outline-none focus:border-zinc-900"
          />
        </div>
      </div>

      {/* Bilingual Site Names & Subtitles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-zinc-700 mb-1">
            {t.siteNameZhLabel}
          </label>
          <input
            type="text"
            required
            maxLength={40}
            value={form.siteNameZh}
            onChange={(e) => setForm((s) => ({ ...s, siteNameZh: e.target.value }))}
            className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm outline-none focus:border-zinc-900"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-zinc-700 mb-1">
            {t.siteSubZhLabel}
          </label>
          <input
            type="text"
            maxLength={40}
            value={form.siteSubZh}
            onChange={(e) => setForm((s) => ({ ...s, siteSubZh: e.target.value }))}
            className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm outline-none focus:border-zinc-900"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-zinc-700 mb-1">
            {t.siteNameEnLabel}
          </label>
          <input
            type="text"
            required
            maxLength={40}
            value={form.siteNameEn}
            onChange={(e) => setForm((s) => ({ ...s, siteNameEn: e.target.value }))}
            className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm outline-none focus:border-zinc-900"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-zinc-700 mb-1">
            {t.siteSubEnLabel}
          </label>
          <input
            type="text"
            maxLength={40}
            value={form.siteSubEn}
            onChange={(e) => setForm((s) => ({ ...s, siteSubEn: e.target.value }))}
            className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm outline-none focus:border-zinc-900"
          />
        </div>
      </div>

      {/* Taglines & Footer */}
      <div className="space-y-3">
        <div>
          <label className="block text-xs font-medium text-zinc-700 mb-1">
            {t.siteTaglineZhLabel}
          </label>
          <input
            type="text"
            maxLength={120}
            value={form.siteTaglineZh}
            onChange={(e) => setForm((s) => ({ ...s, siteTaglineZh: e.target.value }))}
            className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-xs sm:text-sm outline-none focus:border-zinc-900"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-zinc-700 mb-1">
            {t.siteTaglineEnLabel}
          </label>
          <input
            type="text"
            maxLength={160}
            value={form.siteTaglineEn}
            onChange={(e) => setForm((s) => ({ ...s, siteTaglineEn: e.target.value }))}
            className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-xs sm:text-sm outline-none focus:border-zinc-900"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-zinc-700 mb-1">
            {t.siteFooterLabel}
          </label>
          <input
            type="text"
            maxLength={120}
            value={form.siteFooterText}
            onChange={(e) => setForm((s) => ({ ...s, siteFooterText: e.target.value }))}
            placeholder="freefish.shop"
            className="w-full px-3 py-2 rounded-lg border border-zinc-300 font-mono-num text-xs sm:text-sm outline-none focus:border-zinc-900"
          />
        </div>
      </div>

      {/* Optional Announcement Banners */}
      <div className="pt-4 border-t border-zinc-200 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-zinc-700 mb-1">
            {t.siteNoticeZhLabel}
          </label>
          <input
            type="text"
            maxLength={240}
            value={form.siteNoticeZh}
            onChange={(e) => setForm((s) => ({ ...s, siteNoticeZh: e.target.value }))}
            className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-xs outline-none focus:border-zinc-900"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-zinc-700 mb-1">
            {t.siteNoticeEnLabel}
          </label>
          <input
            type="text"
            maxLength={240}
            value={form.siteNoticeEn}
            onChange={(e) => setForm((s) => ({ ...s, siteNoticeEn: e.target.value }))}
            className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-xs outline-none focus:border-zinc-900"
          />
        </div>
      </div>

      <div className="pt-2 flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-orange-600 hover:bg-orange-700 disabled:opacity-60 text-white text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
        >
          <Save className="w-4 h-4" />
          {saving ? dict.common.saving : t.siteSaveBtn}
        </button>
      </div>
    </form>
  );
}
