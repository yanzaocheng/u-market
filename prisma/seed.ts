import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding U-Market USDT Mall database...");

  // 1. Categories
  const categoryDefs = [
    { slug: "digital-3c", name: "数码 3C", icon: "Laptop", sortOrder: 1 },
    { slug: "software-keys", name: "软件与卡密", icon: "KeyRound", sortOrder: 2 },
    { slug: "design-assets", name: "设计/电子资料", icon: "Layers", sortOrder: 3 },
    { slug: "hardware-crypto", name: "硬件与极客", icon: "Cpu", sortOrder: 4 },
    { slug: "wearables", name: "穿戴与音频", icon: "Watch", sortOrder: 5 },
    { slug: "photography", name: "影像摄影", icon: "Camera", sortOrder: 6 },
    { slug: "gaming", name: "游戏与周边", icon: "Gamepad2", sortOrder: 7 },
    { slug: "lifestyle", name: "个人闲置", icon: "Sparkles", sortOrder: 8 },
  ];

  const categories: Record<string, string> = {};
  for (const c of categoryDefs) {
    const rec = await prisma.category.upsert({
      where: { slug: c.slug },
      update: { name: c.name, icon: c.icon, sortOrder: c.sortOrder },
      create: c,
    });
    categories[c.slug] = rec.id;
  }

  // 2. Demo Users (Admin + Alice Seller/Buyer + Bob Buyer/Seller)
  const adminHash = await bcrypt.hash("Admin123!", 10);
  const demoHash = await bcrypt.hash("Demo123!", 10);

  const admin = await prisma.user.upsert({
    where: { email: "admin@umall.demo" },
    update: {},
    create: {
      email: "admin@umall.demo",
      username: "U-Market官方管理员",
      passwordHash: adminHash,
      role: "ADMIN",
      bio: "平台担保审核与仲裁管理员",
      balanceMicro: 0n,
      frozenMicro: 0n,
    },
  });

  const alice = await prisma.user.upsert({
    where: { email: "alice@umall.demo" },
    update: {},
    create: {
      email: "alice@umall.demo",
      username: "极客小艾",
      passwordHash: demoHash,
      role: "USER",
      bio: "个人数码玩家 & 独立开发者，所有商品均支持 USDT 平台担保交易，当天发货。",
      walletAddress: "TNPeeaaFB7K9cmo4uQpcU32zGK8G1NYqeL",
      balanceMicro: 368_500_000n, // 368.50 USDT available for withdrawal demo
      frozenMicro: 0n,
    },
  });

  const bob = await prisma.user.upsert({
    where: { email: "bob@umall.demo" },
    update: {},
    create: {
      email: "bob@umall.demo",
      username: "设计阿波",
      passwordHash: demoHash,
      role: "USER",
      bio: "UI/UX 设计师，分享原创设计系统与精选个人闲置设备。",
      walletAddress: "0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199",
      balanceMicro: 125_000_000n, // 125.00 USDT
      frozenMicro: 0n,
    },
  });

  // Ensure initial wallet ledger entry for Alice if none exist
  const aliceLedgerCount = await prisma.walletLedger.count({ where: { userId: alice.id } });
  if (aliceLedgerCount === 0) {
    await prisma.walletLedger.create({
      data: {
        userId: alice.id,
        type: "ESCROW_RELEASE",
        amountMicro: 368_500_000n,
        frozenDeltaMicro: 0n,
        balanceAfterMicro: 368_500_000n,
        frozenAfterMicro: 0n,
        note: "历史担保交易结算入账（演示初始余额）",
      },
    });
  }

  // Shipping addresses for Bob & Alice
  const bobAddrCount = await prisma.shippingAddress.count({ where: { userId: bob.id } });
  if (bobAddrCount === 0) {
    await prisma.shippingAddress.create({
      data: {
        userId: bob.id,
        recipientName: "陈波",
        phone: "13800138000",
        region: "上海市 浦东新区",
        detailAddress: "张江高科技园区科苑路 88 号 3 栋 602 室",
        isDefault: true,
      },
    });
  }

  const aliceAddrCount = await prisma.shippingAddress.count({ where: { userId: alice.id } });
  if (aliceAddrCount === 0) {
    await prisma.shippingAddress.create({
      data: {
        userId: alice.id,
        recipientName: "林艾",
        phone: "13900139000",
        region: "深圳市 南山区",
        detailAddress: "粤海街道科技南十二路 18 号 A 座 1205",
        isDefault: true,
      },
    });
  }

  // 3. Seed Products (only if empty so re-running seed is idempotent)
  const existingProducts = await prisma.product.count();
  if (existingProducts === 0) {
    // Physical & Virtual Products
    const p1 = await prisma.product.create({
      data: {
        sellerId: alice.id,
        categoryId: categories["software-keys"],
        title: "AI 编程助手 Pro 30天独享激活卡密（付款自动秒发）",
        description:
          "官方正规渠道个人团购余量，支持官网直接兑换 30 天 Pro 会员权益。\n\n【交付方式】\n支付 USDT 链上确认后，系统自动从卡密库存池即时发放独立激活码，24小时无人值守秒发。\n【担保保障】\n由 U-Market 平台托管担保，激活成功确认收货后再放款。",
        imagesJson: JSON.stringify(["/demo/ai-pass.svg"]),
        productType: "VIRTUAL",
        virtualDeliveryMode: "AUTO_STOCK",
        priceMicro: 18_500_000n, // 18.50 USDT
        stock: 5,
        condition: "DIGITAL",
        status: "ACTIVE",
        salesCount: 24,
        viewCount: 312,
        virtualStocks: {
          create: [
            { content: "AI-PRO-30D-8K92-M4Q1-UMKT\n兑换地址: https://example.com/redeem" },
            { content: "AI-PRO-30D-7V31-P9W2-UMKT\n兑换地址: https://example.com/redeem" },
            { content: "AI-PRO-30D-5C84-X2L7-UMKT\n兑换地址: https://example.com/redeem" },
            { content: "AI-PRO-30D-9R15-T6N8-UMKT\n兑换地址: https://example.com/redeem" },
            { content: "AI-PRO-30D-2H63-K1Z4-UMKT\n兑换地址: https://example.com/redeem" },
          ],
        },
      },
    });

    const p2 = await prisma.product.create({
      data: {
        sellerId: alice.id,
        categoryId: categories["digital-3c"],
        title: "Keychron Q1 Pro 无线三模客制化机械键盘（红轴·碳黑）",
        description:
          "个人自用不到 2 个月，全 CNC 铝合金机身，Gasket 结构手感极佳。支持蓝牙 5.1 / 有线双模，兼容 macOS / Windows 一键切换。\n\n包装盒、航插线、拔键器、增补键帽全套齐全，顺丰包邮发出。",
        imagesJson: JSON.stringify(["/demo/keyboard.svg"]),
        productType: "PHYSICAL",
        priceMicro: 129_000_000n, // 129.00 USDT
        stock: 2,
        condition: "LIKE_NEW",
        status: "ACTIVE",
        salesCount: 6,
        viewCount: 185,
      },
    });

    const p3 = await prisma.product.create({
      data: {
        sellerId: alice.id,
        categoryId: categories["hardware-crypto"],
        title: "Ledger Nano X 蓝牙硬件冷钱包（全新塑封未拆）",
        description:
          "海外官网直邮购入多买了一台，全新原封未激活，支持 TRC-20 / ERC-20 / BSC / Polygon / Bitcoin 等 5500+ 加密资产离线签名。\n\n支持收货后通过 Ledger Live 官方正版硬件校验，假一赔十。",
        imagesJson: JSON.stringify(["/demo/ledger.svg"]),
        productType: "PHYSICAL",
        priceMicro: 145_000_000n, // 145.00 USDT
        stock: 3,
        condition: "NEW",
        status: "ACTIVE",
        salesCount: 11,
        viewCount: 274,
      },
    });

    const p4 = await prisma.product.create({
      data: {
        sellerId: bob.id,
        categoryId: categories["design-assets"],
        title: "Web3 金融 & 电商全套 Figma 设计系统 + Next.js 模板源码",
        description:
          "本人原创整理的 120+ 响应式桌面端与移动端组件库，包含暗黑/浅色双主题、收银台组件、数据看板、移动端底部导航规范。\n\n购买并确认 USDT 付款后，系统自动发送永久网盘下载链接与商用授权码。",
        imagesJson: JSON.stringify(["/demo/ui-kit.svg"]),
        productType: "VIRTUAL",
        virtualDeliveryMode: "AUTO_STOCK",
        priceMicro: 24_000_000n, // 24.00 USDT
        stock: 4,
        condition: "DIGITAL",
        status: "ACTIVE",
        salesCount: 19,
        viewCount: 420,
        virtualStocks: {
          create: [
            { content: "下载链接: https://assets.example.com/web3-uikit-v3.zip\n授权码: UIKIT-PRO-1001" },
            { content: "下载链接: https://assets.example.com/web3-uikit-v3.zip\n授权码: UIKIT-PRO-1002" },
            { content: "下载链接: https://assets.example.com/web3-uikit-v3.zip\n授权码: UIKIT-PRO-1003" },
            { content: "下载链接: https://assets.example.com/web3-uikit-v3.zip\n授权码: UIKIT-PRO-1004" },
          ],
        },
      },
    });

    const p5 = await prisma.product.create({
      data: {
        sellerId: bob.id,
        categoryId: categories["wearables"],
        title: "Sony WH-1000XM5 旗舰头戴式主动降噪耳机（铂金银）",
        description:
          "99新个人自用，平时仅在出差高铁佩戴过几次，耳罩无磨损无异味。原装收纳包、充电线、3.5mm 音频线齐全。\n\n下单确认付款后 24 小时内顺丰保价发货。",
        imagesJson: JSON.stringify(["/demo/headphones.svg"]),
        productType: "PHYSICAL",
        priceMicro: 215_000_000n, // 215.00 USDT
        stock: 1,
        condition: "LIKE_NEW",
        status: "ACTIVE",
        salesCount: 3,
        viewCount: 158,
      },
    });

    const p6 = await prisma.product.create({
      data: {
        sellerId: bob.id,
        categoryId: categories["photography"],
        title: "Fujifilm X100V 银黑复古微单相机（快门 3200 次）",
        description:
          "机身成色极佳，镜头无霉无灰，贴了钢化膜。随机附赠原厂 NP-W126S 电池 2 块、方形遮光罩、UV 滤镜与皮质半套。\n\n贵重物品仅走 U-Market 平台 USDT 担保交易，当面验货签收无忧。",
        imagesJson: JSON.stringify(["/demo/camera.svg"]),
        productType: "PHYSICAL",
        priceMicro: 1_180_000_000n, // 1180.00 USDT
        stock: 1,
        condition: "LIKE_NEW",
        status: "ACTIVE",
        salesCount: 1,
        viewCount: 492,
      },
    });

    const p7 = await prisma.product.create({
      data: {
        sellerId: alice.id,
        categoryId: categories["software-keys"],
        title: "全球云服务器 $50 算力抵扣兑换券（付款秒发卡密）",
        description:
          "黑客松获奖获得的个人闲置云服务器算力兑换码，新老账号通用，有效期 12 个月，折价 USDT 转让。\n\n支持 TRC-20 / BSC / Polygon 快捷付款，链上确认自动发码。",
        imagesJson: JSON.stringify(["/demo/cloud-credit.svg"]),
        productType: "VIRTUAL",
        virtualDeliveryMode: "AUTO_STOCK",
        priceMicro: 32_000_000n, // 32.00 USDT
        stock: 3,
        condition: "DIGITAL",
        status: "ACTIVE",
        salesCount: 9,
        viewCount: 205,
        virtualStocks: {
          create: [
            { content: "CLOUD-50USD-CODE-A91X-7742" },
            { content: "CLOUD-50USD-CODE-B38K-9910" },
            { content: "CLOUD-50USD-CODE-C62M-4418" },
          ],
        },
      },
    });

    const p8 = await prisma.product.create({
      data: {
        sellerId: bob.id,
        categoryId: categories["wearables"],
        title: "Apple Watch Ultra 2 49mm 蜂窝钛金属版（含海洋表带）",
        description:
          "个人升级换代闲置，国行发票齐全在保，电池最大容量 99%，表身与蓝宝石表镜零划痕。附赠全新橙色海洋表带与原装磁吸快充线。",
        imagesJson: JSON.stringify(["/demo/watch.svg"]),
        productType: "PHYSICAL",
        priceMicro: 560_000_000n, // 560.00 USDT
        stock: 1,
        condition: "LIKE_NEW",
        status: "ACTIVE",
        salesCount: 2,
        viewCount: 334,
      },
    });

    // Seed sample messages & completed review to make storefront feel alive
    await prisma.message.createMany({
      data: [
        {
          productId: p2.id,
          senderId: bob.id,
          content: "请问这款键盘支持 VIA 改键吗？包装盒还在吗？",
        },
        {
          productId: p2.id,
          senderId: alice.id,
          content: "支持的！QMK/VIA 网页端直接免驱改键，原装盒子和所有配件都在。",
        },
        {
          productId: p1.id,
          senderId: bob.id,
          content: "刚买了一张，USDT 付款完 3 秒自动发码，激活成功非常稳！",
        },
      ],
    });

    // Seed one historical completed order + review
    const completedOrder = await prisma.order.create({
      data: {
        orderNo: "UM202611280001",
        buyerId: bob.id,
        sellerId: alice.id,
        productType: "VIRTUAL",
        status: "COMPLETED",
        subtotalMicro: 18_500_000n,
        platformFeeMicro: 370_000n,
        sellerNetMicro: 18_130_000n,
        payChain: "TRC20",
        payToAddress: process.env.PLATFORM_USDT_TRC20_ADDRESS || "TYMwiDu22V6XG3yk6W9cTVBz48okKLRczh",
        payAmountMicro: 18_504_200n,
        payExpiresAt: new Date(Date.now() - 86400_000 * 2),
        paidAt: new Date(Date.now() - 86400_000 * 2),
        txHash: "demo_trc20_9e3b5c7d8a1f4029384756abcdef1234567890",
        virtualDeliveryContent: "AI-PRO-30D-DEMO-USED-0001",
        shippedAt: new Date(Date.now() - 86400_000 * 2),
        completedAt: new Date(Date.now() - 86400_000 * 1),
        items: {
          create: {
            productId: p1.id,
            titleSnapshot: p1.title,
            imageSnapshot: "/demo/ai-pass.svg",
            unitPriceMicro: p1.priceMicro,
            quantity: 1,
          },
        },
      },
    });

    await prisma.review.create({
      data: {
        orderId: completedOrder.id,
        productId: p1.id,
        buyerId: bob.id,
        sellerId: alice.id,
        rating: 5,
        comment: "TRC-20 付款后系统自动秒发激活码，一次性兑换成功，担保体验很安心！",
      },
    });

    // Touch unused refs cleanly
    void p3;
    void p4;
    void p5;
    void p6;
    void p7;
    void p8;
  }

  // 4. Seed one demo buyer-seller conversation (idempotent)
  const existingConversations = await prisma.conversation.count();
  if (existingConversations === 0) {
    const sampleProduct = await prisma.product.findFirst({
      where: { sellerId: alice.id, productType: "PHYSICAL" },
      orderBy: { createdAt: "asc" },
    });
    const [userAId, userBId] = alice.id < bob.id ? [alice.id, bob.id] : [bob.id, alice.id];
    const now = Date.now();
    const conv = await prisma.conversation.create({
      data: {
        userAId,
        userBId,
        lastProductId: sampleProduct?.id ?? null,
        lastMessageText: "包装和配件全套都在，下单后今天顺丰发出，全程 USDT 担保放心拍。",
        lastMessageAt: new Date(now - 60_000 * 12),
      },
    });

    if (sampleProduct) {
      await prisma.chatMessage.create({
        data: {
          conversationId: conv.id,
          senderId: bob.id,
          msgType: "PRODUCT_CARD",
          content: sampleProduct.title,
          productId: sampleProduct.id,
          isRead: true,
          createdAt: new Date(now - 60_000 * 18),
        },
      });
    }

    await prisma.chatMessage.createMany({
      data: [
        {
          conversationId: conv.id,
          senderId: bob.id,
          msgType: "TEXT",
          content: "你好，请问这把机械键盘原包装和增补键帽都在吗？支持 TRC-20 担保交易吗？",
          isRead: true,
          createdAt: new Date(now - 60_000 * 16),
        },
        {
          conversationId: conv.id,
          senderId: alice.id,
          msgType: "TEXT",
          content: "包装和配件全套都在，下单后今天顺丰发出，全程 USDT 担保放心拍。",
          isRead: false,
          createdAt: new Date(now - 60_000 * 12),
        },
      ],
    });
  }

  console.log("Seed completed successfully.", {
    admin: admin.email,
    alice: alice.email,
    bob: bob.email,
  });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
