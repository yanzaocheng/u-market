import { describe, expect, it } from "vitest";
import {
  buildLastMessagePreview,
  normalizeUserPair,
  serializeChatOrder,
  serializeChatProduct,
} from "@/lib/chat";

describe("chat helpers", () => {
  it("normalizes user pairs deterministically regardless of caller order", () => {
    expect(normalizeUserPair("u_bob", "u_alice")).toEqual(["u_alice", "u_bob"]);
    expect(normalizeUserPair("u_alice", "u_bob")).toEqual(["u_alice", "u_bob"]);
  });

  it("formats preview tokens cleanly for text, image, product card, and order card", () => {
    expect(buildLastMessagePreview("TEXT", "  请问包邮吗？  ")).toBe("请问包邮吗？");
    expect(buildLastMessagePreview("IMAGE", "")).toBe("[IMAGE]");
    expect(
      buildLastMessagePreview("PRODUCT_CARD", "fallback", "Keychron Q1 Pro")
    ).toBe("[PRODUCT_CARD] Keychron Q1 Pro");
    expect(
      buildLastMessagePreview("ORDER_CARD", "fallback", "UM202611280001")
    ).toBe("[ORDER_CARD] UM202611280001");
  });

  it("serializes product and order context cards with formatted USDT", () => {
    const product = serializeChatProduct({
      id: "p1",
      sellerId: "u1",
      title: "Demo Item",
      imagesJson: JSON.stringify(["/demo/keyboard.svg"]),
      priceMicro: 129_000_000n,
      productType: "PHYSICAL",
      status: "ACTIVE",
    });
    expect(product).toEqual({
      id: "p1",
      sellerId: "u1",
      title: "Demo Item",
      image: "/demo/keyboard.svg",
      priceUsdt: "129.00",
      productType: "PHYSICAL",
      status: "ACTIVE",
    });

    const order = serializeChatOrder({
      id: "o1",
      orderNo: "UM202611280001",
      status: "COMPLETED",
      payAmountMicro: 18_504_200n,
      productType: "VIRTUAL",
      items: [{ titleSnapshot: "AI Pass", imageSnapshot: "/demo/ai-pass.svg" }],
    });
    expect(order).toEqual({
      id: "o1",
      orderNo: "UM202611280001",
      status: "COMPLETED",
      payAmountUsdt: "18.50",
      productType: "VIRTUAL",
      firstItemTitle: "AI Pass",
      firstItemImage: "/demo/ai-pass.svg",
    });
  });
});
