"use client";

import React from "react";
import { useI18n } from "@/components/providers/I18nProvider";

const ORDER_STATUS_DOT: Record<string, { dotClass: string; pulse?: boolean }> = {
  PENDING_PAYMENT: { dotClass: "bg-orange-500", pulse: true },
  PAID: { dotClass: "bg-orange-600" },
  SHIPPED: { dotClass: "bg-zinc-900" },
  COMPLETED: { dotClass: "bg-emerald-600" },
  REFUND_REQUESTED: { dotClass: "bg-rose-600", pulse: true },
  REFUNDED: { dotClass: "bg-zinc-400" },
  CANCELLED: { dotClass: "bg-zinc-300" },
  EXPIRED: { dotClass: "bg-rose-500" },
};

export function OrderStatusBadge({ status }: { status: string }) {
  const { dict } = useI18n();
  const meta = ORDER_STATUS_DOT[status] || { dotClass: "bg-zinc-400" };
  const label = dict.badges.orderStatus[status] || status;
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-medium bg-white border border-zinc-200 text-zinc-800">
      <span
        className={`w-1.5 h-1.5 rounded-full shrink-0 ${meta.dotClass} ${
          meta.pulse ? "animate-pulse" : ""
        }`}
      />
      {label}
    </span>
  );
}

export function ProductTypeBadge({
  productType,
  virtualDeliveryMode,
}: {
  productType: string;
  virtualDeliveryMode?: string | null;
}) {
  const { dict } = useI18n();
  if (productType === "VIRTUAL") {
    const isAuto = virtualDeliveryMode === "AUTO_STOCK";
    return (
      <span
        className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border ${
          isAuto
            ? "bg-orange-50/80 text-orange-800 border-orange-200"
            : "bg-zinc-100 text-zinc-700 border-zinc-200"
        }`}
      >
        {isAuto
          ? dict.badges.productType.VIRTUAL_AUTO
          : dict.badges.productType.VIRTUAL_MANUAL}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-zinc-100 text-zinc-700 border border-zinc-200">
      {dict.badges.productType.PHYSICAL}
    </span>
  );
}

export function ConditionText({ condition }: { condition: string }) {
  const { dict } = useI18n();
  return <>{dict.badges.condition[condition] || condition}</>;
}

export function ChainBadge({ chain }: { chain: string }) {
  const { dict } = useI18n();
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-mono font-medium bg-zinc-100/90 text-zinc-700 border border-zinc-200">
      {dict.badges.chain[chain] || chain}
    </span>
  );
}
