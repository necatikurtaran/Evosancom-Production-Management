/**
 * EVOSANCOM - Orders Routes
 * Sipariş oluşturma, listeleme, istasyon ilerletme
 */
const express = require("express");
const { PrismaClient } = require("@prisma/client");
const config = require("../../config");
const { authenticateToken } = require("../middleware/auth");
const { requireRole } = require("../middleware/roleCheck");

const router = express.Router();
const prisma = new PrismaClient();

const STATIONS = [
  "METAL_CUTTING",
  "PAINTING",
  "INSULATION",
  "ASSEMBLY",
  "FINAL_TESTS",
];

const ALL_STATIONS = [
  "CREATED",
  "METAL_CUTTING",
  "PAINTING",
  "INSULATION",
  "ASSEMBLY",
  "FINAL_TESTS",
  "READY"
];

function generateOrderNumber() {
  return "ORD-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8).toUpperCase();
}

// GET /orders - Sipariş listesi (rol bazlı filtre)
router.get("/", authenticateToken, async (req, res) => {
  try {
    const where = {};
    if (req.user.role === "Dealer" || req.user.role === "Customer") {
      where.userId = req.user.id;
    }
    const orders = await prisma.order.findMany({
      where,
      include: {
        user: { select: { id: true, email: true, fullName: true } },
        dealer: true,
        items: { include: { product: { include: { category: true } } } },
      },
      orderBy: { id: "desc" },
    });
    res.json(orders);
  } catch (e) {
    res.status(500).json({ error: "Siparişler yüklenemedi." });
  }
});

// DELETE /orders/:id - Sipariş silme / iptal (yetki kontrollü)
router.delete("/:id", authenticateToken, async (req, res) => {
  try {
    const orderId = parseInt(req.params.id);
    if (Number.isNaN(orderId)) return res.status(400).json({ error: "Geçersiz sipariş ID." });

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { user: true, dealer: true },
    });
    if (!order) return res.status(404).json({ error: "Sipariş bulunamadı." });

    const role = req.user.role;
    const isOwner = order.userId === req.user.id;

    if (role === "FactoryManager") {
      await prisma.order.delete({ where: { id: orderId } });
      return res.json({ success: true });
    }

    if ((role === "Customer" || role === "Dealer") && isOwner) {
      if (order.status === "SHIPPED" || order.status === "DELIVERED") {
        return res.status(400).json({ error: "Gönderilmiş / teslim edilmiş sipariş iptal edilemez." });
      }
      await prisma.order.delete({ where: { id: orderId } });
      return res.json({ success: true });
    }

    return res.status(403).json({ error: "Bu siparişi silme yetkiniz yok." });
  } catch (e) {
    res.status(500).json({ error: "Sipariş silinemedi." });
  }
});

// POST /orders - Özel ölçülü sipariş oluştur
router.post("/", authenticateToken, async (req, res) => {
  try {
    const {
      categoryId,
      productId,
      widthMm,
      heightMm,
      depthMm,
      quantity = 1,
      totalPrice,
    } = req.body;

    if (!totalPrice || totalPrice <= 0) {
      return res.status(400).json({ error: "Geçerli bir tutar girin." });
    }

    let discountPercent = 0;
    let dealerId = null;
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      include: { dealer: true },
    });
    if (user?.dealer) {
      discountPercent = user.dealer.discountPercent;
      dealerId = user.dealer.id;
    }

    const orderNumber = generateOrderNumber();
    const order = await prisma.order.create({
      data: {
        orderNumber,
        userId: req.user.id,
        dealerId,
        status: "CREATED",
        totalPrice: parseFloat(totalPrice),
        discountPercent,
        widthMm: widthMm ? parseInt(widthMm) : null,
        heightMm: heightMm ? parseInt(heightMm) : null,
        depthMm: depthMm ? parseInt(depthMm) : null,
        estimatedDays: config.defaultEstimatedDays,
        items: productId
          ? {
              create: {
                productId: parseInt(productId),
                quantity: quantity || 1,
                price: parseFloat(totalPrice),
                widthMm: widthMm ? parseInt(widthMm) : null,
                heightMm: heightMm ? parseInt(heightMm) : null,
                depthMm: depthMm ? parseInt(depthMm) : null,
              },
            }
          : undefined,
      },
      include: {
        user: { select: { id: true, email: true, fullName: true } },
        items: { include: { product: true } },
      },
    });
    res.status(201).json(order);
  } catch (e) {
    console.error("Order create error:", e);
    res.status(500).json({ error: "Sipariş oluşturulamadı." });
  }
});

// POST /orders/custom - Basit sipariş (geriye uyumluluk)
router.post("/custom", authenticateToken, async (req, res) => {
  try {
    const totalPrice = parseFloat(req.body.totalPrice) || 0;
    if (totalPrice <= 0) {
      return res.status(400).json({ error: "Geçerli bir tutar girin." });
    }
    const orderNumber = generateOrderNumber();
    const order = await prisma.order.create({
      data: {
        orderNumber,
        userId: req.user.id,
        status: "CREATED",
        totalPrice,
        estimatedDays: config.defaultEstimatedDays,
      },
      include: { user: { select: { id: true, email: true, fullName: true } } },
    });
    res.status(201).json(order);
  } catch (e) {
    res.status(500).json({ error: "Sipariş oluşturulamadı." });
  }
});

// PATCH /orders/:id/next-station - İstasyon ilerletme
router.patch(
  "/:id/next-station",
  authenticateToken,
  requireRole("Production", "FactoryManager", "Warehouse"),
  async (req, res) => {
    try {
      const orderId = parseInt(req.params.id);
      const order = await prisma.order.findUnique({ where: { id: orderId } });
      if (!order) {
        return res.status(404).json({ error: "Sipariş bulunamadı." });
      }
      const fromStatus = order.status;
      let nextStatus;
      if (order.status === "CREATED" || order.status === "IN_PRODUCTION") {
        nextStatus = STATIONS[0];
      } else if (order.status === "READY") {
        nextStatus = "SHIPPED";
      } else {
        const idx = STATIONS.indexOf(order.status);
        nextStatus = idx >= 0 && idx < STATIONS.length - 1 ? STATIONS[idx + 1] : "READY";
      }
      const updated = await prisma.order.update({
        where: { id: orderId },
        data: { status: nextStatus },
      });
      res.json({
        success: true,
        orderId,
        fromStatus,
        toStatus: nextStatus,
        nextStation: nextStatus,
        updatedAt: updated.updatedAt,
      });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  }
);

// PATCH /orders/:id/prev-station - Bir adım geri al
router.patch(
  "/:id/prev-station",
  authenticateToken,
  requireRole("Production", "FactoryManager"),
  async (req, res) => {
    try {
      const orderId = parseInt(req.params.id);
      const order = await prisma.order.findUnique({ where: { id: orderId } });

      if (!order) {
        return res.status(404).json({ error: "Sipariş bulunamadı." });
      }

      const currentIndex = ALL_STATIONS.indexOf(order.status);

      if (currentIndex <= 0) {
        return res.status(400).json({ error: "Bu sipariş zaten ilk aşamada, geri alınamaz." });
      }

      const prevStatus = ALL_STATIONS[currentIndex - 1];

      const updated = await prisma.order.update({
        where: { id: orderId },
        data: { status: prevStatus },
      });

      res.json({
        success: true,
        orderId,
        fromStatus: order.status,
        toStatus: prevStatus,
        updatedAt: updated.updatedAt,
      });
    } catch (e) {
      res.status(500).json({ error: "Geri alma başarısız." });
    }
  }
);

// GET /orders/:id - Tek sipariş detay
router.get("/:id", authenticateToken, async (req, res) => {
  try {
    const order = await prisma.order.findUnique({
      where: { id: parseInt(req.params.id) },
      include: {
        user: { select: { id: true, email: true, fullName: true, phone: true } },
        dealer: true,
        items: { include: { product: { include: { category: true } } } },
      },
    });
    if (!order) return res.status(404).json({ error: "Sipariş bulunamadı." });
    if (
      (req.user.role === "Dealer" || req.user.role === "Customer") &&
      order.userId !== req.user.id
    ) {
      return res.status(403).json({ error: "Bu siparişe erişim yetkiniz yok." });
    }
    res.json(order);
  } catch (e) {
    res.status(500).json({ error: "Sipariş yüklenemedi." });
  }
});

module.exports = router;