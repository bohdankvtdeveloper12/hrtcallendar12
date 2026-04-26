import {
  notifyAuthSessionInvalidated,
  notifyAuthSessionUpdated,
} from "@/app/lib/authSessionBridge";
import {
  clearAuthSession,
  loadAuthSession,
  saveAuthSession,
} from "@/app/lib/secureAuthStore";

const TRAILING_SLASH = /\/+$/;

/** Never log auth traffic in release bundles (tokens + PII). */
const AUTH_DEBUG = __DEV__;

function authDebug(label: string, payload?: Record<string, unknown>) {
  if (!AUTH_DEBUG) return;
  if (payload) {
    console.log(`[authApi] ${label}`, payload);
  } else {
    console.log(`[authApi] ${label}`);
  }
}

export function getAuthApiBaseUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL?.trim();
  const base = (fromEnv && fromEnv.length > 0 ? fromEnv : "http://localhost:3000/api").replace(
    TRAILING_SLASH,
    "",
  );
  // Release builds must talk TLS-only (ATS / user data in transit).
  if (!__DEV__ && /^http:\/\//i.test(base)) {
    const looksUnset = /localhost|127\.0\.0\.1/i.test(base);
    throw new Error(
      looksUnset
        ? "EXPO_PUBLIC_API_URL must use https:// in release builds. The bundle is still using the default http://localhost… URL, which means EXPO_PUBLIC_API_URL was not set when this build was produced (e.g. add it to eas.json env for your profile or EAS project environment variables), then rebuild."
        : "EXPO_PUBLIC_API_URL must use https:// in release builds. Plain HTTP is blocked for production.",
    );
  }
  return base;
}

export type AuthUser = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  /** From API; when false, account uses Google only (no password). */
  hasPassword?: boolean;
  /** Server-backed guest account (e.g. created via POST /auth/guest). */
  isGuest?: boolean;
  /** Shown as `guest{guestNumber}` (e.g. 123 → guest123). */
  guestNumber?: number;
};

export type AuthSuccess = { token: string; refreshToken: string; user: AuthUser };

function parseAuthUser(raw: unknown): AuthUser {
  const o = raw as Record<string, unknown>;
  const gn = o.guestNumber;
  let guestNumber: number | undefined;
  if (typeof gn === "number" && Number.isFinite(gn)) {
    guestNumber = gn;
  } else if (typeof gn === "string" && /^\d+$/.test(gn)) {
    guestNumber = parseInt(gn, 10);
  }
  return {
    id: String(o.id ?? ""),
    email: String(o.email ?? ""),
    firstName: String(o.firstName ?? ""),
    lastName: String(o.lastName ?? ""),
    hasPassword: o.hasPassword === false ? false : true,
    isGuest: o.isGuest === true,
    guestNumber,
  };
}

/** Display handle for server guest users (e.g. guest42). */
export function formatGuestUserHandle(u: AuthUser): string {
  if (u.isGuest !== true) return "";
  if (typeof u.guestNumber === "number" && u.guestNumber > 0) {
    return `guest${u.guestNumber}`;
  }
  const n = u.lastName.trim();
  if (/^\d+$/.test(n)) return `guest${n}`;
  return "guest";
}

let refreshInFlight: Promise<string | null> | null = null;

/**
 * Uses the stored refresh token (SecureStore on device) to obtain a rotated pair.
 * Serialized so concurrent 401s do not race duplicate refresh calls.
 */
export async function tryRefreshWithStoredRefresh(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;

  const run = async (): Promise<string | null> => {
    const session = await loadAuthSession();
    if (!session?.refreshToken) return null;
    const base = getAuthApiBaseUrl();
    const url = `${base}/auth/refresh`;
    let res: Response;
    try {
      res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ refreshToken: session.refreshToken }),
      });
    } catch {
      return null;
    }
    const data = (await parseJson(res)) as {
      token?: string;
      refreshToken?: string;
      user?: AuthUser;
      error?: string;
    };
    if (!res.ok || !data.token || !data.refreshToken) {
      if (res.status === 401) {
        await clearAuthSession();
        notifyAuthSessionInvalidated();
      }
      return null;
    }
    await saveAuthSession({ accessToken: data.token, refreshToken: data.refreshToken });
    notifyAuthSessionUpdated(data.token, data.refreshToken);
    return data.token;
  };

  refreshInFlight = run().finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
}

async function parseJson(res: Response): Promise<unknown> {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return { error: "Invalid response from server" };
  }
}

/** Prefer API `error` string; for empty 502/503/504 bodies, explain edge/API config. */
function formatAuthHttpError(
  res: Response,
  data: { error?: string; code?: string },
  fallback: string,
): string {
  if (typeof data.error === "string" && data.error.trim().length > 0) {
    return data.error;
  }
  if (res.status === 502 || res.status === 503 || res.status === 504) {
    return `Service unavailable (${res.status}). The API may be down or the Cloudflare worker is missing secrets (DATABASE_URL, JWT_SECRET) — see cloudflare_backend README.`;
  }
  return fallback;
}

function isLikelyUnreachableHostError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  const m = err.message.toLowerCase();
  return (
    m.includes("network request failed") ||
    m.includes("failed to fetch") ||
    m.includes("load failed")
  );
}

function formatNetworkHint(base: string): string {
  const usesLocalhost =
    base.includes("localhost") || base.includes("127.0.0.1") || base.includes("::1");
  const parts = [
    `API base: ${base}`,
    usesLocalhost
      ? "This device cannot reach localhost on your PC. Set EXPO_PUBLIC_API_URL to http://YOUR_LAN_IP:3000/api (same Wi‑Fi), restart Expo, rebuild the bundle."
      : "Check Wi‑Fi/VPN, firewall, and that the backend is running (npm run dev in backend/).",
  ];
  return parts.join(" ");
}

export async function authRegister(body: {
  email: string;
  password: string;
  passwordConfirm: string;
  firstName: string;
  lastName: string;
}): Promise<AuthSuccess> {
  const base = getAuthApiBaseUrl();
  const url = `${base}/auth/register`;
  authDebug("POST /auth/register", { url, email: body.email });
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
    });
  } catch (e) {
    authDebug("register fetch threw", {
      name: e instanceof Error ? e.name : typeof e,
      message: e instanceof Error ? e.message : String(e),
    });
    if (isLikelyUnreachableHostError(e)) {
      throw new Error(`Network request failed. ${formatNetworkHint(base)}`);
    }
    throw e instanceof Error ? e : new Error(String(e));
  }
  authDebug("register response", { status: res.status, ok: res.ok });
  const data = (await parseJson(res)) as {
    token?: string;
    refreshToken?: string;
    user?: AuthUser;
    error?: string;
  };
  if (!res.ok) {
    authDebug("register error body", { error: data?.error, status: res.status });
    throw new Error(
      formatAuthHttpError(res, data, `Register failed (${res.status})`),
    );
  }
  if (!data.token || !data.user) {
    throw new Error("Invalid register response");
  }
  const refreshToken = typeof data.refreshToken === "string" ? data.refreshToken : "";
  return { token: data.token, refreshToken, user: parseAuthUser(data.user) };
}

/**
 * Creates a guest user on the server (monotonic id, e.g. guest123) and returns JWTs.
 * Backend: `POST /auth/guest` (empty body or `{}`).
 */
export async function authCreateGuest(): Promise<AuthSuccess> {
  const base = getAuthApiBaseUrl();
  const url = `${base}/auth/guest`;
  authDebug("POST /auth/guest", { url });
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({}),
    });
  } catch (e) {
    if (isLikelyUnreachableHostError(e)) {
      throw new Error(`Network request failed. ${formatNetworkHint(base)}`);
    }
    throw e instanceof Error ? e : new Error(String(e));
  }
  const data = (await parseJson(res)) as {
    token?: string;
    refreshToken?: string;
    user?: AuthUser;
    error?: string;
  };
  if (!res.ok) {
    if (res.status === 404) {
      throw new Error(
        "Not found: the API has no POST /auth/guest route yet. Deploy that handler on your Worker (see api-dev/cf-guest-route.example.ts) or use npm run api for local dev.",
      );
    }
    throw new Error(
      formatAuthHttpError(res, data, `Could not start guest session (${res.status})`),
    );
  }
  if (!data.token || !data.user) {
    throw new Error("Invalid guest response");
  }
  const refreshToken = typeof data.refreshToken === "string" ? data.refreshToken : "";
  return { token: data.token, refreshToken, user: parseAuthUser(data.user) };
}

export async function authLogin(body: { email: string; password: string }): Promise<AuthSuccess> {
  const base = getAuthApiBaseUrl();
  const url = `${base}/auth/login`;
  authDebug("POST /auth/login", { url, email: body.email });
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
    });
  } catch (e) {
    authDebug("login fetch threw", {
      name: e instanceof Error ? e.name : typeof e,
      message: e instanceof Error ? e.message : String(e),
    });
    if (isLikelyUnreachableHostError(e)) {
      throw new Error(`Network request failed. ${formatNetworkHint(base)}`);
    }
    throw e instanceof Error ? e : new Error(String(e));
  }
  authDebug("login response", { status: res.status, ok: res.ok });
  const data = (await parseJson(res)) as {
    token?: string;
    refreshToken?: string;
    user?: AuthUser;
    error?: string;
  };
  if (!res.ok) {
    authDebug("login error body", { error: data?.error, status: res.status });
    throw new Error(formatAuthHttpError(res, data, `Login failed (${res.status})`));
  }
  if (!data.token || !data.user) {
    throw new Error("Invalid login response");
  }
  const refreshToken = typeof data.refreshToken === "string" ? data.refreshToken : "";
  return { token: data.token, refreshToken, user: parseAuthUser(data.user) };
}

export async function authGoogle(body: { idToken: string }): Promise<AuthSuccess> {
  const base = getAuthApiBaseUrl();
  const url = `${base}/auth/google`;
  authDebug("POST /auth/google", { url });
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
    });
  } catch (e) {
    if (isLikelyUnreachableHostError(e)) {
      throw new Error(`Network request failed. ${formatNetworkHint(base)}`);
    }
    throw e instanceof Error ? e : new Error(String(e));
  }
  const data = (await parseJson(res)) as {
    token?: string;
    refreshToken?: string;
    user?: unknown;
    error?: string;
  };
  if (!res.ok) {
    throw new Error(
      formatAuthHttpError(res, data, `Google sign-in failed (${res.status})`),
    );
  }
  if (!data.token || !data.user) {
    throw new Error("Invalid Google auth response");
  }
  const refreshToken = typeof data.refreshToken === "string" ? data.refreshToken : "";
  return { token: data.token, refreshToken, user: parseAuthUser(data.user) };
}

export async function authApple(body: {
  idToken: string;
  firstName?: string;
  lastName?: string;
}): Promise<AuthSuccess> {
  const base = getAuthApiBaseUrl();
  const url = `${base}/auth/apple`;
  authDebug("POST /auth/apple", { url });
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
    });
  } catch (e) {
    if (isLikelyUnreachableHostError(e)) {
      throw new Error(`Network request failed. ${formatNetworkHint(base)}`);
    }
    throw e instanceof Error ? e : new Error(String(e));
  }
  const data = (await parseJson(res)) as {
    token?: string;
    refreshToken?: string;
    user?: unknown;
    error?: string;
  };
  if (!res.ok) {
    throw new Error(
      formatAuthHttpError(res, data, `Apple sign-in failed (${res.status})`),
    );
  }
  if (!data.token || !data.user) {
    throw new Error("Invalid Apple auth response");
  }
  const refreshToken = typeof data.refreshToken === "string" ? data.refreshToken : "";
  return { token: data.token, refreshToken, user: parseAuthUser(data.user) };
}

export async function authMe(token: string, didTryRefresh = false): Promise<AuthUser> {
  const base = getAuthApiBaseUrl();
  const url = `${base}/auth/me`;
  authDebug("GET /auth/me", { url });
  let res: Response;
  try {
    res = await fetch(url, {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    });
  } catch (e) {
    authDebug("me fetch threw", {
      name: e instanceof Error ? e.name : typeof e,
      message: e instanceof Error ? e.message : String(e),
    });
    if (isLikelyUnreachableHostError(e)) {
      throw new Error(`Network request failed. ${formatNetworkHint(base)}`);
    }
    throw e instanceof Error ? e : new Error(String(e));
  }
  authDebug("me response", { status: res.status, ok: res.ok });
  const data = (await parseJson(res)) as { user?: AuthUser; error?: string };
  if (!res.ok) {
    if (res.status === 401 && !didTryRefresh) {
      const refreshed = await tryRefreshWithStoredRefresh();
      if (refreshed) {
        return authMe(refreshed, true);
      }
    }
    throw new Error(
      formatAuthHttpError(res, data, `Session invalid (${res.status})`),
    );
  }
  if (!data.user) {
    throw new Error("Invalid /me response");
  }
  return parseAuthUser(data.user);
}

/**
 * Permanently deletes the authenticated user and related cloud data (Plan Board).
 * Local pharmacy data on the device is unchanged — clear it separately if needed.
 */
export async function authDeleteAccount(token: string, password?: string): Promise<void> {
  const base = getAuthApiBaseUrl();
  const url = `${base}/auth/account`;
  authDebug("DELETE /auth/account", { url });

  const body =
    typeof password === "string" && password.trim().length > 0
      ? JSON.stringify({ password: password.trim() })
      : JSON.stringify({});

  const doRequest = async (access: string) =>
    fetch(url, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Bearer ${access}`,
      },
      body,
    });

  let access = token;
  let res: Response;
  try {
    res = await doRequest(access);
  } catch (e) {
    if (isLikelyUnreachableHostError(e)) {
      throw new Error(`Network request failed. ${formatNetworkHint(base)}`);
    }
    throw e instanceof Error ? e : new Error(String(e));
  }
  if (res.status === 401) {
    const next = await tryRefreshWithStoredRefresh();
    if (next) {
      access = next;
      res = await doRequest(access);
    }
  }
  const data = (await parseJson(res)) as { error?: string };
  if (res.status === 204) return;
  if (!res.ok) {
    throw new Error(
      formatAuthHttpError(res, data, `Could not delete account (${res.status})`),
    );
  }
}
