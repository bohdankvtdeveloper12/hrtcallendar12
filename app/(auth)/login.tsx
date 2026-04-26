import { Link, useRouter } from "expo-router";
import { ImpactFeedbackStyle, NotificationFeedbackType } from "expo-haptics";
import { useCallback, useMemo, useRef, useState } from "react";
import {
  Alert,
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import AppleSignInRow from "@/app/components/AppleSignInRow";
import AuthCtaButton from "@/app/components/AuthCtaButton";
import AuthPasswordField from "@/app/components/AuthPasswordField";
import AuthScreenLayout, {
  AUTH_PALETTE,
  authFieldShell,
} from "@/app/components/AuthScreenLayout";
import GoogleSignInRow from "@/app/components/GoogleSignInRow";
import LiquidScreenBackground from "@/app/components/LiquidScreenBackground";
import { useAuth } from "@/app/context/AuthContext";
import { useAppleIdTokenAuth } from "@/app/hooks/useAppleIdTokenAuth";
import { useGoogleIdTokenAuth } from "@/app/hooks/useGoogleIdTokenAuth";
import { useAppTypography } from "@/app/hooks/useAppTypography";
import { usePalette } from "@/app/hooks/usePalette";
import { usePharmacy } from "@/app/store/PharmacyContext";
import {
  AUTH_VALIDATION,
  getEmailErrorMessageForSubmit,
  getEmailFieldHintForDisplay,
} from "@/app/lib/authValidators";
import { appHaptics } from "@/lib/appHaptics";

export default function LoginScreen() {
  const { height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { palette, isDark } = usePalette();
  const typo = useAppTypography();
  const { preferences } = usePharmacy();
  const { signIn, signInWithGoogleIdToken, signInWithApple, continueAsGuest } = useAuth();
  const { googleConfigured, ready: googleReady, promptForIdToken } = useGoogleIdTokenAuth();
  const { appleAvailable, promptForAppleIdentity } = useAppleIdTokenAuth();
  const passwordRef = useRef<TextInput>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [appleBusy, setAppleBusy] = useState(false);
  const [guestBusy, setGuestBusy] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [emailTouched, setEmailTouched] = useState(false);
  const [signInAttempted, setSignInAttempted] = useState(false);

  const fieldStyle = useMemo(
    () => authFieldShell(palette, typo.scale, isDark, { minimal: true }),
    [palette, typo.scale, isDark],
  );

  const labelInk = isDark ? palette.inkMuted : "rgba(61,54,72,0.55)";
  const linkColor = isDark ? AUTH_PALETTE.aquaAlt : "#2a7d8f";
  const placeholderColor = isDark ? palette.inkFaint : "rgba(61,54,72,0.38)";
  const dividerLine = isDark ? "rgba(255,255,255,0.1)" : "rgba(61,54,72,0.12)";
  const hintErrorColor = isDark ? "rgba(255, 165, 185, 0.95)" : "rgba(150, 45, 80, 0.92)";

  const emailFieldHint = getEmailFieldHintForDisplay(email, {
    emailTouched,
    submitAttempted: signInAttempted,
  });

  const ssoHeader = googleConfigured || appleAvailable;

  const onSubmit = useCallback(async () => {
    if (busy || guestBusy || appleBusy) return;
    setSignInAttempted(true);
    setBanner(null);
    const emailMsg = getEmailErrorMessageForSubmit(email);
    if (emailMsg) {
      setBanner(emailMsg);
      void appHaptics.impactAsync(ImpactFeedbackStyle.Medium);
      return;
    }
    if (!password) {
      setBanner("Enter your password.");
      void appHaptics.impactAsync(ImpactFeedbackStyle.Medium);
      return;
    }
    const e = email.trim().toLowerCase();
    setBusy(true);
    try {
      Keyboard.dismiss();
      await signIn(e, password);
      void appHaptics.notificationAsync(NotificationFeedbackType.Success);
      router.replace("/(tabs)");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not sign in.";
      setBanner(msg);
    } finally {
      setBusy(false);
    }
  }, [appleBusy, busy, guestBusy, email, password, router, signIn]);

  const onApple = useCallback(async () => {
    if (appleBusy || guestBusy || busy || googleBusy) return;
    setAppleBusy(true);
    try {
      const r = await promptForAppleIdentity();
      if (!r.ok) {
        if (r.reason === "unavailable") return;
        if (r.reason === "error" && r.message) {
          Alert.alert("Apple Sign In", r.message);
        }
        return;
      }
      Keyboard.dismiss();
      await signInWithApple({
        idToken: r.idToken,
        ...(r.firstName ? { firstName: r.firstName } : {}),
        ...(r.lastName ? { lastName: r.lastName } : {}),
      });
      void appHaptics.notificationAsync(NotificationFeedbackType.Success);
      router.replace("/(tabs)");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Apple sign-in failed.";
      Alert.alert("Apple Sign In", msg);
    } finally {
      setAppleBusy(false);
    }
  }, [
    appleBusy,
    guestBusy,
    busy,
    googleBusy,
    promptForAppleIdentity,
    router,
    signInWithApple,
  ]);

  const onGoogle = useCallback(async () => {
    if (googleBusy || !googleReady || guestBusy || appleBusy) return;
    setGoogleBusy(true);
    try {
      const r = await promptForIdToken();
      if (!r.ok) {
        if (r.reason === "misconfigured") {
          Alert.alert(
            "Google sign-in",
            "Add EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID (and iOS/Android client IDs) in your app env, and GOOGLE_CLIENT_IDS on the API.",
          );
        } else if (r.reason === "error" && r.message) {
          Alert.alert("Google sign-in", r.message);
        }
        return;
      }
      Keyboard.dismiss();
      await signInWithGoogleIdToken(r.idToken);
      void appHaptics.notificationAsync(NotificationFeedbackType.Success);
      router.replace("/(tabs)");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Google sign-in failed.";
      Alert.alert("Google sign-in", msg);
    } finally {
      setGoogleBusy(false);
    }
  }, [appleBusy, googleBusy, googleReady, guestBusy, promptForIdToken, router, signInWithGoogleIdToken]);

  const onGuest = useCallback(async () => {
    if (guestBusy || busy || googleBusy || appleBusy) return;
    setGuestBusy(true);
    try {
      Keyboard.dismiss();
      await continueAsGuest();
      void appHaptics.impactAsync(ImpactFeedbackStyle.Light);
      router.replace("/(tabs)");
    } catch (err) {
      Alert.alert("Could not continue", err instanceof Error ? err.message : "Please try again.");
    } finally {
      setGuestBusy(false);
    }
  }, [guestBusy, busy, googleBusy, appleBusy, continueAsGuest, router]);

  const reduceMotion = preferences.reduceMotion === true;
  const gutter = 24;

  return (
    <LiquidScreenBackground authAtmosphere>
      <ScrollView
        style={styles.fill}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets={Platform.OS === "ios"}
        keyboardDismissMode="on-drag"
        contentInsetAdjustmentBehavior="automatic"
        nestedScrollEnabled
        contentContainerStyle={[
          styles.scrollContent,
          {
            minHeight: windowHeight,
            paddingTop: insets.top + 18,
            paddingBottom: insets.bottom + 36,
            paddingHorizontal: gutter,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <AuthScreenLayout
          reduceMotion={reduceMotion}
          variant="minimal"
          footer={
            <Text style={[styles.footerText, { fontSize: Math.round(14 * typo.scale) }]}>
              <Text style={{ color: isDark ? palette.inkMuted : "rgba(61,54,72,0.55)", fontWeight: "500" }}>
                New here?{" "}
              </Text>
              <Link href="/(auth)/register" style={{ color: linkColor, fontWeight: "700" }}>
                Create account
              </Link>
            </Text>
          }
        >
          {ssoHeader ? (
            <>
              {appleAvailable ? (
                <AppleSignInRow
                  onPress={() => void onApple()}
                  disabled={appleBusy || busy || guestBusy || googleBusy}
                  busy={appleBusy}
                />
              ) : null}
              {appleAvailable && googleConfigured ? <View style={{ height: 10 }} /> : null}
              {googleConfigured ? (
                <GoogleSignInRow
                  onPress={() => void onGoogle()}
                  disabled={!googleReady || busy || guestBusy || appleBusy}
                  busy={googleBusy}
                />
              ) : null}
              <View style={styles.dividerRow}>
                <View style={[styles.dividerLine, { backgroundColor: dividerLine }]} />
              </View>
            </>
          ) : null}

          {banner ? (
            <View
              style={[
                styles.banner,
                {
                  borderColor: isDark ? "rgba(255,120,160,0.28)" : "rgba(255, 120, 160, 0.32)",
                  backgroundColor: isDark ? "rgba(42,30,44,0.88)" : "rgba(255, 250, 252, 0.94)",
                },
              ]}
              accessibilityRole="alert"
            >
              <Text
                style={{
                  color: isDark ? palette.ink : AUTH_PALETTE.ink,
                  fontSize: Math.round(13 * typo.scale),
                  fontWeight: "600",
                  lineHeight: 19,
                }}
              >
                {banner}
              </Text>
            </View>
          ) : null}

          <Text
            style={[
              styles.fieldLabel,
              { color: labelInk, fontSize: Math.round(12 * typo.scale) },
              !ssoHeader && !banner && styles.fieldLabelFirstInForm,
            ]}
          >
            Email
          </Text>
          <TextInput
            value={email}
            onChangeText={(t) => {
              setEmail(t);
              setBanner(null);
            }}
            onBlur={() => setEmailTouched(true)}
            maxLength={AUTH_VALIDATION.maxEmailLength}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            inputMode="email"
            textContentType="emailAddress"
            autoComplete="email"
            {...(Platform.OS === "android" ? ({ importantForAutofill: "yes" } as const) : {})}
            placeholder="you@example.com"
            placeholderTextColor={placeholderColor}
            style={fieldStyle}
            returnKeyType="next"
            enterKeyHint="next"
            blurOnSubmit={false}
            onSubmitEditing={() => passwordRef.current?.focus()}
          />
          {emailFieldHint ? (
            <Text
              style={[
                styles.fieldHint,
                { color: hintErrorColor, fontSize: Math.round(12 * typo.scale) },
              ]}
              accessibilityLiveRegion="polite"
            >
              {emailFieldHint}
            </Text>
          ) : null}

          <Text style={[styles.fieldLabel, styles.fieldLabelSpaced, { color: labelInk, fontSize: Math.round(12 * typo.scale) }]}>
            Password
          </Text>
          <AuthPasswordField
            ref={passwordRef}
            value={password}
            onChangeText={(t) => {
              setPassword(t);
              setBanner(null);
            }}
            inputAccessibilityLabel="Password"
            placeholderTextColor={placeholderColor}
            shellStyle={fieldStyle}
            visible={passwordVisible}
            onToggleVisible={() => setPasswordVisible((v) => !v)}
            autoComplete="password"
            textContentType="password"
            returnKeyType="go"
            enterKeyHint="go"
            blurOnSubmit
            onSubmitEditing={() => void onSubmit()}
          />

          <View style={styles.cta}>
            <AuthCtaButton
              title="Sign in"
              pendingTitle="Signing in…"
              onPress={() => void onSubmit()}
              busy={busy}
              disabled={googleBusy || guestBusy || appleBusy}
            />
          </View>

          <Pressable
            onPress={() => void onGuest()}
            disabled={guestBusy || busy || googleBusy || appleBusy}
            style={({ pressed }) => [
              styles.guestPressable,
              {
                opacity: guestBusy || busy || googleBusy || appleBusy ? 0.45 : pressed ? 0.85 : 1,
                borderColor: isDark ? "rgba(255, 185, 205, 0.28)" : "rgba(180, 200, 230, 0.55)",
                backgroundColor: isDark ? "rgba(255, 255, 255, 0.04)" : "rgba(255, 252, 254, 0.75)",
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Continue as guest"
            accessibilityHint="Start without a full account."
          >
            <Text style={[styles.guestTitle, { color: palette.ink, fontSize: Math.round(15 * typo.scale) }]}>
              {guestBusy ? "Opening…" : "Continue as guest"}
            </Text>
          </Pressable>
        </AuthScreenLayout>
      </ScrollView>
    </LiquidScreenBackground>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "flex-start",
  },
  fieldLabel: {
    fontWeight: "500",
    letterSpacing: 0.15,
    marginBottom: 7,
    marginTop: 2,
  },
  /** When the Google + divider block is hidden, add air above the first field. */
  fieldLabelFirstInForm: {
    marginTop: 10,
  },
  fieldLabelSpaced: { marginTop: 16 },
  fieldHint: {
    fontWeight: "500",
    marginTop: 6,
    lineHeight: 18,
  },
  banner: {
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 11,
    paddingHorizontal: 14,
    marginBottom: 14,
  },
  cta: { marginTop: 24 },
  footerText: {
    textAlign: "center",
    lineHeight: 22,
  },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 20,
    marginBottom: 10,
  },
  dividerLine: { flex: 1, height: StyleSheet.hairlineWidth },
  guestPressable: {
    marginTop: 18,
    borderWidth: 1,
    borderRadius: 16,
    paddingVertical: 13,
    paddingHorizontal: 16,
    alignItems: "center",
  },
  guestTitle: { fontWeight: "700", letterSpacing: 0.2 },
});
