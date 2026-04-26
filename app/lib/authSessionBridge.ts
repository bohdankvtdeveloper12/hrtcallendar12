/**
 * Lets `authApi` / `boardApi` push refreshed JWTs into React state without importing React context
 * (avoids circular imports). AuthProvider registers the listener on mount.
 */
type SessionListener = (accessToken: string, refreshToken: string) => void;

let sessionListener: SessionListener | null = null;
let invalidateListener: (() => void) | null = null;

export function registerAuthSessionListener(listener: SessionListener | null) {
  sessionListener = listener;
}

export function registerAuthInvalidateListener(listener: (() => void) | null) {
  invalidateListener = listener;
}

export function notifyAuthSessionUpdated(accessToken: string, refreshToken: string) {
  sessionListener?.(accessToken, refreshToken);
}

/** Refresh token rejected — clear in-memory session (AuthProvider should sign out). */
export function notifyAuthSessionInvalidated() {
  invalidateListener?.();
}
