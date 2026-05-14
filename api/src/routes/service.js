/**
 * EVOSANCOM - Technical Service Routes
 * Arıza formu, servis takibi
 */
const express = require("express");
const { PrismaClient } = require("@prisma/client");
const { authenticateToken } = require("../middleware/auth");
const { requireRole } = require("../middleware/roleCheck");

const router = express.Router();
const prisma = new PrismaClient();

function generateTicketNumber() {
  return "SRV-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6).toUpperCase();
}

// GET /service/tickets - Servis talepleri listesi
router.get(
  "/tickets",
  authenticateToken,
  async (req, res) => {
    try {
      const where = {};
      if (req.user.role === "Customer" || req.user.role === "Dealer") {
        where.userId = req.user.id;
      }
      const tickets = await prisma.serviceTicket.findMany({
        where,
        include: { user: { select: { fullName: true, email: true } } },
        orderBy: { id: "desc" },
      });
      res.json(tickets);
    } catch (e) {
      res.status(500).json({ error: "Servis talepleri yüklenemedi." });
    }
  }
);

// POST /service/tickets - Yeni arıza formu (müşteri/bayi)
router.post(
  "/tickets",
  authenticateToken,
  async (req, res) => {
    try {
      const { productModel, serialNumber, description } = req.body;
      if (!productModel || !description) {
        return res.status(400).json({ error: "Model ve arıza açıklaması gerekli." });
      }
      const ticketNumber = generateTicketNumber();
      const ticket = await prisma.serviceTicket.create({
        data: {
          ticketNumber,
          userId: req.user.id,
          productModel,
          serialNumber: serialNumber || null,
          description,
          status: "PENDING",
        },
      });
      res.status(201).json({ ticketId: ticket.id, ticketNumber: ticket.ticketNumber });
    } catch (e) {
      res.status(500).json({ error: "Servis talebi oluşturulamadı." });
    }
  }
);

// PATCH /service/tickets/:id/status - Teknik servis: durum güncelle
router.patch(
  "/tickets/:id/status",
  authenticateToken,
  requireRole("TechnicalService", "FactoryManager"),
  async (req, res) => {
    try {
      const { status } = req.body;
      const validStatuses = ["PENDING", "PICKUP", "IN_REPAIR", "REPAIRED", "UNREPAIRABLE", "SHIPPED", "COMPLETED"];
      if (!validStatuses.includes(status)) {
        return res.status(400).json({ error: "Geçersiz durum." });
      }
      const ticket = await prisma.serviceTicket.update({
        where: { id: parseInt(req.params.id) },
        data: { status },
      });
      res.json(ticket);
    } catch (e) {
      res.status(500).json({ error: "Durum güncellenemedi." });
    }
  }
);

// POST /service/tickets/:id/accept - Barkod ile ürün kabulü (Teknik Servis)
router.post(
  "/tickets/:id/accept",
  authenticateToken,
  requireRole("TechnicalService", "FactoryManager"),
  async (req, res) => {
    try {
      const ticket = await prisma.serviceTicket.update({
        where: { id: parseInt(req.params.id) },
        data: { status: "PICKUP" },
      });
      res.json({ success: true, ticket });
    } catch (e) {
      res.status(500).json({ error: "Kabul işlemi başarısız." });
    }
  }
);

module.exports = router;


