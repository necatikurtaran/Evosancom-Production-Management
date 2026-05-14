/**
 * EVOSANCOM - Client-side Auth Helper
 */
const TOKEN_KEY = "evosan_token";
const USER_KEY = "evosan_user";

let memoryToken = null;
let memoryUserRaw = null;

function safeStorageGet(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeStorageSet(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // file:// veya iframe kısıtlarında localStorage engellenebiliyor.
  }
}

function safeStorageRemove(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

function parseParams(raw) {
  return new URLSearchParams((raw || "").replace(/^[#?]/, ""));
}

function seedAuthFromUrl() {
  const q = parseParams(window.location.search);
  const h = parseParams(window.location.hash);

  const token = h.get("__evosan_token") || q.get("__evosan_token");
  const userRaw = h.get("__evosan_user") || q.get("__evosan_user");

  if (token) setToken(token);
  if (userRaw) {
    try {
      setUser(JSON.parse(decodeURIComponent(userRaw)));
    } catch {
      // ignore malformed payload
    }
  }

  if (token || userRaw) {
    try {
      history.replaceState(null, "", window.location.pathname);
    } catch {
      // ignore
    }
  }
}

function getApiBase() {
  // Web'i ister `http://localhost:3001` üzerinden, ister başka bir porttan (örn. 8080) aç;
  // backend her zaman 3001'de çalıştığı varsayımıyla doğru API'ye bağlan.
  const origin = window.location.origin || "";
  if (origin.startsWith("http")) {
    try {
      const u = new URL(origin);
      if (u.hostname === "localhost" && (u.port === "" || u.port === "3001")) {
        return origin + "/api";
      }
      if (u.hostname === "127.0.0.1" && u.port === "3001") {
        return origin + "/api";
      }
    } catch {
      // ignore
    }
  }
  return "http://localhost:3001/api";
}
const API_BASE = getApiBase();
seedAuthFromUrl();

function getToken() {
  if (memoryToken) return memoryToken;
  const stored = safeStorageGet(TOKEN_KEY);
  if (stored) memoryToken = stored;
  return stored;
}

function setToken(token) {
  memoryToken = token || null;
  if (token) safeStorageSet(TOKEN_KEY, token);
}

function getUser() {
  if (memoryUserRaw) {
    try {
      return JSON.parse(memoryUserRaw);
    } catch {
      // ignore
    }
  }
  try {
    const raw = safeStorageGet(USER_KEY);
    if (!raw) return null;
    memoryUserRaw = raw;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function setUser(user) {
  const raw = JSON.stringify(user);
  memoryUserRaw = raw;
  safeStorageSet(USER_KEY, raw);
}

function logout() {
  memoryToken = null;
  memoryUserRaw = null;
  safeStorageRemove(TOKEN_KEY);
  safeStorageRemove(USER_KEY);
  window.location.href = "login.html";
}

function apiFetch(path, options = {}) {
  const token = getToken();
  const headers = { "Content-Type": "application/json", ...options.headers };
  if (token) headers["Authorization"] = "Bearer " + token;
  return fetch(API_BASE + path, { ...options, headers });
}

function requireAuth() {
  if (!getToken()) {
    window.location.href = "login.html";
    return false;
  }
  return true;
}
