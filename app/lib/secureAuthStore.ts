import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const SESSION_KEY = "hrt_auth_session_v2";
/** Legacy single-JWT key — migrated once into SecureStore / session blob. */
const LEGACY_TOKEN_KEY = "@hrt_auth_token";

export type StoredAuthSession = {
  accessToken: string;
  refreshToken: string;
};

function parseSession(raw: string | null): StoredAuthSession | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (
      parsed &&
      typeof parsed === "object" &&
      "accessToken" in parsed &&
      typeof (parsed as StoredAuthSession).accessToken === "string"
    ) {
      const accessToken = (parsed as StoredAuthSession).accessToken;
      const refreshToken =
        typeof (parsed as StoredAuthSession).refreshToken === "string"
          ? (parsed as StoredAuthSession).refreshToken
          : "";
      return { accessToken, refreshToken };
    }
  } catch {
    /* ignore */
  }
  return null;
}

/**
 * Persist access + refresh tokens using the OS secure store on native (Keychain / Keystore).
 * Web falls back to AsyncStorage (no Keychain); release iOS/Android still get hardware-backed storage.
 */
export async function saveAuthSession(session: StoredAuthSession): Promise<void> {
  const raw = JSON.stringify(session);
  if (Platform.OS === "web") {
    await AsyncStorage.setItem(SESSION_KEY, raw);
    return;
  }
  await SecureStore.setItemAsync(SESSION_KEY, raw, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
}

export async function loadAuthSession(): Promise<StoredAuthSession | null> {
  if (Platform.OS === "web") {
    return parseSession(await AsyncStorage.getItem(SESSION_KEY));
  }
  return parseSession(await SecureStore.getItemAsync(SESSION_KEY));
}

export async function clearAuthSession(): Promise<void> {
  if (Platform.OS === "web") {
    await AsyncStorage.removeItem(SESSION_KEY);
  } else {
    await SecureStore.deleteItemAsync(SESSION_KEY);
  }
  await AsyncStorage.removeItem(LEGACY_TOKEN_KEY);
}

/**
 * One-time migration from pre–secure-store installs (JWT only in AsyncStorage).
 */
export async function migrateLegacyAuthTokenIfNeeded(): Promise<StoredAuthSession | null> {
  const existing = await loadAuthSession();
  if (existing) return null;
  const legacy = await AsyncStorage.getItem(LEGACY_TOKEN_KEY);
  if (!legacy || legacy.length < 10) return null;
  const session: StoredAuthSession = { accessToken: legacy, refreshToken: "" };
  await saveAuthSession(session);
  await AsyncStorage.removeItem(LEGACY_TOKEN_KEY);
  return session;
}
