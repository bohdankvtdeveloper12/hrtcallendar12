import {
  registerAuthInvalidateListener,
  registerAuthSessionListener,
} from "@/app/lib/authSessionBridge";
import {
  authApple,
  authCreateGuest,
  authGoogle,
  authLogin,
  authMe,
  authRegister,
  type AuthUser,
} from "@/app/lib/authApi";
import {
  clearSharedCalendarAsyncStorage,
  prepareFreshGuestLocalStorage,
} from "@/lib/prepareFreshGuestLocalStorage";
import { clearGuestPreferred, loadGuestPreferred } from "@/app/lib/guestMode";
import {
  clearAuthSession,
  loadAuthSession,
  migrateLegacyAuthTokenIfNeeded,
  saveAuthSession,
} from "@/app/lib/secureAuthStore";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

type AuthContextValue = {
  ready: boolean;
  user: AuthUser | null;
  token: string | null;
  /** `true` when the signed-in user is a server guest account (`user.isGuest`). */
  isGuest: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithGoogleIdToken: (idToken: string) => Promise<void>;
  signInWithApple: (input: { idToken: string; firstName?: string; lastName?: string }) => Promise<void>;
  signUp: (input: {
    email: string;
    password: string;
    passwordConfirm: string;
    firstName: string;
    lastName: string;
  }) => Promise<void>;
  /** Clears tokens and guest preference, then returns to sign-in. */
  signOut: () => Promise<void>;
  /**
   * Creates a guest user on the API (`POST /auth/guest`), saves the session, and
   * resets local AsyncStorage for a clean per-guest device state (no unsigned-bucket carryover).
   */
  continueAsGuest: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const guestPref = await loadGuestPreferred();
        const session =
          (await loadAuthSession()) ?? (await migrateLegacyAuthTokenIfNeeded());

        let nextToken: string | null = null;
        let nextUser: AuthUser | null = null;

        if (session?.accessToken) {
          try {
            const me = await authMe(session.accessToken);
            if (!cancelled) {
              nextToken = session.accessToken;
              nextUser = me;
              await clearGuestPreferred();
            }
          } catch {
            await clearAuthSession();
          }
        }

        if (!nextUser && guestPref && !cancelled) {
          try {
            await clearSharedCalendarAsyncStorage();
            const g = await authCreateGuest();
            if (!cancelled) {
              await saveAuthSession({ accessToken: g.token, refreshToken: g.refreshToken });
              await prepareFreshGuestLocalStorage(g.user.id);
              nextToken = g.token;
              nextUser = g.user;
              await clearGuestPreferred();
            }
          } catch {
            if (!cancelled) {
              await clearGuestPreferred();
            }
          }
        }

        if (!cancelled) {
          if (nextUser) {
            setToken(nextToken);
            setUser(nextUser);
          } else {
            setToken(null);
            setUser(null);
          }
        }
      } catch {
        await clearAuthSession();
        await clearGuestPreferred();
        if (!cancelled) {
          setToken(null);
          setUser(null);
        }
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const signOut = useCallback(async () => {
    await clearGuestPreferred();
    await clearAuthSession();
    await clearSharedCalendarAsyncStorage();
    setToken(null);
    setUser(null);
  }, []);

  const continueAsGuest = useCallback(async () => {
    await clearAuthSession();
    await clearSharedCalendarAsyncStorage();
    const { token: t, refreshToken, user: u } = await authCreateGuest();
    await saveAuthSession({ accessToken: t, refreshToken });
    await prepareFreshGuestLocalStorage(u.id);
    await clearGuestPreferred();
    setToken(t);
    setUser(u);
  }, []);

  useEffect(() => {
    registerAuthSessionListener((access) => {
      setToken(access);
    });
    registerAuthInvalidateListener(() => {
      void signOut();
    });
    return () => {
      registerAuthSessionListener(null);
      registerAuthInvalidateListener(null);
    };
  }, [signOut]);

  const signIn = useCallback(async (email: string, password: string) => {
    const { token: t, refreshToken, user: u } = await authLogin({ email, password });
    await clearGuestPreferred();
    await saveAuthSession({ accessToken: t, refreshToken });
    setToken(t);
    setUser(u);
  }, []);

  const signInWithGoogleIdToken = useCallback(async (idToken: string) => {
    const { token: t, refreshToken, user: u } = await authGoogle({ idToken });
    await clearGuestPreferred();
    await saveAuthSession({ accessToken: t, refreshToken });
    setToken(t);
    setUser(u);
  }, []);

  const signInWithApple = useCallback(
    async (input: { idToken: string; firstName?: string; lastName?: string }) => {
      const { token: t, refreshToken, user: u } = await authApple(input);
      await clearGuestPreferred();
      await saveAuthSession({ accessToken: t, refreshToken });
      setToken(t);
      setUser(u);
    },
    [],
  );

  const signUp = useCallback(
    async (input: {
      email: string;
      password: string;
      passwordConfirm: string;
      firstName: string;
      lastName: string;
    }) => {
      const { token: t, refreshToken, user: u } = await authRegister(input);
      await clearGuestPreferred();
      await saveAuthSession({ accessToken: t, refreshToken });
      setToken(t);
      setUser(u);
    },
    [],
  );

  const isGuest = user?.isGuest === true;

  const value = useMemo(
    () => ({
      ready,
      user,
      token,
      isGuest,
      signIn,
      signInWithGoogleIdToken,
      signInWithApple,
      signUp,
      signOut,
      continueAsGuest,
    }),
    [
      ready,
      user,
      token,
      isGuest,
      signIn,
      signInWithGoogleIdToken,
      signInWithApple,
      signUp,
      signOut,
      continueAsGuest,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
