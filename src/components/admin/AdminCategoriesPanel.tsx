"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Trash2 } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useI18n } from "@/components/providers/I18nProvider";

interface CategoryRow {
  id: string;
  slug: string;
  name: string;
  sortOrder: number;
  productCount: number;
}

export function AdminCategoriesPanel({ onMutate }: { onMutate?: () => void }) {
  const { toast } = useAuth();
  const { dict } = useI18n();
  const t = dict.admin;

  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [sortOrder, setSortOrder] = useState("10");
  const [busy, setBusy] = useState(false);

  const loadCategories = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/categories", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setCategories(json.categories ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          slug,
          sortOrder: Number(sortOrder) || 10,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error || t.actionFailed, "error");
        return;
      }
      setName("");
      setSlug("");
      toast(t.categoriesAdded, "success");
      await loadCategories();
      onMutate?.();
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateSort = async (cat: CategoryRow, nextSort: number) => {
    const res = await fetch(`/api/admin/categories/${cat.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sortOrder: nextSort }),
    });
    if (res.ok) {
      toast(t.categoriesUpdated, "success");
      loadCategories();
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/admin/categories/${id}`, { method: "DELETE" });
    const json = await res.json();
    if (!res.ok) {
      toast(json.error || t.actionFailed, "error");
      return;
    }
    toast(t.categoriesDeleted, "info");
    await loadCategories();
    onMutate?.();
  };

  return (
    <div className="space-y-4">
      <form
        onSubmit={handleAdd}
        className="bg-white rounded-xl border border-zinc-200 p-4 space-y-3"
      >
        <h3 className="text-xs font-bold text-zinc-950">{t.categoriesAddTitle}</h3>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t.categoriesNamePlaceholder}
            className="flex-1 px-3 py-2 rounded-lg border border-zinc-300 text-xs outline-none focus:border-zinc-900"
          />
          <input
            type="text"
            required
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder={t.categoriesSlugPlaceholder}
            className="sm:w-48 px-3 py-2 rounded-lg border border-zinc-300 font-mono-num text-xs outline-none focus:border-zinc-900"
          />
          <input
            type="number"
            min="0"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
            placeholder={t.categoriesSortPlaceholder}
            className="sm:w-24 px-3 py-2 rounded-lg border border-zinc-300 font-mono-num text-xs outline-none focus:border-zinc-900"
          />
          <button
            type="submit"
            disabled={busy}
            className="px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold cursor-pointer shrink-0"
          >
            {t.categoriesAddBtn}
          </button>
        </div>
      </form>

      <div className="bg-white rounded-xl border border-zinc-200 divide-y divide-zinc-100">
        {loading ? (
          <div className="py-10 text-center text-xs text-zinc-400">
            {dict.common.loading}
          </div>
        ) : (
          categories.map((cat) => (
            <div
              key={cat.id}
              className="px-4 py-3.5 flex items-center justify-between gap-3 text-xs"
            >
              <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                <span className="font-mono-num w-8 text-zinc-400">
                  #{cat.sortOrder}
                </span>
                <span className="font-semibold text-zinc-950">{cat.name}</span>
                <span className="font-mono-num text-zinc-400">{cat.slug}</span>
                <span className="px-2 py-0.5 rounded bg-zinc-100 font-mono-num text-[11px] text-zinc-600">
                  {cat.productCount} {t.categoriesCountSuffix}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    handleUpdateSort(cat, Math.max(0, cat.sortOrder - 1))
                  }
                  className="px-2 py-1 rounded border border-zinc-200 hover:border-zinc-900 text-zinc-600 cursor-pointer"
                >
                  ↑
                </button>
                <button
                  type="button"
                  onClick={() => handleUpdateSort(cat, cat.sortOrder + 1)}
                  className="px-2 py-1 rounded border border-zinc-200 hover:border-zinc-900 text-zinc-600 cursor-pointer"
                >
                  ↓
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(cat.id)}
                  className="p-1.5 text-zinc-400 hover:text-rose-600 cursor-pointer"
                  title={dict.common.delete}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
