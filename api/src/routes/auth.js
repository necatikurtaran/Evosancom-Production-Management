/**
 * EVOSANCOM - Auth Routes
 * Login, Register
 */
const express = require("express");
const jwt = require("jsonwebtoken");
const { PrismaClient } = require("@prisma/client");
const config = require("../../config");
const { hashPassword, verifyPassword } = require("../utils/crypto");
const { authenticateToken } = require("../middleware/auth");

const router = express.Router();
const prisma = new PrismaClient();

function isDatabaseConnectionError(err) {
  const msg = String(err && err.message ? err.message : err).toLowerCase();
  return (
    (err && err.name === "PrismaClientInitializationError") ||
    msg.includes("can't reach database server") ||
    msg.includes("can't connect") ||
    msg.includes("connection refused")
  );
}

// POST /auth/login (tam path: /api/auth/login)
router.post("/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: "E-posta ve şifre gerekli." });
    }
    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
      include: { role: true, dealer: true },
    });
    if (!user) {
      return res.status(401).json({ error: "Geçersiz e-posta veya şifre." });
    }
    const valid = await verifyPassword(password, user.password);
    if (!valid) {
      return res.status(401).json({ error: "Geçersiz e-posta veya şifre." });
    }
    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role.name },
      config.jwtSecret,
      { expiresIn: config.jwtExpiresIn }
    );
    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role.name,
        dealerId: user.dealerId,
        dealer: user.dealer,
      },
    });
  } catch (e) {
    console.error("Login error:", e);
    if (isDatabaseConnectionError(e)) {
      return res.status(503).json({ error: "Veritabanina baglanilamiyor. PostgreSQL calisiyor mu?" });
    }
    res.status(500).json({ error: "Giriş işlemi başarısız." });
  }
});

// POST /auth/register (müşteri kaydı)
router.post("/auth/register", async (req, res) => {
  try {
    const { email, password, fullName, phone } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: "E-posta ve şifre gerekli." });
    }
    const existing = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });
    if (existing) {
      return res.status(400).json({ error: "Bu e-posta adresi zaten kayıtlı." });
    }
    const customerRole = await prisma.role.findFirst({
      where: { name: "Customer" },
    });
    if (!customerRole) {
      return res.status(500).json({ error: "Sistem yapılandırma hatası." });
    }
    const hashed = await hashPassword(password);
    const user = await prisma.user.create({
      data: {
        email: email.toLowerCase().trim(),
        password: hashed,
        fullName: fullName || null,
        phone: phone || null,
        roleId: customerRole.id,
      },
      include: { role: true },
    });
    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role.name },
      config.jwtSecret,
      { expiresIn: config.jwtExpiresIn }
    );
    res.status(201).json({
      token,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role.name,
      },
    });
  } catch (e) {
    console.error("Register error:", e);
    if (isDatabaseConnectionError(e)) {
      return res.status(503).json({ error: "Veritabanina baglanilamiyor. PostgreSQL calisiyor mu?" });
    }
    res.status(500).json({ error: "Kayıt işlemi başarısız." });
  }
});

// GET /auth/me
router.get("/auth/me", authenticateToken, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      include: { role: true, dealer: true },
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        role: true,
        dealer: true,
      },
    });
    if (!user) {
      return res.status(404).json({ error: "Kullanıcı bulunamadı." });
    }
    res.json(user);
  } catch (e) {
    if (isDatabaseConnectionError(e)) {
      return res.status(503).json({ error: "Veritabanina baglanilamiyor. PostgreSQL calisiyor mu?" });
    }
    res.status(500).json({ error: "Bilgi alınamadı." });
  }
});

module.exports = router;
