"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ImagePlus, X, Upload } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useI18n } from "@/components/providers/I18nProvider";
import { AdminTradeBlockedCard } from "@/components/ui/AdminTradeBlockedCard";

interface Category {
  id: string;
  slug: string;
  name: string;
}

export default function SellProductPage() {
  const router = useRouter();
  const { user, loading: authLoading, toast } = useAuth();
  const { dict, tCategory } = useI18n();

  const [categories, setCategories] = useState<Category[]>([]);
  const [title, setTitle] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [productType, setProductType] = useState<"PHYSICAL" | "VIRTUAL">("PHYSICAL");
  const [virtualDeliveryMode, setVirtualDeliveryMode] = useState<
    "AUTO_STOCK" | "MANUAL"
  >("AUTO_STOCK");
  const [condition, setCondition] = useState<"NEW" | "LIKE_NEW" | "GOOD">("LIKE_NEW");
  const [priceUsdt, setPriceUsdt] = useState("");
  const [stock, setStock] = useState("1");
  const [description, setDescription] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [virtualKeysText, setVirtualKeysText] = useState("");
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const presetCovers = [
    { label: dict.sell.presetKeyboard, url: "/demo/keyboard.svg" },
    { label: dict.sell.presetAiPass, url: "/demo/ai-pass.svg" },
    { label: dict.sell.presetUiKit, url: "/demo/ui-kit.svg" },
    { label: dict.sell.presetLedger, url: "/demo/ledger.svg" },
  ];

  useEffect(() => {
    fetch("/api/categories")
      .then((r) => r.json())
      .then((d) => {
        const list: Category[] = d.categories ?? [];
        setCategories(list);
        if (list.length > 0) setCategoryId(list[0].id);
      })
      .catch(() => {});
  }, []);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploading(true);
    try {
      const nextUrls: string[] = [];
      for (const file of Array.from(files).slice(0, 8 - images.length)) {
        const form = new FormData();
        form.append("file", file);
        const res = await fetch("/api/upload", { method: "POST", body: form });
        const json = await res.json();
        if (!res.ok) {
          toast(json.error || dict.sell.uploadFailed, "error");
          continue;
        }
        nextUrls.push(json.url);
      }
      if (nextUrls.length > 0) {
        setImages((prev) => [...prev, ...nextUrls]);
        toast(
          `${dict.sell.uploadSuccessPrefix} ${nextUrls.length} ${dict.sell.uploadSuccessSuffix}`,
          "success"
        );
      }
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const parsedPrice = Number(priceUsdt);
  const feePreview =
    Number.isFinite(parsedPrice) && parsedPrice > 0
      ? (parsedPrice * 0.02).toFixed(2)
      : "0.00";
  const netPreview =
    Number.isFinite(parsedPrice) && parsedPrice > 0
      ? (parsedPrice * 0.98).toFixed(2)
      : "0.00";

  const virtualKeyLines = virtualKeysText
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      router.push("/auth/login?next=/sell");
      return;
    }
    if (images.length === 0) {
      toast(dict.sell.errNoImage, "error");
      return;
    }
    if (
      productType === "VIRTUAL" &&
      virtualDeliveryMode === "AUTO_STOCK" &&
      virtualKeyLines.length === 0
    ) {
      toast(dict.sell.errNoKeys, "error");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          categoryId,
          productType,
          virtualDeliveryMode:
            productType === "VIRTUAL" ? virtualDeliveryMode : null,
          priceUsdt,
          stock:
            productType === "VIRTUAL" && virtualDeliveryMode === "AUTO_STOCK"
              ? virtualKeyLines.length
              : Number(stock) || 1,
          condition: productType === "VIRTUAL" ? "DIGITAL" : condition,
          images,
          virtualStockItems:
            productType === "VIRTUAL" && virtualDeliveryMode === "AUTO_STOCK"
              ? virtualKeyLines
              : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error || dict.sell.publishFailed, "error");
        return;
      }
      toast(dict.sell.publishSuccess, "success");
      router.push(`/products/${json.product.id}`);
    } finally {
      setSubmitting(false);
    }
  };

  if (!authLoading && !user) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center">
        <div className="bg-white rounded-xl border border-zinc-200 p-8">
          <h1 className="text-base font-bold text-zinc-950">
            {dict.sell.needLoginTitle}
          </h1>
          <p className="text-xs text-zinc-500 mt-1.5">{dict.sell.needLoginDesc}</p>
          <Link
            href="/auth/login?next=/sell"
            className="inline-block mt-5 px-5 py-2.5 rounded-lg bg-zinc-900 text-white text-xs font-semibold hover:bg-zinc-800"
          >
            {dict.sell.needLoginBtn}
          </Link>
        </div>
      </div>
    );
  }

  if (!authLoading && user?.role === "ADMIN") {
    return <AdminTradeBlockedCard />;
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-5 sm:pt-8 pb-12">
      <div className="pb-4 border-b border-zinc-200 mb-6">
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-950">
          {dict.sell.pageTitle}
        </h1>
        <p className="text-xs sm:text-sm text-zinc-500 mt-1">{dict.sell.pageSub}</p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-xl border border-zinc-200 p-5 sm:p-7 space-y-6"
      >
        <div>
          <label className="block text-xs font-semibold text-zinc-700 mb-2">
            {dict.sell.typeLabel}
          </label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setProductType("PHYSICAL")}
              className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                productType === "PHYSICAL"
                  ? "border-zinc-950 bg-zinc-50 ring-1 ring-zinc-950"
                  : "border-zinc-200 hover:border-zinc-400"
              }`}
            >
              <div className="font-semibold text-sm text-zinc-950">
                {dict.sell.physicalTitle}
              </div>
              <p className="text-[11px] text-zinc-500 mt-1">
                {dict.sell.physicalDesc}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setProductType("VIRTUAL")}
              className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                productType === "VIRTUAL"
                  ? "border-zinc-950 bg-zinc-50 ring-1 ring-zinc-950"
                  : "border-zinc-200 hover:border-zinc-400"
              }`}
            >
              <div className="font-semibold text-sm text-zinc-950">
                {dict.sell.virtualTitle}
              </div>
              <p className="text-[11px] text-zinc-500 mt-1">
                {dict.sell.virtualDesc}
              </p>
            </button>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-zinc-700 mb-2">
            {dict.sell.imagesLabel}
          </label>
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
            {images.map((url, idx) => (
              <div
                key={idx}
                className="relative aspect-square rounded-lg overflow-hidden border border-zinc-200 bg-zinc-100"
              >
                <img src={url} alt="" className="w-full h-full object-cover" />
                {idx === 0 && (
                  <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-zinc-900/85 text-white text-[10px] font-medium">
                    {dict.sell.coverTag}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() =>
                    setImages((prev) => prev.filter((_, i) => i !== idx))
                  }
                  className="absolute top-1 right-1 w-6 h-6 rounded-full bg-zinc-900/80 text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}

            {images.length < 8 && (
              <label className="aspect-square rounded-lg border border-dashed border-zinc-300 hover:border-zinc-900 hover:bg-zinc-50 flex flex-col items-center justify-center gap-1.5 text-zinc-500 cursor-pointer transition-colors">
                {uploading ? (
                  <Upload className="w-5 h-5 animate-bounce text-zinc-900" />
                ) : (
                  <ImagePlus className="w-5 h-5 text-zinc-400" />
                )}
                <span className="text-[11px] font-medium">
                  {uploading ? dict.sell.uploading : dict.sell.uploadBtn}
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  multiple
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            )}
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-500">
            <span>{dict.sell.presetLabel}</span>
            {presetCovers.map((preset) => (
              <button
                key={preset.url}
                type="button"
                onClick={() => {
                  if (!images.includes(preset.url)) {
                    setImages((prev) => [...prev, preset.url]);
                  }
                }}
                className="px-2 py-0.5 rounded border border-zinc-200 hover:border-zinc-900 text-zinc-700 font-medium cursor-pointer"
              >
                + {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
              {dict.sell.titleLabel}
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={100}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                productType === "PHYSICAL"
                  ? dict.sell.titlePlaceholderPhysical
                  : dict.sell.titlePlaceholderVirtual
              }
              className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-300 text-sm outline-none focus:border-zinc-900"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
              {dict.sell.categoryLabel}
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-300 text-sm bg-white outline-none focus:border-zinc-900"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {tCategory(c.slug, c.name)}
                </option>
              ))}
            </select>
          </div>

          {productType === "PHYSICAL" ? (
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                {dict.sell.conditionLabel}
              </label>
              <select
                value={condition}
                onChange={(e) =>
                  setCondition(e.target.value as "NEW" | "LIKE_NEW" | "GOOD")
                }
                className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-300 text-sm bg-white outline-none focus:border-zinc-900"
              >
                <option value="NEW">{dict.sell.condNew}</option>
                <option value="LIKE_NEW">{dict.sell.condLikeNew}</option>
                <option value="GOOD">{dict.sell.condGood}</option>
              </select>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                {dict.sell.deliveryModeLabel}
              </label>
              <select
                value={virtualDeliveryMode}
                onChange={(e) =>
                  setVirtualDeliveryMode(e.target.value as "AUTO_STOCK" | "MANUAL")
                }
                className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-300 text-sm bg-white outline-none focus:border-zinc-900"
              >
                <option value="AUTO_STOCK">{dict.sell.deliveryAuto}</option>
                <option value="MANUAL">{dict.sell.deliveryManual}</option>
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
              {dict.sell.priceLabel}
            </label>
            <div className="relative">
              <input
                type="number"
                step="0.01"
                min="0.1"
                required
                value={priceUsdt}
                onChange={(e) => setPriceUsdt(e.target.value)}
                placeholder="29.90"
                className="w-full pl-3.5 pr-16 py-2.5 rounded-lg border border-zinc-300 font-mono-num text-sm font-semibold outline-none focus:border-zinc-900"
              />
              <span className="absolute right-3.5 top-1/2 -translate-y-1/2 font-mono-num text-xs font-semibold text-zinc-500">
                USDT
              </span>
            </div>
          </div>

          {!(productType === "VIRTUAL" && virtualDeliveryMode === "AUTO_STOCK") && (
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                {dict.sell.stockLabel}
              </label>
              <input
                type="number"
                min="1"
                max="9999"
                required
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-300 font-mono-num text-sm outline-none focus:border-zinc-900"
              />
            </div>
          )}
        </div>

        {productType === "VIRTUAL" && virtualDeliveryMode === "AUTO_STOCK" && (
          <div className="rounded-xl bg-zinc-50 border border-zinc-200 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-zinc-900">
                {dict.sell.keysPoolLabel}
              </label>
              <span className="font-mono-num text-xs font-semibold text-orange-700">
                {dict.sell.keysCountPrefix} {virtualKeyLines.length}
              </span>
            </div>
            <textarea
              rows={4}
              value={virtualKeysText}
              onChange={(e) => setVirtualKeysText(e.target.value)}
              placeholder={dict.sell.keysPlaceholder}
              className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white font-mono-num text-xs outline-none focus:border-zinc-900"
            />
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
            {dict.sell.descLabel}
          </label>
          <textarea
            rows={5}
            required
            minLength={5}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={dict.sell.descPlaceholder}
            className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-300 text-sm outline-none focus:border-zinc-900 leading-relaxed"
          />
        </div>

        <div className="pt-4 border-t border-zinc-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="text-xs text-zinc-500">
            {dict.sell.feePrefix} <span className="font-mono-num">2%</span> ·{" "}
            {dict.sell.netPrefix}{" "}
            <strong className="font-mono-num text-zinc-950">{netPreview} USDT</strong>
            <span className="font-mono-num text-zinc-400 ml-1">
              ({dict.sell.feeShort} {feePreview})
            </span>
          </div>
          <button
            type="submit"
            disabled={submitting || uploading}
            className="px-6 py-2.5 rounded-lg bg-orange-600 hover:bg-orange-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            {submitting ? dict.sell.submittingBtn : dict.sell.submitBtn}
          </button>
        </div>
      </form>
    </div>
  );
}
