import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { execSync } from "child_process";
import fs from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";
import {
  createEscrowOrder,
  confirmOrderPayment,
  shipEscrowOrder,
  confirmReceiptAndSettle,
  requestOrderRefund,
  resolveOrderRefund,
  createWithdrawalRequest,
  reviewWithdrawalRequest,
  cancelUnpaidOrder,
} from "@/lib/escrow";

const testDbPath = path.join(process.cwd(), "prisma", "test-escrow.db");
const testDbUrl = `file:${testDbPath.replace(/\\/g, "/")}`;

let db: PrismaClient;
let sellerId: string;
let buyerId: string;
let categoryId: string;

beforeAll(async () => {
  if (fs.existsSync(testDbPath)) fs.unlinkSync(testDbPath);
  execSync("pnpm exec prisma db push --skip-generate", {
    env: { ...process.env, DATABASE_URL: testDbUrl },
    stdio: "pipe",
  });

  db = new PrismaClient({ datasources: { db: { url: testDbUrl } } });

  const cat = await db.category.create({
    data: { slug: "test-cat", name: "测试分类", icon: "Box", sortOrder: 1 },
  });
  categoryId = cat.id;

  const seller = await db.user.create({
    data: {
      email: "seller@test.local",
      username: "TestSeller",
      passwordHash: "hash",
    },
  });
  sellerId = seller.id;

  const buyer = await db.user.create({
    data: {
      email: "buyer@test.local",
      username: "TestBuyer",
      passwordHash: "hash",
    },
  });
  buyerId = buyer.id;
}, 30_000);

afterAll(async () => {
  if (db) await db.$disconnect();
  if (fs.existsSync(testDbPath)) fs.unlinkSync(testDbPath);
});

describe("Escrow, Multi-Chain Allocation, Anti-Replay & Ledger Lifecycle", () => {
  it("runs physical order end-to-end: unique pay amount, anti-replay, settle, withdraw & approve", async () => {
    const product = await db.product.create({
      data: {
        sellerId,
        categoryId,
        title: "硬件冷钱包测试",
        description: "全新冷钱包",
        imagesJson: '["/demo/ledger.svg"]',
        productType: "PHYSICAL",
        priceMicro: 100_000_000n, // 100.00 USDT
        stock: 3,
        status: "ACTIVE",
      },
    });

    // Create two concurrent orders on TRC20 -> verify unique payment micro-offset collision avoidance
    const order1 = await createEscrowOrder(
      {
        buyerId,
        items: [{ productId: product.id, quantity: 1 }],
        payChain: "TRC20",
        shippingSnapshot: {
          recipientName: "张三",
          phone: "13800001111",
          region: "深圳市 南山区",
          detailAddress: "科技园 1 号",
        },
      },
      db
    );

    const order2 = await createEscrowOrder(
      {
        buyerId,
        items: [{ productId: product.id, quantity: 1 }],
        payChain: "TRC20",
        shippingSnapshot: {
          recipientName: "张三",
          phone: "13800001111",
          region: "深圳市 南山区",
          detailAddress: "科技园 1 号",
        },
      },
      db
    );

    expect(order1.payAmountMicro).toBeGreaterThan(100_000_000n);
    expect(order2.payAmountMicro).not.toBe(order1.payAmountMicro);

    // Cancel order2 -> stock should restore from 1 back to 2
    await cancelUnpaidOrder(order2.id, buyerId, db);
    const prodAfterCancel = await db.product.findUniqueOrThrow({
      where: { id: product.id },
    });
    expect(prodAfterCancel.stock).toBe(2);

    // Confirm order1 payment
    const txHash = "mock_trc20_unique_tx_hash_000000000000000001";
    const paid = await confirmOrderPayment(order1.id, txHash, db);
    expect(paid.status).toBe("PAID");
    expect(paid.txHash).toBe(txHash);

    // Anti-replay: create order3 and attempt to reuse txHash -> MUST reject
    const order3 = await createEscrowOrder(
      {
        buyerId,
        items: [{ productId: product.id, quantity: 1 }],
        payChain: "TRC20",
        shippingSnapshot: {
          recipientName: "张三",
          phone: "13800001111",
          region: "深圳市 南山区",
          detailAddress: "科技园 1 号",
        },
      },
      db
    );
    await expect(confirmOrderPayment(order3.id, txHash, db)).rejects.toThrow(
      /已被使用/
    );

    // Seller ships order1
    const shipped = await shipEscrowOrder(
      order1.id,
      sellerId,
      { trackingCarrier: "顺丰速运", trackingNumber: "SF1234567890" },
      db
    );
    expect(shipped.status).toBe("SHIPPED");

    // Buyer confirms receipt -> seller credited 98.00 USDT (after 2% fee)
    const completed = await confirmReceiptAndSettle(order1.id, buyerId, db);
    expect(completed.status).toBe("COMPLETED");

    const sellerAfterSettle = await db.user.findUniqueOrThrow({
      where: { id: sellerId },
    });
    expect(sellerAfterSettle.balanceMicro).toBe(98_000_000n);

    // Seller requests 50 USDT withdrawal on TRC20
    const wd = await createWithdrawalRequest(
      {
        userId: sellerId,
        chain: "TRC20",
        toAddress: "TYMwiDu22V6XG3yk6W9cTVBz48okKLRczh",
        amountMicro: 50_000_000n,
      },
      db
    );
    expect(wd.netAmountMicro).toBe(49_000_000n); // minus 1 USDT TRC20 fee

    const sellerFrozen = await db.user.findUniqueOrThrow({
      where: { id: sellerId },
    });
    expect(sellerFrozen.balanceMicro).toBe(48_000_000n);
    expect(sellerFrozen.frozenMicro).toBe(50_000_000n);

    // Admin approves withdrawal -> frozen becomes 0
    const paidWd = await reviewWithdrawalRequest(
      {
        withdrawalId: wd.id,
        action: "PAID",
        payoutTxHash: "payout_trc20_999999999999",
      },
      db
    );
    expect(paidWd.status).toBe("PAID");

    const sellerFinal = await db.user.findUniqueOrThrow({
      where: { id: sellerId },
    });
    expect(sellerFinal.balanceMicro).toBe(48_000_000n);
    expect(sellerFinal.frozenMicro).toBe(0n);

    // Test reject path unfreezes back to available balance
    const wd2 = await createWithdrawalRequest(
      {
        userId: sellerId,
        chain: "BSC",
        toAddress: "0x71C7656EC7ab88b098defB751B7401B5f6d8976F",
        amountMicro: 20_000_000n,
      },
      db
    );
    await reviewWithdrawalRequest(
      { withdrawalId: wd2.id, action: "REJECTED", adminNote: "地址需二次核对" },
      db
    );
    const sellerAfterReject = await db.user.findUniqueOrThrow({
      where: { id: sellerId },
    });
    expect(sellerAfterReject.balanceMicro).toBe(48_000_000n);
    expect(sellerAfterReject.frozenMicro).toBe(0n);
  });

  it("auto-dispenses virtual stock keys immediately on payment confirmation", async () => {
    const vProd = await db.product.create({
      data: {
        sellerId,
        categoryId,
        title: "虚拟卡密自动发货商品",
        description: "自动发码测试",
        imagesJson: '["/demo/ai-pass.svg"]',
        productType: "VIRTUAL",
        virtualDeliveryMode: "AUTO_STOCK",
        priceMicro: 15_000_000n,
        stock: 2,
        status: "ACTIVE",
        virtualStocks: {
          create: [{ content: "SECRET-KEY-001" }, { content: "SECRET-KEY-002" }],
        },
      },
    });

    const vOrder = await createEscrowOrder(
      {
        buyerId,
        items: [{ productId: vProd.id, quantity: 1 }],
        payChain: "POLYGON",
      },
      db
    );

    const paid = await confirmOrderPayment(
      vOrder.id,
      "mock_polygon_0x11111111111111111111111111111111",
      db
    );
    expect(paid.status).toBe("SHIPPED");
    expect(paid.virtualDeliveryContent).toBe("SECRET-KEY-001");

    const remainingKeys = await db.virtualStockItem.count({
      where: { productId: vProd.id, isUsed: false },
    });
    expect(remainingKeys).toBe(1);
  });

  it("refunds buyer USDT balance in full when admin approves refund arbitration", async () => {
    const prod = await db.product.create({
      data: {
        sellerId,
        categoryId,
        title: "退款仲裁测试商品",
        description: "测试退款",
        imagesJson: '["/demo/keyboard.svg"]',
        productType: "PHYSICAL",
        priceMicro: 40_000_000n,
        stock: 1,
        status: "ACTIVE",
      },
    });

    const order = await createEscrowOrder(
      {
        buyerId,
        items: [{ productId: prod.id, quantity: 1 }],
        payChain: "BSC",
        shippingSnapshot: {
          recipientName: "李四",
          phone: "13900002222",
          region: "北京市 朝阳区",
          detailAddress: "望京 SOHO",
        },
      },
      db
    );

    await confirmOrderPayment(
      order.id,
      "mock_bsc_0x22222222222222222222222222222222",
      db
    );
    const reqRefund = await requestOrderRefund(
      order.id,
      buyerId,
      "卖家长时间未发货，申请担保退款",
      db
    );
    expect(reqRefund.status).toBe("REFUND_REQUESTED");

    const resolved = await resolveOrderRefund(
      order.id,
      true,
      "核实未发货，全额退款",
      db
    );
    expect(resolved.status).toBe("REFUNDED");

    const buyerAfter = await db.user.findUniqueOrThrow({ where: { id: buyerId } });
    expect(buyerAfter.balanceMicro).toBe(40_000_000n);
  });
});
