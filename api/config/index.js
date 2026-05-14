/**
 * EVOSANCOM - Configuration Layer
 * Merkezi yapılandırma yönetimi
 */
require("dotenv").config();

module.exports = {
  env: process.env.NODE_ENV || "development",
  port: parseInt(process.env.PORT || "3001", 10),
  jwtSecret: process.env.JWT_SECRET || "evosancom-secret-key-change-in-production",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "30d",
  databaseUrl: process.env.DATABASE_URL,
  apiBaseUrl: process.env.API_BASE_URL || "http://localhost:3001",
  // Tahmini teslim süresi (gün) - üretim hattına göre
  defaultEstimatedDays: 14,
  // Fiyat hesaplama: hacim (mm³) / bu değer * kategori baz fiyatı
  priceDivisor: 1000000,
};


