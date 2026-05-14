/**
 * EVOSANCOM - Products Routes
 * Ürün kategorileri, ürün listesi, fiyat hesaplama
 */
const express = require("express");
const { PrismaClient } = require("@prisma/client");
const config = require("../../config");
const { authenticateToken, optionalAuth } = require("../middleware/auth");
const { requireRole } = require("../middleware/roleCheck");

const router = express.Router();
const prisma = new PrismaClient();

// GET /products/categories - Tüm kategoriler
router.get("/categories", async (req, res) => {
  try {
    const categories = await prisma.productCategory.findMany({
      orderBy: { name: "asc" },
    });
    res.json(categories);
  } catch (e) {
    res.status(500).json({ error: "Kategoriler yüklenemedi." });
  }
});

// GET /products - Ürün listesi (kategoriye göre filtre)
router.get("/", async (req, res) => {
  try {
    const { categoryId } = req.query;
    const where = categoryId ? { categoryId: parseInt(categoryId) } : {};
    const products = await prisma.product.findMany({
      where,
      include: { category: true },
      orderBy: { name: "asc" },
    });
    res.json(products);
  } catch (e) {
    res.status(500).json({ error: "Ürünler yüklenemedi." });
  }
});

// DELETE /products/:id - Ürün silme (sadece Fabrika Müdürü)
router.delete("/:id", authenticateToken, requireRole("FactoryManager"), async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (Number.isNaN(id)) return res.status(400).json({ error: "Geçersiz ürün ID." });

    // Ürün herhangi bir siparişte kullanılıyorsa silmeyi engelle
    const usage = await prisma.orderItem.count({ where: { productId: id } });
    if (usage > 0) {
      return res.status(400).json({ error: "Bu ürün siparişlerde kullanılıyor. Önce ilgili siparişleri iptal etmelisiniz." });
    }

    await prisma.product.delete({ where: { id } });
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: "Ürün silinemedi." });
  }
});

// POST /products/calculate-price - Fiyat hesaplama (bayi iskontosu dahil)
router.post("/calculate-price", optionalAuth, async (req, res) => {
  try {
    const { categoryId, widthMm, heightMm, depthMm, quantity = 1 } = req.body;
    if (!categoryId || !widthMm || !heightMm || !depthMm) {
      return res.status(400).json({
        error: "Kategori ve ölçüler (en, boy, derinlik mm) gerekli.",
      });
    }
    const category = await prisma.productCategory.findUnique({
      where: { id: parseInt(categoryId) },
    });
    if (!category) {
      return res.status(404).json({ error: "Kategori bulunamadı." });
    }
    const volume = (widthMm * heightMm * depthMm) / config.priceDivisor;
    let price = volume * category.basePrice * quantity;

    // Bayi iskontosu
    let discountPercent = 0;
    if (req.user && req.user.role === "Dealer") {
      const user = await prisma.user.findUnique({
        where: { id: req.user.id },
        include: { dealer: true },
      });
      if (user?.dealer) {
        discountPercent = user.dealer.discountPercent;
      }
    }
    const discountAmount = price * (discountPercent / 100);
    const finalPrice = price - discountAmount;

    res.json({
      basePrice: price,
      discountPercent,
      discountAmount,
      finalPrice,
      estimatedDays: config.defaultEstimatedDays,
    });
  } catch (e) {
    console.error("Price calc error:", e);
    res.status(500).json({ error: "Fiyat hesaplanamadı." });
  }
});

module.exports = router;


