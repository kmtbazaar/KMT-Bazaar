import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

const productionWebOrigin =
  Platform.OS === "web" &&
  typeof window !== "undefined" &&
  window.location.protocol === "https:" &&
  /^(www\.)?kmtbazaar\.com$/i.test(window.location.hostname)
    ? window.location.origin
    : null;

const BASE =
  productionWebOrigin ||
  process.env.EXPO_PUBLIC_BACKEND_URL ||
  "https://kmtbazaar.com";

export const API = `${BASE}/api`;

const MAX_PRODUCT_IMAGE_SOURCE_BYTES = 10 * 1024 * 1024;
const MAX_PRODUCT_IMAGE_UPLOAD_BYTES = 250 * 1024;

const TOKEN_KEY = "kmt_token";
const USER_KEY = "kmt_user";

export const AUTH_SESSION_DAYS = 30;
export const WEB_SESSION_TIMEOUT_MS = AUTH_SESSION_DAYS * 24 * 60 * 60 * 1000;
export const WEB_SESSION_ACTIVITY_SYNC_DELAY_MS = 3 * 1000;
export const WEB_SESSION_REFRESH_INTERVAL_MS = 30 * 1000;
const WEB_LAST_ACTIVITY_KEY = "kmt_web_last_activity";
const WEB_SESSION_EXPIRED_KEY = "kmt_web_session_expired";
const WEB_SESSION_LOGGED_OUT_KEY = "kmt_web_session_logged_out";
const WEB_TAB_ID_KEY = "kmt_web_tab_id";

const WEB_TAB_CHANNEL_NAME = "kmt-bazaar-auth-tab-isolation-v1";
let authTabChannel: BroadcastChannel | null = null;
let authTabInstanceId: string | null = null;
let ensureAuthTabPromise: Promise<string | null> | null = null;
const verifiedAuthTabIds = new Set<string>();
const pendingAuthTabClaims = new Map<string, () => void>();

function createWebTabNonce(): string {
  const bytes = new Uint8Array(16);
  try {
    if (typeof window !== "undefined" && window.crypto?.getRandomValues) {
      window.crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
    }
  } catch {
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join("");
}

function getAuthTabInstanceId(): string {
  if (!authTabInstanceId) authTabInstanceId = createWebTabNonce();
  return authTabInstanceId;
}

function getAuthTabChannel(): BroadcastChannel | null {
  if (authTabChannel) return authTabChannel;
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") return null;

  try {
    const channel = new BroadcastChannel(WEB_TAB_CHANNEL_NAME);
    channel.onmessage = (event: MessageEvent) => {
      const message = event?.data;
      if (!message || message.instanceId === getAuthTabInstanceId()) return;

      if (message.type === "claim" && message.tabId === getWebTabId()) {
        channel.postMessage({
          type: "claimed",
          requestId: message.requestId,
          instanceId: getAuthTabInstanceId(),
        });
        return;
      }

      if (message.type === "claimed" && typeof message.requestId === "string") {
        pendingAuthTabClaims.get(message.requestId)?.();
      }
    };
    authTabChannel = channel;
    return channel;
  } catch {
    return null;
  }
}

/**
 * Chrome can copy sessionStorage when a tab is duplicated or opened with an
 * opener. Detect an already-active owner before using the tab ID as a cookie
 * selector; the newly opened tab receives a fresh selector and its own login.
 */
export function ensureUniqueWebTabId(): Promise<string | null> {
  if (Platform.OS !== "web" || typeof window === "undefined") return Promise.resolve(null);
  if (ensureAuthTabPromise) return ensureAuthTabPromise;

  ensureAuthTabPromise = (async () => {
    let tabId = getWebTabId();
    if (!tabId) return null;
    if (verifiedAuthTabIds.has(tabId)) return tabId;

    const channel = getAuthTabChannel();
    if (!channel) {
      verifiedAuthTabIds.add(tabId);
      return tabId;
    }

    let collisionDetected = false;
    const requestId = createWebTabNonce();
    await new Promise<void>((resolve) => {
      const timeout = setTimeout(resolve, 120);
      pendingAuthTabClaims.set(requestId, () => {
        collisionDetected = true;
        clearTimeout(timeout);
        resolve();
      });
      channel.postMessage({
        type: "claim",
        tabId,
        requestId,
        instanceId: getAuthTabInstanceId(),
      });
    });
    pendingAuthTabClaims.delete(requestId);

    if (collisionDetected) {
      tabId = createWebTabNonce();
      try {
        window.sessionStorage.setItem(WEB_TAB_ID_KEY, tabId);
        // A duplicated tab must not briefly display the opener's cached user.
        window.sessionStorage.removeItem(USER_KEY);
      } catch {
        return null;
      }
    }

    verifiedAuthTabIds.add(tabId);
    channel.postMessage({
      type: "register",
      tabId,
      instanceId: getAuthTabInstanceId(),
    });
    return tabId;
  })().catch((error) => {
    console.warn("[auth] Could not verify the browser tab session ID", error);
    return getWebTabId();
  });

  return ensureAuthTabPromise;
}


// A tab-scoped cookie selector: sessionStorage survives refreshes but is not shared
// by separately opened tabs. Never store this selector in localStorage.
export function getWebTabId(): string | null {
  if (Platform.OS !== "web" || typeof window === "undefined") return null;

  const isValidId = (value: string | null): value is string =>
    !!value && /^[a-f0-9]{32}$/.test(value);

  let sessionId: string | null = null;
  let legacyPersistentId: string | null = null;
  try { sessionId = window.sessionStorage.getItem(WEB_TAB_ID_KEY); } catch {}
  try { legacyPersistentId = window.localStorage.getItem(WEB_TAB_ID_KEY); } catch {}

  // The previous release copied one localStorage ID into every tab's sessionStorage.
  // Rotate that shared ID once; subsequent refreshes keep this tab's own selector.
  if (isValidId(sessionId) && sessionId !== legacyPersistentId) return sessionId;

  try {
    const bytes = new Uint8Array(16);
    if (window.crypto && typeof window.crypto.getRandomValues === "function") {
      window.crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
    }
    const tabId = Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join("");
    window.sessionStorage.setItem(WEB_TAB_ID_KEY, tabId);
    return tabId;
  } catch {
    return null;
  }
}
function webSessionStorageKey(key: string): string {
  const tabId = getWebTabId();
  return tabId ? `${key}_${tabId}` : key;
}

export function getWebSessionLastActivity(): number | null {
  if (Platform.OS !== "web" || typeof window === "undefined") return null;
  try {
    const value = Number(window.localStorage.getItem(webSessionStorageKey(WEB_LAST_ACTIVITY_KEY)));
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

export function recordWebSessionActivity(at = Date.now()): void {
  if (Platform.OS !== "web" || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(webSessionStorageKey(WEB_LAST_ACTIVITY_KEY), String(at));
  } catch {}
}

export function isWebSessionIdleExpired(at = Date.now()): boolean {
  const lastActivity = getWebSessionLastActivity();
  return lastActivity !== null && at - lastActivity >= WEB_SESSION_TIMEOUT_MS;
}

export function hasWebSessionExpiredNotice(): boolean {
  if (Platform.OS !== "web" || typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(webSessionStorageKey(WEB_SESSION_EXPIRED_KEY)) === "1";
  } catch {
    return false;
  }
}

export function hasWebSessionExplicitlyLoggedOut(): boolean {
  if (Platform.OS !== "web" || typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(webSessionStorageKey(WEB_SESSION_LOGGED_OUT_KEY)) === "1";
  } catch {
    return false;
  }
}

export function markWebSessionLoggedOut(): void {
  if (Platform.OS !== "web" || typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(webSessionStorageKey(WEB_LAST_ACTIVITY_KEY));
    window.localStorage.removeItem(webSessionStorageKey(WEB_SESSION_EXPIRED_KEY));
    window.localStorage.setItem(webSessionStorageKey(WEB_SESSION_LOGGED_OUT_KEY), "1");
  } catch {}
}

export function clearWebSessionLogoutFlag(): void {
  if (Platform.OS !== "web" || typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(webSessionStorageKey(WEB_SESSION_LOGGED_OUT_KEY));
  } catch {}
}

export function markWebSessionExpired(): void {
  if (Platform.OS !== "web" || typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(webSessionStorageKey(WEB_LAST_ACTIVITY_KEY));
    window.localStorage.removeItem(webSessionStorageKey(WEB_SESSION_LOGGED_OUT_KEY));
    window.localStorage.setItem(webSessionStorageKey(WEB_SESSION_EXPIRED_KEY), "1");
  } catch {}
}

export function clearWebSessionMarkers(): void {
  if (Platform.OS !== "web" || typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(webSessionStorageKey(WEB_LAST_ACTIVITY_KEY));
    window.localStorage.removeItem(webSessionStorageKey(WEB_SESSION_EXPIRED_KEY));
    window.localStorage.removeItem(webSessionStorageKey(WEB_SESSION_LOGGED_OUT_KEY));
  } catch {}
}

export function clearWebSessionExpiredNotice(): void {
  if (Platform.OS !== "web" || typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(webSessionStorageKey(WEB_SESSION_EXPIRED_KEY));
  } catch {}
}

export const PRODUCT_DELIVERY_STATE = "Jharkhand";
export const PRODUCT_DELIVERY_PINCODE = "815352";

export function normalizeProductDeliveryAddress(address: any) {
  if (!address || typeof address !== "object") return address;
  return { ...address, state: PRODUCT_DELIVERY_STATE, pincode: PRODUCT_DELIVERY_PINCODE };
}

export function isProductDeliveryAvailableAtPincode(pincode: unknown): boolean {
  return String(pincode ?? "").replace(/\D/g, "") === PRODUCT_DELIVERY_PINCODE;
}

export type UserRole = "customer" | "vendor" | "delivery" | "admin";
export type VendorType = "store" | "service";
export type ServiceType = "holiday" | "car_rental" | "premium_decorator" | "photography" | "daily_service";

export interface User {
  id: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  role: UserRole;
  avatar?: string | null;
  vendor_type?: VendorType | null;
  service_type?: ServiceType | null;
}

// Browser sessions use an HttpOnly server cookie. Browser token storage is read
// only to migrate sessions created by older app versions; new web logins never
// persist bearer tokens in localStorage or sessionStorage.
function readWebStoredValue(key: string): string | null {
  // Prefer this tab's legacy value before any old browser-wide value.
  try {
    const tabValue = window.sessionStorage.getItem(key);
    if (tabValue !== null) return tabValue;
  } catch {}
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function removeWebStoredValue(key: string): void {
  try { window.localStorage.removeItem(key); } catch {}
  try { window.sessionStorage.removeItem(key); } catch {}
}

export async function clearLegacyToken() {
  if (Platform.OS === "web") {
    removeWebStoredValue(TOKEN_KEY);
    return;
  }
  await AsyncStorage.removeItem(TOKEN_KEY);
}

export async function setToken(token: string | null | undefined) {
  if (Platform.OS === "web") {
    // Web auth is supplied by the HttpOnly cookie, never by a JS-readable token.
    removeWebStoredValue(TOKEN_KEY);
    return;
  }
  if (token) {
    await AsyncStorage.setItem(TOKEN_KEY, token);
  } else {
    await AsyncStorage.removeItem(TOKEN_KEY);
  }
}

export async function getToken() {
  if (Platform.OS === "web") {
    return readWebStoredValue(TOKEN_KEY);
  }
  return await AsyncStorage.getItem(TOKEN_KEY);
}

export async function clearAuth() {
  if (Platform.OS === "web") {
    removeWebStoredValue(TOKEN_KEY);
    removeWebStoredValue(USER_KEY);
  } else {
    await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY]);
  }
}

export async function setUser(u: User) {
  const data = JSON.stringify(u);
  if (Platform.OS === "web") {
    try {
      // This is only a display cache, not proof that the user is authenticated.
      window.sessionStorage.setItem(USER_KEY, data);
    } catch {}
  } else {
    await AsyncStorage.setItem(USER_KEY, data);
  }
}

export async function getUser() {
  try {
    // A user display cache must never bleed from another browser tab.
    const v = Platform.OS === "web"
      ? window.sessionStorage.getItem(USER_KEY)
      : await AsyncStorage.getItem(USER_KEY);

    if (!v || v === "undefined" || v === "null") return null;
    return JSON.parse(v);
  } catch {
    return null;
  }
}

// Robust API Fetch Handler
export async function apiFetch<T = any>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = await getToken();
  if (Platform.OS === "web") await ensureUniqueWebTabId();

  const headers: any = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  // In browsers the legacy JWT is sent only for its one-time migration.
  // Normal web requests rely exclusively on the HttpOnly cookie.
  if (token && (Platform.OS !== "web" || path.endsWith("/auth/session/migrate"))) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (Platform.OS === "web") {
    headers["X-KMT-Auth-Mode"] = "cookie";
    const tabId = getWebTabId();
    if (tabId) headers["X-KMT-Tab-Id"] = tabId;
  }

  const cleanPath = path.startsWith("/") ? path : `/${path}`;

  const url = `${API}${cleanPath}`;

  console.log("API Request:", url);

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: Platform.OS === "web" ? "include" : "same-origin",
  });

  if (!res.ok) {
    let errorMsg = `HTTP ${res.status}`;

    try {
      const errText = await res.text();
      const errJson = errText ? JSON.parse(errText) : null;

      errorMsg =
        (errJson && (errJson.detail || errJson.message)) ||
        errorMsg;
    } catch {}

    const error = new Error(
      typeof errorMsg === "string"
        ? errorMsg
        : JSON.stringify(errorMsg)
    ) as Error & { status?: number };
    error.status = res.status;
    throw error;
  }

  if (res.status === 204) {
    return {} as T;
  }

  const text = await res.text();

  let json: any = null;

  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }

  return json as T;
}

/**
 * Run an individual API request with a bounded wait time. This is used for
 * product creation so an unresponsive API cannot leave the vendor form
 * permanently showing its saving spinner.
 */
export async function apiFetchWithTimeout<T = any>(
  path: string,
  options: RequestInit = {},
  timeoutMs = 45000
): Promise<T> {
  const controller = new AbortController();
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    return await apiFetch<T>(path, { ...options, signal: controller.signal });
  } catch (error: any) {
    if (timedOut) {
      throw new Error(
        "The server did not respond within 45 seconds. The save status is unknown; refresh the product list before trying again."
      );
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

export async function uploadImageAsset(
  asset: {
    uri: string;
    fileName?: string | null;
    mimeType?: string | null;
    file?: any;
    fileSize?: number | null;
  },
  purpose?: "product" | "general"
): Promise<string> {
  if (purpose === "product" && Number(asset.fileSize || 0) > MAX_PRODUCT_IMAGE_SOURCE_BYTES) {
    throw new Error("Each product photo must be 10 MB or smaller.");
  }

  const token = await getToken();
  if (Platform.OS === "web") await ensureUniqueWebTabId();
  const formData = new FormData();

  if (Platform.OS === "web") {
    let webFile = asset.file;

    if (!webFile) {
      const blob = await (await fetch(asset.uri)).blob();
      const name = asset.fileName || `image-${Date.now()}.jpg`;
      webFile = new File([blob], name, {
        type: asset.mimeType || blob.type || "image/jpeg",
      });
    }

    if (purpose === "product" && Number(webFile?.size || 0) > MAX_PRODUCT_IMAGE_UPLOAD_BYTES) {
      throw new Error("Product photo compression did not finish below 250 KB. Please select the photo again; the original file has not been uploaded.");
    }

    formData.append("file", webFile);
  } else {
    formData.append("file", {
      uri: asset.uri,
      name: asset.fileName || `image-${Date.now()}.jpg`,
      type: asset.mimeType || "image/jpeg",
    } as any);
  }

  const uploadHeaders: Record<string, string> =
    token && Platform.OS !== "web"
      ? { Authorization: `Bearer ${token}` }
      : {};

  if (Platform.OS === "web") {
    uploadHeaders["X-KMT-Auth-Mode"] = "cookie";
    const tabId = getWebTabId();
    if (tabId) uploadHeaders["X-KMT-Tab-Id"] = tabId;
  }
  if (purpose === "product") {
    uploadHeaders["X-KMT-Image-Purpose"] = "product";
  }

  const response = await fetch(`${API}/uploads/image`, {
    method: "POST",
    headers: uploadHeaders,
    body: formData,
    credentials: Platform.OS === "web" ? "include" : "same-origin",
  });

  const text = await response.text();
  let data: any = null;

  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }

  if (!response.ok) {
    throw new Error(
      data?.detail || data?.message || `Image upload failed (HTTP ${response.status})`
    );
  }

  if (!data?.url) {
    throw new Error("Image upload succeeded but no URL was returned.");
  }

  return data.url;
}


export type GoogleLoginResult =
  | { signup_required: true; email: string; name: string }
  | { signup_required: false; token: string | null; user: User };

export const api = {
  googleConfig: () =>
    apiFetch<{ configured: boolean; client_id: string | null }>("/auth/google/config"),

  googleLogin: (credential: string) =>
    apiFetch<GoogleLoginResult>("/auth/google", {
      method: "POST",
      body: JSON.stringify({ credential }),
    }),

  checkIdentifier: (identifier: string) =>
    apiFetch<{ exists: boolean }>("/auth/check-identifier", {
      method: "POST",
      body: JSON.stringify({ identifier }),
    }),

  login: (identifier: string, password: string) =>
    apiFetch<{ token: string | null; user: User }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({
        identifier,
        password,
      }),
    }),

  requestEmailLoginOtp: (email: string, password: string) =>
    apiFetch<{ sent: boolean; email: string; expires_in_minutes: number }>("/auth/email-login/request", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),

  verifyEmailLoginOtp: (email: string, otp: string) =>
    apiFetch<{ token: string | null; user: User }>("/auth/email-login/verify", {
      method: "POST",
      body: JSON.stringify({ email, otp }),
    }),

  requestEmailSignupOtp: (data: {
    name: string;
    email: string;
    phone?: string;
    password: string;
    role?: string;
    vendor_type?: VendorType;
    service_type?: ServiceType;
  }) =>
    apiFetch<{ sent: boolean; email: string; expires_in_minutes: number }>("/auth/email-signup/request", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  verifyEmailSignupOtp: (email: string, otp: string) =>
    apiFetch<{ token: string | null; user: User }>("/auth/email-signup/verify", {
      method: "POST",
      body: JSON.stringify({ email, otp }),
    }),

  register: (
    data: {
      name: string;
      email: string;
      phone?: string;
      password: string;
      role?: string;
      vendor_type?: VendorType;
      service_type?: ServiceType;
    }
  ) =>
    apiFetch<{ token: string | null; user: User }>("/auth/register", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  otpRequest: (phone: string) =>
    apiFetch("/auth/otp/request", {
      method: "POST",
      body: JSON.stringify({ phone }),
    }),

  otpVerify: (
    phone: string,
    otp: string,
    name?: string
  ) =>
    apiFetch<{ token: string | null; user: User }>("/auth/otp/verify", {
      method: "POST",
      body: JSON.stringify({
        phone,
        otp,
        name,
      }),
    }),

  forgotPassword: (email: string) =>
    apiFetch<{
      success: boolean;
      message: string;
      debug_otp?: string;
      expires_in_minutes?: number;
    }>("/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),

  verifyResetOtp: (
    email: string,
    otp: string
  ) =>
    apiFetch<{
      success: boolean;
      message: string;
    }>("/auth/verify-reset-otp", {
      method: "POST",
      body: JSON.stringify({
        email,
        otp,
      }),
    }),

  resetPassword: (
    email: string,
    otp: string,
    new_password: string
  ) =>
    apiFetch<{
      success: boolean;
      message: string;
    }>("/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({
        email,
        otp,
        new_password,
      }),
    }),

  me: () => apiFetch<User>("/auth/me"),

  // Extend the browser session only while the user is actively using the site.
  refreshWebSession: () =>
    apiFetch<{ ok: boolean; expires_in_seconds: number }>("/auth/session/refresh", {
      method: "POST",
      body: JSON.stringify({}),
    }),

  // Convert a pre-cookie browser JWT into a fresh HttpOnly cookie once.
  migrateSession: () => apiFetch<User>("/auth/session/migrate", {
    method: "POST",
  }),

  logoutSession: () => apiFetch<{ ok: boolean }>("/auth/logout", {
    method: "POST",
  }),

  categories: () =>
    apiFetch<any[]>("/categories"),

  itemCategories: (categoryId?: string, storeId?: string) =>
    apiFetch<any[]>(
      storeId
        ? `/item-categories?store_id=${encodeURIComponent(storeId)}`
        : categoryId
          ? `/item-categories?category_id=${encodeURIComponent(categoryId)}`
          : "/item-categories"
    ),

  karmatarWeather: () =>
    apiFetch<{ configured: boolean; source?: string | null; is_day?: boolean; is_raining?: boolean; temperature_c?: number; condition?: string; last_updated?: string | null }>("/weather/karmatar"),

  banners: () =>
    apiFetch<any[]>("/banners"),

  stores: () =>
    apiFetch<any[]>("/stores"),

  serviceTypes: () => apiFetch<any[]>("/service-types"),
  holidayBanner: () => apiFetch<any>("/holiday/banner"),
  carRentalBanners: () => apiFetch<any[]>("/car-rental/banners"),
  serviceCatalog: (type: string) => apiFetch<any[]>(`/services/catalog/${encodeURIComponent(type)}`),
  photographyShowcase: () => apiFetch<any>("/services/photography/showcase"),
  serviceDetail: (type: string, id: string) => apiFetch<any>(`/services/catalog/${encodeURIComponent(type)}/${encodeURIComponent(id)}`),
  serviceBookings: () => apiFetch<any[]>("/service-bookings"),
  serviceCart: () => apiFetch<any>("/service-cart"),
  serviceCartAdd: (data: any) => apiFetch<any>("/service-cart/add", { method: "POST", body: JSON.stringify(data) }),
  serviceCartClear: () => apiFetch("/service-cart/clear", { method: "DELETE" }),
  serviceCartCheckout: () => apiFetch<any>("/service-cart/checkout", { method: "POST" }),
  serviceCartCustomer: (data: any) => apiFetch<any>("/service-cart/customer", { method: "POST", body: JSON.stringify(data) }),
  serviceCartPay: (data: any) => apiFetch<any>("/service-cart/pay", { method: "POST", body: JSON.stringify(data) }),

  serviceBooking: (id: string) => apiFetch<any>(`/service-bookings/${encodeURIComponent(id)}`),
  createServiceBooking: (data: any) => apiFetch<any>("/service-bookings", { method: "POST", body: JSON.stringify(data) }),
  updateServiceBooking: (id: string, status: string) => apiFetch<any>(`/service-bookings/${encodeURIComponent(id)}/status`, { method: "POST", body: JSON.stringify({ status }) }),
  vendorServices: () =>
    apiFetch<any[]>("/vendor-services"),

  vendorService: (id: string) =>
    apiFetch<any>(`/vendor-services/${encodeURIComponent(id)}`),

  products: (
  params: {
    category?: string;
    q?: string;
    trending?: boolean;
    store_id?: string;
    item_category?: string;
    item_category_id?: string;
    limit?: number;
  } = {}
) => {
  const qs = new URLSearchParams();

  if (params.category) {
    qs.set("category", params.category);
  }

  if (params.q) {
    qs.set("q", params.q);
  }

  if (params.trending) {
    qs.set("trending", "true");
  }

  if (params.store_id) {
    qs.set("store_id", params.store_id);
  }

  if (params.item_category) {
    qs.set("item_category", params.item_category);
  }

  if (params.item_category_id) {
    qs.set("item_category_id", params.item_category_id);
  }

  if (params.limit) {
    qs.set("limit", String(params.limit));
  }

  const query = qs.toString();

  return apiFetch<any[]>(
    query ? `/products?${query}` : "/products"
  );
},
  product: (id: string) =>
    apiFetch<any>(`/products/${id}`),

  cart: () =>
    apiFetch<any>("/cart"),

  cartDeliveryEstimate: () =>
    apiFetch<any>("/cart/delivery-estimate"),

  cartAdd: (
    product_id: string,
    quantity = 1,
    variant?: string | null,
    color?: string | null
  ) =>
    apiFetch("/cart/add", {
      method: "POST",
      body: JSON.stringify({
        product_id,
        quantity,
        ...(variant ? { variant } : {}),
        ...(color ? { color } : {}),
      }),
    }),

  cartUpdate: (
    product_id: string,
    quantity: number,
    variant?: string | null,
    color?: string | null
  ) =>
    apiFetch("/cart/update", {
      method: "POST",
      body: JSON.stringify({
        product_id,
        quantity,
        ...(variant ? { variant } : {}),
        ...(color ? { color } : {}),
      }),
    }),

  cartClear: () =>
    apiFetch("/cart/clear", {
      method: "DELETE",
    }),

  reverseGeocode: (latitude: number, longitude: number) =>
    apiFetch<any>(`/geo/reverse?latitude=${encodeURIComponent(latitude)}&longitude=${encodeURIComponent(longitude)}`),

  addresses: () =>
    apiFetch<any[]>("/addresses").then((items) => (items || []).map(normalizeProductDeliveryAddress)),

  createAddress: (data: any) =>
    apiFetch<any>("/addresses", {
      method: "POST",
      body: JSON.stringify({ ...data, state: PRODUCT_DELIVERY_STATE, pincode: PRODUCT_DELIVERY_PINCODE }),
    }).then(normalizeProductDeliveryAddress),

  updateAddress: (
    id: string,
    data: any
  ) =>
    apiFetch(
      `/addresses/${encodeURIComponent(id)}`,
      {
        method: "PUT",
        body: JSON.stringify({ ...data, state: PRODUCT_DELIVERY_STATE, pincode: PRODUCT_DELIVERY_PINCODE }),
      }
    ).then(normalizeProductDeliveryAddress),

  deleteAddress: (id: string) =>
    apiFetch(
      `/addresses/${encodeURIComponent(id)}`,
      {
        method: "DELETE",
      }
    ),

  checkout: (
    data: {
      address_id: string;
      payment_method: string;
      notes?: string;
      delivery_time_minutes?: number;
    }
  ) =>
    apiFetch<any>("/orders/checkout", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  orders: () =>
    apiFetch<any[]>("/orders"),

  order: (id: string) =>
    apiFetch<any>(`/orders/${encodeURIComponent(id)}`),

  orderInvoiceToken: (id: string) =>
    apiFetch<{ token: string }>(`/orders/${encodeURIComponent(id)}/invoice-token`),

  supportRequests: () =>
    apiFetch<any[]>("/support/requests"),

  createOrderSupportRequest: (orderId: string, data: { request_type: "return" | "refund"; reason: string; details?: string }) =>
    apiFetch<any>(`/orders/${encodeURIComponent(orderId)}/support-requests`, {
      method: "POST",
      body: JSON.stringify(data),
    }),

  updateCustomerLocation: (
    orderId: string,
    latitude: number,
    longitude: number,
    accuracy?: number
  ) =>
    apiFetch("/orders/" + encodeURIComponent(orderId) + "/customer-location", {
      method: "POST",
      body: JSON.stringify({ latitude, longitude, accuracy }),
    }),

  notifications: () =>
    apiFetch<any[]>("/notifications"),

  unreadCount: () =>
    apiFetch<{ count: number }>(
      "/notifications/unread-count"
    ),

  markNotifRead: (id: string) =>
    apiFetch(`/notifications/${id}/read`, {
      method: "POST",
    }),

  pushConfig: () =>
    apiFetch<{
      web_push_enabled: boolean;
      web_vapid_public_key?: string | null;
      expo_push_enabled: boolean;
    }>("/notifications/push-config"),

  registerPushSubscription: (payload: {
    platform: "web" | "expo";
    token?: string;
    subscription?: Record<string, any>;
  }) =>
    apiFetch<{ ok: boolean; id: string; platform: "web" | "expo" }>(
      "/notifications/push-subscriptions",
      { method: "POST", body: JSON.stringify(payload) }
    ),

  unregisterPushSubscription: (subscriptionId: string) =>
    apiFetch<{ ok: boolean }>("/notifications/push-subscriptions/unregister", {
      method: "POST",
      body: JSON.stringify({ subscription_id: subscriptionId }),
    }),
};