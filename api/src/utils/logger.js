/**
 * EVOSANCOM - Logging Layer
 * Uygulama log yönetimi
 */
const config = require("../../config");

const isDev = config.env === "development";

function log(level, message, meta = {}) {
  const timestamp = new Date().toISOString();
  const logEntry = { timestamp, level, message, ...meta };
  if (isDev) {
    console.log(`[${timestamp}] ${level}: ${message}`, Object.keys(meta).length ? meta : "");
  } else {
    console.log(JSON.stringify(logEntry));
  }
}

module.exports = {
  info: (msg, meta) => log("INFO", msg, meta),
  warn: (msg, meta) => log("WARN", msg, meta),
  error: (msg, meta) => log("ERROR", msg, meta),
};


