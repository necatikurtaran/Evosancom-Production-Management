/**
 * EVOSANCOM - Reports Routes
 * Stok, Satış, Ürün Listesi, Gider raporları - PDF/Excel export
 */
const express = require("express");
const { PrismaClient } = require("@prisma/client");
const { jsPDF } = require("jspdf");
const autoTable = require("jspdf-autotable");
let ExcelJS;
try { ExcelJS = require("exceljs"); } catch {}
const { authenticateToken } = require("../middleware/auth");
const { requireRole } = require("../middleware/roleCheck");

const router = express.Router();
const prisma = new PrismaClient();

// GET /reports/summary - İstasyon yoğunluğu (mevcut)
router.get("/summary", authenticateToken, async (req, res) => {
  try {
    const dist = await prisma.order.groupBy({
      by: ["status"],
      _count: { id: true },
      where: { status: { not: "CANCELLED" } },
    });
    res.json({ statusDistribution: dist });
  } catch (e) {
    res.status(500).json({ error: "Rapor alınamadı." });
  }
});

// GET /reports/stock - Stok Takip Raporu
router.get(
  "/stock",
  authenticateToken,
  requireRole("FactoryManager", "Warehouse", "Accounting"),
  async (req, res) => {
    try {
      const products = await prisma.product.findMany({
        include: { category: true },
        orderBy: [{ category: { name: "asc" } }, { name: "asc" }],
      });
      const format = req.query.format || "json";
      if (format === "pdf") {
        return sendStockPdf(res, products);
      }
      if (format === "excel") {
        if (!ExcelJS) return res.status(503).json({ error: "ExcelJS modülü yüklü değil. npm install exceljs" });
        return sendStockExcel(res, products);
      }
      res.json(products);
    } catch (e) {
      res.status(500).json({ error: "Stok raporu alınamadı." });
    }
  }
);

// GET /reports/sales - Satış Takip Raporu (bayi bazlı, kota)
router.get(
  "/sales",
  authenticateToken,
  requireRole("FactoryManager", "Accounting"),
  async (req, res) => {
    try {
      const { month, year } = req.query;
      const d = new Date();
      const targetMonth = month ? parseInt(month) : d.getMonth() + 1;
      const targetYear = year ? parseInt(year) : d.getFullYear();

      const startDate = new Date(targetYear, targetMonth - 1, 1);
      const endDate = new Date(targetYear, targetMonth, 0, 23, 59, 59);

      const orders = await prisma.order.findMany({
        where: {
          createdAt: { gte: startDate, lte: endDate },
          status: { notIn: ["CANCELLED"] },
        },
        include: {
          user: { select: { fullName: true, email: true } },
          dealer: true,
          items: { include: { product: { include: { category: true } } } },
        },
      });

      const byDealer = {};
      orders.forEach((o) => {
        const key = o.dealerId ? o.dealer?.name || "Bayi#" + o.dealerId : "Bireysel";
        if (!byDealer[key]) {
          byDealer[key] = {
            dealerName: key,
            totalSales: 0,
            orders: [],
            quotaPassed: false,
          };
        }
        byDealer[key].totalSales += o.totalPrice;
        byDealer[key].orders.push(o);
      });

      Object.values(byDealer).forEach((d) => {
        const dealer = orders.find((o) => o.dealer?.name === d.dealerName)?.dealer;
        d.quotaPassed = dealer ? d.totalSales >= dealer.salesQuota : false;
      });

      const format = req.query.format || "json";
      if (format === "pdf") return sendSalesPdf(res, Object.values(byDealer), targetMonth, targetYear);
      if (format === "excel") {
        if (!ExcelJS) return res.status(503).json({ error: "ExcelJS modülü yüklü değil. npm install exceljs" });
        return sendSalesExcel(res, Object.values(byDealer), targetMonth, targetYear);
      }
      res.json({ month: targetMonth, year: targetYear, byDealer: Object.values(byDealer) });
    } catch (e) {
      console.error("Sales report error:", e);
      res.status(500).json({ error: "Satış raporu alınamadı." });
    }
  }
);

// GET /reports/products - Ürün Liste Raporu (kategori, fiyat, adet)
router.get(
  "/products",
  authenticateToken,
  requireRole("FactoryManager", "Accounting", "Dealer"),
  async (req, res) => {
    try {
      const products = await prisma.product.findMany({
        include: { category: true },
        orderBy: [{ category: { name: "asc" } }, { name: "asc" }],
      });
      const format = req.query.format || "json";
      if (format === "pdf") return sendProductListPdf(res, products);
      if (format === "excel") {
        if (!ExcelJS) return res.status(503).json({ error: "ExcelJS modülü yüklü değil. npm install exceljs" });
        return sendProductListExcel(res, products);
      }
      res.json(products);
    } catch (e) {
      res.status(500).json({ error: "Ürün raporu alınamadı." });
    }
  }
);

// GET /reports/expense-categories - Gider kategorileri
router.get(
  "/expense-categories",
  authenticateToken,
  requireRole("FactoryManager", "Accounting"),
  async (req, res) => {
    try {
      const categories = await prisma.expenseCategory.findMany();
      res.json(categories);
    } catch (e) {
      res.status(500).json({ error: "Kategoriler yüklenemedi." });
    }
  }
);

// POST /reports/expenses - Gider ekleme
router.post(
  "/expenses",
  authenticateToken,
  requireRole("FactoryManager", "Accounting"),
  async (req, res) => {
    try {
      const { categoryId, amount, description } = req.body;
      if (!categoryId || !amount || amount <= 0) {
        return res.status(400).json({ error: "Kategori ve tutar gerekli." });
      }
      const expense = await prisma.expense.create({
        data: {
          categoryId: parseInt(categoryId),
          amount: parseFloat(amount),
          description: description || null,
        },
        include: { category: true },
      });
      res.status(201).json(expense);
    } catch (e) {
      res.status(500).json({ error: "Gider eklenemedi." });
    }
  }
);

// GET /reports/expenses - Gider Raporu
router.get(
  "/expenses",
  authenticateToken,
  requireRole("FactoryManager", "Accounting"),
  async (req, res) => {
    try {
      const { month, year } = req.query;
      const d = new Date();
      const targetMonth = month ? parseInt(month) : d.getMonth() + 1;
      const targetYear = year ? parseInt(year) : d.getFullYear();

      const startDate = new Date(targetYear, targetMonth - 1, 1);
      const endDate = new Date(targetYear, targetMonth, 0, 23, 59, 59);

      const expenses = await prisma.expense.findMany({
        where: { date: { gte: startDate, lte: endDate } },
        include: { category: true },
        orderBy: [{ category: { name: "asc" } }, { date: "desc" }],
      });

      const byCategory = {};
      expenses.forEach((e) => {
        const key = e.category.name;
        if (!byCategory[key]) byCategory[key] = { category: key, total: 0, items: [] };
        byCategory[key].total += e.amount;
        byCategory[key].items.push(e);
      });

      const format = req.query.format || "json";
      if (format === "pdf") return sendExpensePdf(res, Object.values(byCategory), targetMonth, targetYear);
      if (format === "excel") {
        if (!ExcelJS) return res.status(503).json({ error: "ExcelJS modülü yüklü değil. npm install exceljs" });
        return sendExpenseExcel(res, Object.values(byCategory), targetMonth, targetYear);
      }
      res.json({ month: targetMonth, year: targetYear, byCategory: Object.values(byCategory) });
    } catch (e) {
      res.status(500).json({ error: "Gider raporu alınamadı." });
    }
  }
);

// --- PDF Helpers ---
async function sendStockPdf(res, products) {
  const doc = new jsPDF();
  doc.setFontSize(16);
  doc.text("EVOSANCOM - Stok Takip Raporu", 14, 20);
  doc.setFontSize(10);
  doc.text("Tarih: " + new Date().toLocaleDateString("tr-TR"), 14, 28);

  autoTable(doc, {
    startY: 35,
    head: [["Kategori", "Ürün", "Stok", "Birim Fiyat"]],
    body: products.map((p) => [
      p.category?.name || "-",
      p.name,
      p.stock.toString(),
      p.basePrice.toLocaleString("tr-TR") + " TL",
    ]),
  });
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", "attachment; filename=stok-raporu.pdf");
  res.send(Buffer.from(doc.output("arraybuffer")));
}

async function sendSalesPdf(res, byDealer, month, year) {
  const doc = new jsPDF();
  doc.setFontSize(16);
  doc.text("EVOSANCOM - Satış Takip Raporu", 14, 20);
  doc.setFontSize(10);
  doc.text(`${month}/${year}`, 14, 28);

  autoTable(doc, {
    startY: 35,
    head: [["Bayi/Müşteri", "Toplam Satış (TL)", "Kota Geçti"]],
    body: byDealer.map((d) => [
      d.dealerName,
      d.totalSales.toLocaleString("tr-TR"),
      d.quotaPassed ? "Evet" : "Hayır",
    ]),
  });
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename=satis-raporu-${year}-${month}.pdf`);
  res.send(Buffer.from(doc.output("arraybuffer")));
}

async function sendProductListPdf(res, products) {
  const doc = new jsPDF();
  doc.setFontSize(16);
  doc.text("EVOSANCOM - Ürün Liste Raporu", 14, 20);

  autoTable(doc, {
    startY: 28,
    head: [["Kategori", "Ürün", "Fiyat (TL)", "Stok"]],
    body: products.map((p) => [
      p.category?.name || "-",
      p.name,
      p.basePrice.toLocaleString("tr-TR"),
      p.stock.toString(),
    ]),
  });
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", "attachment; filename=urun-listesi.pdf");
  res.send(Buffer.from(doc.output("arraybuffer")));
}

async function sendExpensePdf(res, byCategory, month, year) {
  const doc = new jsPDF();
  doc.setFontSize(16);
  doc.text("EVOSANCOM - Gider Raporu", 14, 20);
  doc.setFontSize(10);
  doc.text(`${month}/${year}`, 14, 28);

  autoTable(doc, {
    startY: 35,
    head: [["Kategori", "Toplam (TL)"]],
    body: byCategory.map((c) => [c.category, c.total.toLocaleString("tr-TR")]),
  });
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename=gider-raporu-${year}-${month}.pdf`);
  res.send(Buffer.from(doc.output("arraybuffer")));
}

// --- Excel Helpers ---
async function sendStockExcel(res, products) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Stok");
  ws.columns = [
    { header: "Kategori", key: "category", width: 25 },
    { header: "Ürün", key: "name", width: 30 },
    { header: "Stok", key: "stock", width: 10 },
    { header: "Birim Fiyat", key: "price", width: 15 },
  ];
  products.forEach((p) => ws.addRow({ category: p.category?.name, name: p.name, stock: p.stock, price: p.basePrice }));
  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.setHeader("Content-Disposition", "attachment; filename=stok-raporu.xlsx");
  await wb.xlsx.write(res);
  res.end();
}

async function sendSalesExcel(res, byDealer, month, year) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Satış");
  ws.columns = [
    { header: "Bayi/Müşteri", key: "dealer", width: 30 },
    { header: "Toplam Satış", key: "total", width: 15 },
    { header: "Kota Geçti", key: "quota", width: 12 },
  ];
  byDealer.forEach((d) => ws.addRow({ dealer: d.dealerName, total: d.totalSales, quota: d.quotaPassed ? "Evet" : "Hayır" }));
  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.setHeader("Content-Disposition", `attachment; filename=satis-raporu-${year}-${month}.xlsx`);
  await wb.xlsx.write(res);
  res.end();
}

async function sendProductListExcel(res, products) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Ürünler");
  ws.columns = [
    { header: "Kategori", key: "category", width: 25 },
    { header: "Ürün", key: "name", width: 30 },
    { header: "Fiyat", key: "price", width: 15 },
    { header: "Stok", key: "stock", width: 10 },
  ];
  products.forEach((p) => ws.addRow({ category: p.category?.name, name: p.name, price: p.basePrice, stock: p.stock }));
  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.setHeader("Content-Disposition", "attachment; filename=urun-listesi.xlsx");
  await wb.xlsx.write(res);
  res.end();
}

async function sendExpenseExcel(res, byCategory, month, year) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Giderler");
  ws.columns = [
    { header: "Kategori", key: "category", width: 30 },
    { header: "Toplam (TL)", key: "total", width: 15 },
  ];
  byCategory.forEach((c) => ws.addRow({ category: c.category, total: c.total }));
  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.setHeader("Content-Disposition", `attachment; filename=gider-raporu-${year}-${month}.xlsx`);
  await wb.xlsx.write(res);
  res.end();
}

module.exports = router;

