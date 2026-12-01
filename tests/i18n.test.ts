import { describe, it, expect } from "vitest";
import { normalizeLocale, SUPPORTED_LOCALES } from "@/lib/i18n/config";
import {
  getDictionary,
  translateCategory,
  localizeProductContent,
} from "@/lib/i18n";

describe("Multi-language i18n core", () => {
  it("normalizes locale values cleanly with safe fallback", () => {
    expect(normalizeLocale("en-US")).toBe("en");
    expect(normalizeLocale("zh-CN")).toBe("zh");
    expect(normalizeLocale("fr")).toBe("zh");
    expect(normalizeLocale(undefined)).toBe("zh");
  });

  it("provides complete dictionaries for all supported locales", () => {
    for (const loc of SUPPORTED_LOCALES) {
      const d = getDictionary(loc);
      expect(d.store.headline.length).toBeGreaterThan(5);
      expect(d.orderDetail.cashierTitle.length).toBeGreaterThan(3);
      expect(d.admin.pageTitle.length).toBeGreaterThan(3);
    }
  });

  it("translates category slugs and falls back for custom slugs", () => {
    expect(translateCategory("en", "software-keys", "软件与卡密")).toBe(
      "Software & Keys"
    );
    expect(translateCategory("zh", "software-keys", "软件与卡密")).toBe(
      "软件与卡密"
    );
    expect(translateCategory("en", "unknown-slug", "Custom Cat")).toBe(
      "Custom Cat"
    );
  });

  it("localizes seeded demo items in English while preserving user-published titles", () => {
    const seeded = localizeProductContent(
      "en",
      "Ledger Nano X 蓝牙硬件冷钱包（全新塑封未拆）",
      "desc"
    );
    expect(seeded.title).toContain("Ledger Nano X");
    expect(seeded.description).toContain("Ledger Live");

    const userCustom = localizeProductContent(
      "en",
      "我的二手显卡 RTX 4090",
      "自用成色极佳"
    );
    expect(userCustom.title).toBe("我的二手显卡 RTX 4090");
    expect(userCustom.description).toBe("自用成色极佳");
  });
});
