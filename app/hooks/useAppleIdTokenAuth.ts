import * as AppleAuthentication from "expo-apple-authentication";
import { useCallback, useEffect, useState } from "react";
import { Platform } from "react-native";

export type ApplePromptResult =
  | { ok: true; idToken: string; firstName?: string; lastName?: string }
  | { ok: false; reason: "cancelled" | "unavailable" | "error" | "no_token"; message?: string };

/**
 * Native Sign in with Apple (identity token for `POST /auth/apple`). iOS only; unavailable elsewhere.
 */
export function useAppleIdTokenAuth() {
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (Platform.OS !== "ios") {
        if (!cancelled) setAvailable(false);
        return;
      }
      try {
        const v = await AppleAuthentication.isAvailableAsync();
        if (!cancelled) setAvailable(v);
      } catch {
        if (!cancelled) setAvailable(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const promptForAppleIdentity = useCallback(async (): Promise<ApplePromptResult> => {
    if (Platform.OS !== "ios" || !available) {
      return { ok: false, reason: "unavailable" };
    }
    try {
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });
      const idToken = credential.identityToken;
      if (!idToken || idToken.length < 50) {
        return {
          ok: false,
          reason: "no_token",
          message: "Apple did not return an identity token.",
        };
      }
      const gn = credential.fullName?.givenName?.trim();
      const fn = credential.fullName?.familyName?.trim();
      return {
        ok: true,
        idToken,
        ...(gn ? { firstName: gn.slice(0, 80) } : {}),
        ...(fn ? { lastName: fn.slice(0, 80) } : {}),
      };
    } catch (e: unknown) {
      const code =
        e && typeof e === "object" && "code" in e ? String((e as { code?: unknown }).code) : "";
      if (code === "ERR_REQUEST_CANCELED" || code === "ERR_CANCELED") {
        return { ok: false, reason: "cancelled" };
      }
      const message = e instanceof Error ? e.message : "Apple Sign In failed.";
      return { ok: false, reason: "error", message };
    }
  }, [available]);

  return { appleAvailable: available, promptForAppleIdentity };
}
