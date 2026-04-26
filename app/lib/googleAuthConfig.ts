import Constants, { ExecutionEnvironment } from "expo-constants";
import { getRedirectUrl } from "expo-auth-session";
import { Platform } from "react-native";

/**
 * Google OAuth client IDs from Google Cloud Console (Credentials → OAuth 2.0 Client IDs).
 * Use the same IDs in backend `GOOGLE_CLIENT_IDS` (comma-separated) so ID tokens verify.
 */
export type GoogleAuthClientConfig = {
  webClientId?: string;
  iosClientId?: string;
  androidClientId?: string;
};

const CLIENT_ID_SUFFIX = ".apps.googleusercontent.com";

/**
 * Google iOS/Android installed-app OAuth expects this redirect (not the app bundle id).
 * @see https://developers.google.com/identity/protocols/oauth2/native-app
 */
export function googleOAuthNativeRedirectUri(clientId: string | undefined): string | undefined {
  if (!clientId?.endsWith(CLIENT_ID_SUFFIX)) return undefined;
  const body = clientId.slice(0, -CLIENT_ID_SUFFIX.length);
  if (!body) return undefined;
  return `com.googleusercontent.apps.${body}:/oauthredirect`;
}

/** URL scheme only (for `CFBundleURLSchemes` / Android intent `scheme`). */
export function googleOAuthReversedClientScheme(clientId: string | undefined): string | undefined {
  if (!clientId?.endsWith(CLIENT_ID_SUFFIX)) return undefined;
  const body = clientId.slice(0, -CLIENT_ID_SUFFIX.length);
  if (!body) return undefined;
  return `com.googleusercontent.apps.${body}`;
}

/**
 * HTTPS redirect used in Expo Go / `expo start` when not using a dev/standalone build (Google rejects `exp://…`).
 * **Must** be the same string `expo-auth-session` uses internally (`getRedirectUrl()`), or Google’s redirect
 * completes but the auth.expo.io proxy shows “Something went wrong trying to finish signing in…”.
 * Register this exact URL on the **Web** OAuth client → Authorized redirect URIs, plus JS origin
 * `https://auth.expo.io` on that same client.
 *
 * Optional: set `EXPO_PUBLIC_GOOGLE_EXPO_REDIRECT_URI` to override (must still match the allow list).
 */
export function getExpoAuthProxyRedirectUri(): string | null {
  const override = process.env.EXPO_PUBLIC_GOOGLE_EXPO_REDIRECT_URI?.trim();
  if (override) return override;

  if (Platform.OS === "web") {
    return null;
  }

  try {
    // Canonical proxy URL; matches SessionUrlProvider in expo-auth-session (byte-for-byte with OAuth flow).
    return getRedirectUrl();
  } catch {
    const legacy = Constants.expoConfig?.originalFullName?.trim();
    if (legacy) {
      return `https://auth.expo.io/${legacy}`;
    }
    const owner = Constants.expoConfig?.owner?.trim();
    const slug = Constants.expoConfig?.slug?.trim();
    if (owner && slug) {
      return `https://auth.expo.io/@${owner}/${slug}`;
    }
    return null;
  }
}

/** Dev-only: why Cloudflare may see no `/auth/google` traffic when the proxy page errors. */
export function logGoogleAuthExpoProxyHints(expoProxyRedirectUri: string | null): void {
  if (!__DEV__ || !expoProxyRedirectUri) return;
  const fullName =
    Constants.expoConfig?.originalFullName?.trim() ??
    (Constants.expoConfig?.owner && Constants.expoConfig?.slug
      ? `@${Constants.expoConfig.owner}/${Constants.expoConfig.slug}`
      : "(unknown)");
  console.warn(
    [
      "[googleAuth] If auth.expo.io shows “Something went wrong…” after choosing a Google account:",
      "  1) Google Cloud → OAuth Web client (same as EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID):",
      "     • Authorized JavaScript origins: https://auth.expo.io",
      `     • Authorized redirect URIs (exact, no trailing slash): ${expoProxyRedirectUri}`,
      "  2) Run `npx expo whoami`. If not logged in, Expo may use @anonymous/… and your GCP redirect will not match.",
      `     Current app fullName from config: ${fullName}`,
      "  3) Expo Go always uses this proxy. iOS dev/production builds skip it when iOS client ID ≠ web client.",
      "  4) Android without EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID still uses the proxy — add an Android OAuth client + env to avoid auth.expo.io.",
    ].join("\n"),
  );
}

/**
 * How Google sign-in can complete in this build:
 * - `web`: `expo-auth-session` on web
 * - `expo-proxy`: `https://auth.expo.io/...` (Expo Go, or dev/standalone when only a Web client ID is set in env)
 * - `native`: iOS/Android OAuth clients + `com.googleusercontent.*:/oauthredirect`
 *
 * **expo-dev-client** and production builds are **not** StoreClient, so the old `Standalone === use native
 * redirect` logic was wrong: a Web client ID does not support the native `com.googleusercontent` redirect
 * in Google Cloud, which causes “Something went wrong trying to finish signing in” after you pick a Google
 * account. We use the **expo-proxy** path until you set `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` or
 * `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID` (the iOS / Android *application* client types in GCP).
 */
export function getGoogleAuthConnectionMode(): "web" | "expo-proxy" | "native" {
  if (Platform.OS === "web") {
    return "web";
  }
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) {
    return "expo-proxy";
  }
  const isDevOrReleaseNativeBuild =
    Constants.executionEnvironment === ExecutionEnvironment.Bare ||
    Constants.executionEnvironment === ExecutionEnvironment.Standalone;
  if (!isDevOrReleaseNativeBuild) {
    return "expo-proxy";
  }
  const rawWeb = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim();
  const rawIos = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim();
  const rawAndroid = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID?.trim();
  const hasIos = !!rawIos && !rawIos.startsWith("GOCSPX-");
  const hasAndroid = !!rawAndroid && !rawAndroid.startsWith("GOCSPX-");
  /** Duplicating the Web client ID into iOS/Android env is common but invalid for native `com.google…` redirects. */
  const dedicatedIos = hasIos && (!rawWeb || rawIos !== rawWeb);
  const dedicatedAndroid = hasAndroid && (!rawWeb || rawAndroid !== rawWeb);
  if (Platform.OS === "ios" && dedicatedIos) {
    return "native";
  }
  if (Platform.OS === "android" && dedicatedAndroid) {
    return "native";
  }
  return "expo-proxy";
}

/** Rejects client secrets (GOCSPX-…) and other non–client-id strings often pasted by mistake. */
function sanitizeGoogleOAuthClientId(
  raw: string | undefined,
  label: "EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID" | "EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID" | "EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID",
): string | undefined {
  if (!raw) return undefined;
  const v = raw.trim();
  if (!v) return undefined;
  if (v.startsWith("GOCSPX-") || v.startsWith("GOCSPER-")) {
    if (__DEV__) {
      console.warn(
        `[googleAuth] ${label} looks like a Google OAuth client secret, not a Client ID. Use the value labeled "Client ID" (ends ${CLIENT_ID_SUFFIX}).`,
      );
    }
    return undefined;
  }
  if (!v.endsWith(CLIENT_ID_SUFFIX)) {
    if (__DEV__) {
      console.warn(
        `[googleAuth] ${label} has unexpected format (expected *${CLIENT_ID_SUFFIX}). Check Google Cloud Console → Credentials.`,
      );
    }
    return undefined;
  }
  return v;
}

export function getGoogleAuthClientConfig(): GoogleAuthClientConfig {
  return {
    webClientId: sanitizeGoogleOAuthClientId(
      process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
      "EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID",
    ),
    iosClientId: sanitizeGoogleOAuthClientId(
      process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
      "EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID",
    ),
    androidClientId: sanitizeGoogleOAuthClientId(
      process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID,
      "EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID",
    ),
  };
}

export function isGoogleAuthConfigured(): boolean {
  const c = getGoogleAuthClientConfig();
  return !!(c.webClientId || c.iosClientId || c.androidClientId);
}

/**
 * Config for `expo-auth-session` Google hooks. Native iOS/Android **require** a platform
 * client id; when only the Web client is set (common in dev), we reuse it so the app
 * does not throw `iosClientId must be defined`.
 */
export function getGoogleAuthRequestConfig(): GoogleAuthClientConfig {
  const c = getGoogleAuthClientConfig();
  const web = c.webClientId;
  const ios = c.iosClientId || web || c.androidClientId;
  const android = c.androidClientId || web || c.iosClientId;
  return {
    webClientId: web,
    iosClientId: ios,
    androidClientId: android,
  };
}
