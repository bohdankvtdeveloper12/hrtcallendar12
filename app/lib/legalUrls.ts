/**
 * Production legal & support URLs (Expo `EXPO_PUBLIC_*` in `.env` / EAS environment).
 * Use https URLs only — required for App Store listing privacy links and in-app Safari.
 */

export function readLegalUrl(raw: string | undefined): string | null {
  const u = raw?.trim();
  if (!u) return null;
  try {
    const parsed = new URL(u);
    if (parsed.protocol !== "https:") return null;
    return u;
  } catch {
    return null;
  }
}

/** `EXPO_PUBLIC_*` keys referenced from Account → Legal, safety & support. */
export const LEGAL_PUBLIC_ENV = {
  privacyPolicy: "EXPO_PUBLIC_PRIVACY_POLICY_URL",
  termsOfService: "EXPO_PUBLIC_TERMS_OF_SERVICE_URL",
  supportPage: "EXPO_PUBLIC_SUPPORT_URL",
  appStoreProduct: "EXPO_PUBLIC_APP_STORE_URL",
  supportEmail: "EXPO_PUBLIC_SUPPORT_EMAIL",
} as const;

/**
 * Apple’s Licensed Application End User License Agreement (standard App Store EULA).
 * App Store Connect → App Information → License Agreement (app-level) uses this unless you upload a custom EULA file.
 */
export const APPLE_STANDARD_EULA_URL =
  "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/";
