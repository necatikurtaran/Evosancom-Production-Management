/**
 * EVOSANCOM - Web API + Static Server
 * Tek sunucuda API ve web uygulaması
 */
require("dotenv").config();
const express = require("express");
const path = require("path");
const cors = require("cors");
let helmet, morgan;
try { helmet = require("helmet"); } catch {}
try { morgan = require("morgan"); } catch {}

const config = require("../config");
const logger = require("./utils/logger");

const authRoutes = require("./routes/auth");
const productsRoutes = require("./routes/products");
const ordersRoutes = require("./routes/orders");
const reportsRoutes = require("./routes/reports");
const serviceRoutes = require("./routes/service");

const app = express();

// Not: Dashboard tarafında CDN (Chart.js, Google Fonts) kullanıyoruz.
// Helmet'in Content-Security-Policy başlığı bu CDN'leri engelleyebildiği için dev ortamında kapatıyoruz.
if (helmet) {
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: false,
    })
  );
}
app.use(cors({ origin: "*" }));
if (morgan) app.use(morgan("dev"));
app.use(express.json());

// API Routes - /api prefix
app.use("/api", authRoutes);
app.use("/api/products", productsRoutes);
app.use("/api/orders", ordersRoutes);
app.use("/api/reports", reportsRoutes);
app.use("/api/service", serviceRoutes);


// Health & root
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});
app.get("/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// Web - önce özel route'lar
const webPath = path.join(__dirname, "../../web");
app.get("/", (req, res) => res.sendFile(path.join(webPath, "login.html")));
app.get("/login.html", (req, res) => res.sendFile(path.join(webPath, "login.html")));
app.get("/dashboard.html", (req, res) => res.sendFile(path.join(webPath, "dashboard.html")));
app.use(express.static(webPath));

// API 404
app.use("/api", (req, res) => {
  res.status(404).json({ error: "Endpoint bulunamadı.", path: req.path });
});

// Web 404 - index.html'e yönlendir
app.use((req, res) => {
  res.status(404).sendFile(path.join(webPath, "login.html"));
});

app.use((err, req, res, next) => {
  logger.error("Unhandled error", { error: err.message });
  res.status(500).json({ error: "Sunucu hatası." });
});

const PORT = config.port;
app.listen(PORT, () => {
  logger.info(`EVOSANCOM: http://localhost:${PORT}`);
  logger.info(`  - Web: http://localhost:${PORT}/`);
  logger.info(`  - API: http://localhost:${PORT}/api/`);
});
