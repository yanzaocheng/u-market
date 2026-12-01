import { zh, type Dictionary } from "./dictionaries/zh";
import { en } from "./dictionaries/en";
import { LOCALE_META, type Locale } from "./config";

const DICTIONARIES: Record<Locale, Dictionary> = {
  zh,
  en,
};

/**
 * Optional English display mapping for the 8 seeded demo products so switching
 * to English showcases a complete bilingual storefront while user-published items
 * preserve the seller's original language verbatim.
 */
const DEMO_PRODUCT_EN: Record<string, { title: string; description: string }> = {
  "AI 编程助手 Pro 30天独享激活卡密（付款自动秒发）": {
    title: "AI Coding Pro 30-Day Solo Redeem Key (Instant Auto-Delivery)",
    description:
      "Unused personal group-buy license key redeemable directly on the official portal for 30 days of Pro access.\n\n[Delivery]\nOnce your USDT transfer confirms on-chain, the platform automatically dispenses a unique unused key from the vault 24/7.\n[Escrow Protection]\nProtected by U-Market escrow — confirm receipt after verifying redemption.",
  },
  "Keychron Q1 Pro 无线三模客制化机械键盘（红轴·碳黑）": {
    title: "Keychron Q1 Pro Wireless Mechanical Keyboard (CNC Aluminum · Red Switch)",
    description:
      "Lightly used for under 2 months. Full CNC aluminum chassis with gasket mount, Bluetooth 5.1 / wired USB-C dual mode, macOS & Windows switch.\n\nIncludes original box, coiled cable, keycap puller, and extra keycaps. Express insured shipping.",
  },
  "Ledger Nano X 蓝牙硬件冷钱包（全新塑封未拆）": {
    title: "Ledger Nano X Bluetooth Hardware Cold Wallet (Brand New Sealed)",
    description:
      "Extra unit from official store order, factory-sealed and never initialized. Supports offline signing for TRC-20, ERC-20, BSC, Polygon USDT and 5,500+ crypto assets.\n\nPasses Ledger Live genuine hardware check upon delivery.",
  },
  "Web3 金融 & 电商全套 Figma 设计系统 + Next.js 模板源码": {
    title: "Web3 Fintech & Commerce Figma Design System + Next.js Source Kit",
    description:
      "120+ responsive desktop and mobile components crafted for commerce and crypto checkout flows, including cashier sheets, ledgers, and mobile navigation patterns.\n\nPermanent download link and license key are dispensed automatically upon USDT confirmation.",
  },
  "Sony WH-1000XM5 旗舰头戴式主动降噪耳机（铂金银）": {
    title: "Sony WH-1000XM5 Noise Cancelling Headphones (Platinum Silver)",
    description:
      "Like-new personal unit worn only on a handful of flights. Spotless ear cushions, original carrying case, USB-C cable, and 3.5mm audio cable all included.\n\nShips within 24 hours of confirmed USDT escrow payment.",
  },
  "Fujifilm X100V 银黑复古微单相机（快门 3200 次）": {
    title: "Fujifilm X100V Compact Digital Camera — Silver/Black (3,200 Shutter)",
    description:
      "Mint condition body with clean optics and tempered glass screen protector installed. Includes 2 genuine NP-W126S batteries, square lens hood, UV filter, and leather half-case.\n\nHigh-value item protected strictly under U-Market USDT escrow.",
  },
  "全球云服务器 $50 算力抵扣兑换券（付款秒发卡密）": {
    title: "Global Cloud Compute $50 Credit Voucher (Instant Auto-Delivery)",
    description:
      "Hackathon prize cloud credit voucher valid for 12 months on new or existing accounts, discounted for quick USDT sale.\n\nAuto-dispensed immediately after TRC-20 / BSC / Polygon confirmation.",
  },
  "Apple Watch Ultra 2 49mm 蜂窝钛金属版（含海洋表带）": {
    title: "Apple Watch Ultra 2 49mm Titanium Cellular (99% Battery + Ocean Band)",
    description:
      "Personal upgrade listing. Original receipt included, 99% battery health, zero scratches on sapphire crystal or titanium case. Includes orange Ocean Band and magnetic fast charger.",
  },
};

export function getDictionary(locale: Locale): Dictionary {
  return DICTIONARIES[locale] ?? zh;
}

export function translateCategory(
  locale: Locale,
  slug: string,
  fallbackName: string
): string {
  return getDictionary(locale).categories[slug] || fallbackName;
}

export function localizeProductContent(
  locale: Locale,
  title: string,
  description?: string
): { title: string; description: string } {
  if (locale === "en" && DEMO_PRODUCT_EN[title]) {
    return {
      title: DEMO_PRODUCT_EN[title].title,
      description:
        description !== undefined
          ? DEMO_PRODUCT_EN[title].description
          : "",
    };
  }
  return { title, description: description ?? "" };
}

export function formatLocalizedDateTime(iso: string, locale: Locale): string {
  return new Date(iso).toLocaleString(LOCALE_META[locale].dateLocale);
}
