/**
 * Free tier + Pro flag. Payment/auth live in a separate service — see store/licensing-integration.md.
 */

export const LIMITS = {
  maxSavedPlaylists: 2,
  maxCuesPerPlaylist: 6,
};

export const PRODUCT = {
  id: "unlimited_lifetime",
  priceEur: "12,99",
};

/** Override before app boot: window.__SOLIDCUE_CONFIG__ = { purchaseUrl, licenseVerifyUrl } */
function config() {
  return typeof window !== "undefined" && window.__SOLIDCUE_CONFIG__ ? window.__SOLIDCUE_CONFIG__ : {};
}

export function getPurchaseUrl() {
  return config().purchaseUrl || "https://buy.solidcue.app/checkout";
}

export function getLicenseVerifyUrl() {
  return config().licenseVerifyUrl || "";
}

const STORAGE_KEY = "solidcue-license";

let cached = loadLicense();

if (cached.pro && cached.source === "dev") {
  localStorage.removeItem(STORAGE_KEY);
  cached = loadLicense();
}

function loadLicense() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (raw && raw.pro === true) return normalizeLicense(raw);
  } catch {
    /* ignore */
  }
  return { pro: false, productId: null, source: null, updatedAt: null };
}

function normalizeLicense(raw) {
  return {
    pro: Boolean(raw.pro),
    productId: raw.productId || PRODUCT.id,
    source: raw.source || "unknown",
    updatedAt: raw.updatedAt || new Date().toISOString(),
    externalId: raw.externalId || null,
  };
}

function persistLicense(state) {
  cached = normalizeLicense(state);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(cached));
  window.dispatchEvent(new CustomEvent("solidcue-license-changed", { detail: cached }));
  return cached;
}

export function getLicense() {
  return { ...cached };
}

export function isPro() {
  if (cached.pro) return true;
  if (typeof location !== "undefined" && new URLSearchParams(location.search).get("pro") === "1") {
    return true;
  }
  return false;
}

/** Called by payment bridge / deep link after successful purchase. */
export function applyExternalLicense(payload) {
  if (!payload || payload.pro !== true) {
    throw new Error("invalid_license");
  }
  return persistLicense({
    pro: true,
    productId: payload.productId || PRODUCT.id,
    source: payload.source || "external",
    updatedAt: payload.updatedAt || new Date().toISOString(),
    externalId: payload.externalId || payload.userId || null,
  });
}

export function clearLicenseForTests() {
  if (typeof location !== "undefined" && location.hostname === "localhost") {
    localStorage.removeItem(STORAGE_KEY);
    cached = loadLicense();
  }
}

export async function refreshLicenseFromServer(token) {
  const base = getLicenseVerifyUrl();
  if (!base || !token) return getLicense();
  const url = new URL(base);
  url.searchParams.set("token", token);
  const res = await fetch(url.toString(), { credentials: "omit" });
  if (!res.ok) return getLicense();
  const data = await res.json();
  if (data?.pro) return applyExternalLicense({ ...data, source: "api" });
  return getLicense();
}

export function assertCanAddCues(currentCount, addCount) {
  if (isPro()) return;
  const max = LIMITS.maxCuesPerPlaylist;
  if (currentCount + addCount > max) {
    throw limitError("errorLimitCues", { max });
  }
}

export function assertCanSavePlaylist(savedCount, isOverwrite) {
  if (isPro()) return;
  if (!isOverwrite && savedCount >= LIMITS.maxSavedPlaylists) {
    throw limitError("errorLimitPlaylists", { max: LIMITS.maxSavedPlaylists });
  }
}

export function assertCanLoadPlaylist(trackCount) {
  if (isPro()) return;
  if (trackCount > LIMITS.maxCuesPerPlaylist) {
    throw limitError("errorLimitLoad", { max: LIMITS.maxCuesPerPlaylist });
  }
}

function limitError(code, vars) {
  const err = new Error(code);
  err.code = code;
  err.vars = vars;
  err.limit = true;
  return err;
}

export function openPurchaseFlow() {
  const url = new URL(getPurchaseUrl());
  url.searchParams.set("product", PRODUCT.id);
  url.searchParams.set("app", "solidcue");
  if (window.Capacitor?.getPlatform) {
    url.searchParams.set("platform", window.Capacitor.getPlatform());
  }
  window.open(url.toString(), "_blank", "noopener,noreferrer");
}

export function installLicenseBridge() {
  window.SolidCueLicense = {
    applyLicense: (payload) => applyExternalLicense(payload),
    refresh: (token) => refreshLicenseFromServer(token),
    isPro: () => isPro(),
    getLicense: () => getLicense(),
  };
}