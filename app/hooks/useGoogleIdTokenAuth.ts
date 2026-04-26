import * as Google from "expo-auth-session/providers/google";
import type { AuthSessionResult } from "expo-auth-session";
import Constants, { ExecutionEnvironment } from "expo-constants";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { Platform } from "react-native";

import {
  getExpoAuthProxyRedirectUri,
  getGoogleAuthConnectionMode,
  getGoogleAuthRequestConfig,
  googleOAuthNativeRedirectUri,
  isGoogleAuthConfigured,
  logGoogleAuthExpoProxyHints,
} from "@/app/lib/googleAuthConfig";

export type GooglePromptResult =
  | { ok: true; idToken: string }
  | { ok: false; reason: "cancelled" | "error" | "misconfigured" | "no_id_token"; message?: string };

/**
 * Native / web Google sign-in using OpenID `id_token` (sent to your API as `POST /auth/google`).
 */
export function useGoogleIdTokenAuth() {
  const { webClientId, iosClientId, androidClientId } = useMemo(
    () => getGoogleAuthRequestConfig(),
    [],
  );

  const connectionMode = useMemo(() => getGoogleAuthConnectionMode(), []);

  const expoProxyRedirectUri = useMemo(() => getExpoAuthProxyRedirectUri(), []);

  const needsWebClientForExpoProxy = connectionMode === "expo-proxy" && expoProxyRedirectUri != null;

  const googleRequestConfig = useMemo(() => {
    const base = { webClientId, iosClientId, androidClientId };
    if (connectionMode === "web" || connectionMode === "native") {
      return base;
    }
    if (expoProxyRedirectUri && webClientId) {
      return {
        webClientId,
        iosClientId: webClientId,
        androidClientId: webClientId,
        redirectUri: expoProxyRedirectUri,
      };
    }
    return base;
  }, [connectionMode, webClientId, iosClientId, androidClientId, expoProxyRedirectUri]);

  const redirectUriOptions = useMemo(() => {
    if (connectionMode !== "native") {
      return {};
    }
    const platformClientId =
      Platform.OS === "ios" ? iosClientId : Platform.OS === "android" ? androidClientId : undefined;
    const native = googleOAuthNativeRedirectUri(platformClientId);
    return native ? { native } : {};
  }, [connectionMode, iosClientId, androidClientId]);

  const [request, fullResult, promptAsync] = Google.useIdTokenAuthRequest(
    googleRequestConfig,
    redirectUriOptions,
  );
  /** `promptAsync` resolves before native code→token exchange fills `id_token` on `fullResult`. */
  const fullResultRef = useRef<AuthSessionResult | null>(null);
  useEffect(() => {
    fullResultRef.current = fullResult;
  }, [fullResult]);

  useEffect(() => {
    if (!__DEV__) return;
    const exec = Constants.executionEnvironment;
    console.log(
      "[googleAuth] executionEnvironment=",
      exec,
      "connectionMode=",
      connectionMode,
      exec === ExecutionEnvironment.StoreClient
        ? "(Expo Go always uses auth.expo.io proxy)"
        : exec === ExecutionEnvironment.Bare
          ? "(dev client / bare)"
          : "",
    );
    if (connectionMode !== "expo-proxy" || !expoProxyRedirectUri) return;
    console.log(
      "[googleAuth] mode=expo-proxy — Web OAuth client must allow JS origin https://auth.expo.io and this exact redirect URI:",
      expoProxyRedirectUri,
    );
    logGoogleAuthExpoProxyHints(expoProxyRedirectUri);
  }, [connectionMode, expoProxyRedirectUri]);

  const promptForIdToken = useCallback(async (): Promise<GooglePromptResult> => {
    if (!isGoogleAuthConfigured()) {
      return { ok: false, reason: "misconfigured" };
    }
    if (connectionMode === "expo-proxy" && !expoProxyRedirectUri) {
      return {
        ok: false,
        reason: "misconfigured",
        message:
          "Google sign-in needs Expo project owner + slug in app config (for https://auth.expo.io redirect).",
      };
    }
    if (needsWebClientForExpoProxy && !webClientId) {
      return {
        ok: false,
        reason: "misconfigured",
        message:
          "Expo Go / LAN dev needs EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID. Add this redirect on that Web OAuth client: " +
          (expoProxyRedirectUri ?? "https://auth.expo.io/@owner/slug"),
      };
    }
    const result = await promptAsync({
      preferEphemeralSession: false,
      ...(Platform.OS === "android" ? { showInRecents: true } : {}),
    });
    if (result.type === "cancel" || result.type === "dismiss") {
      return { ok: false, reason: "cancelled" };
    }
    if (result.type === "error") {
      const raw = result.error;
      const message =
        typeof raw === "string"
          ? raw
          : raw && typeof raw === "object" && "message" in raw
            ? String((raw as { message: unknown }).message)
            : "Google sign-in failed";
      return { ok: false, reason: "error", message };
    }
    if (result.type !== "success") {
      return { ok: false, reason: "error", message: "Google sign-in failed" };
    }

    const authCode =
      typeof result.params.code === "string" && result.params.code.length > 0
        ? result.params.code
        : undefined;
    const resultUrl = result.url;
    const immediate = result.params.id_token;
    if (typeof immediate === "string" && immediate.length > 50) {
      return { ok: true, idToken: immediate };
    }

    // Native / Expo: authorization code is exchanged in a `useEffect` after `promptAsync` resolves.
    const deadline = Date.now() + 12_000;
    while (Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 80));
      const fr = fullResultRef.current;
      if (!fr || fr.type !== "success") continue;
      if (fr.url !== resultUrl) continue;
      if (authCode && fr.params.code !== authCode) continue;
      const idToken = fr.params.id_token;
      if (typeof idToken === "string" && idToken.length > 50) {
        return { ok: true, idToken };
      }
    }
    return {
      ok: false,
      reason: "no_id_token",
      message:
        "Google did not return an ID token after sign-in. Check OAuth client IDs and redirect URIs.",
    };
  }, [
    promptAsync,
    needsWebClientForExpoProxy,
    connectionMode,
    webClientId,
    expoProxyRedirectUri,
  ]);

  const googleConfigured =
    isGoogleAuthConfigured() &&
    (connectionMode !== "expo-proxy" || (!!expoProxyRedirectUri && !!webClientId));

  return {
    googleConfigured,
    /** False until Expo has built the auth request (needed before calling `promptForIdToken`). */
    ready: !!request,
    promptForIdToken,
  };
}
