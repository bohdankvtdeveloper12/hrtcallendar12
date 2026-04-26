import { Link, useRouter } from "expo-router";
import { ImpactFeedbackStyle, NotificationFeedbackType } from "expo-haptics";
import { useCallback, useMemo, useRef, useState } from "react";
import {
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
  getNameRowHintForDisplay,
  getNameSubmitError,
  getPasswordFieldHints,
  getRegisterPasswordSubmitError,
  normalizeEmailOrNull,
} from "@/app/lib/authValidators";
import { appHaptics } from "@/lib/appHaptics";

export default function RegisterScreen() {
  const { height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { palette, isDark } = usePalette();
  const typo = useAppTypography();
  const { preferences } = usePharmacy();
  const { signUp, signInWithGoogleIdToken, signInWithApple, continueAsGuest } = useAuth();
  const { googleConfigured, ready: googleReady, promptForIdToken } = useGoogleIdTokenAuth();
  const { appleAvailable, promptForAppleIdentity } = useAppleIdTokenAuth();

  const lastNameRef = useRef<TextInput>(null);
  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);
  const confirmPasswordRef = useRef<TextInput>(null);

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [appleBusy, setAppleBusy] = useState(false);
  const [guestBusy, setGuestBusy] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [confirmPasswordVisible, setConfirmPasswordVisible] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [firstTouched, setFirstTouched] = useState(false);
  const [lastTouched, setLastTouched] = useState(false);
  const [emailTouched, setEmailTouched] = useState(false);
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [confirmTouched, setConfirmTouched] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);

  const fieldStyle = useMemo(
    () => authFieldShell(palette, typo.scale, isDark, { minimal: true }),
    [palette, typo.scale, isDark],
  );

  const labelInk = isDark ? palette.inkMuted : "rgba(61,54,72,0.55)";
  const linkColor = isDark ? AUTH_PALETTE.aquaAlt : "#2a7d8f";
  const placeholderColor = isDark ? palette.inkFaint : "rgba(61,54,72,0.38)";
  const dividerLine = isDark ? "rgba(255,255,255,0.1)" : "rgba(61,54,72,0.12)";
  const hintErrorColor = isDark ? "rgba(255, 165, 185, 0.95)" : "rgba(150, 45, 80, 0.92)";

  const reduceMotion = preferences.reduceMotion === true;
  const gutter = 24;
  const ssoHeader = googleConfigured || appleAvailable;

  const nameRowHint = getNameRowHintForDisplay(firstName, lastName, {
    firstTouched,
    lastTouched,
    submitAttempted,
  });
  const emailFieldHint = getEmailFieldHintForDisplay(email, { emailTouched, submitAttempted });
  const passwordFieldHints = getPasswordFieldHints(password, passwordConfirm, {
    passwordTouched,
    confirmTouched,
    submitAttempted,
  });

  const onApple = useCallback(async () => {
    if (appleBusy || guestBusy || busy || googleBusy) return;
    setAppleBusy(true);
    setBanner(null);
    try {
      const r = await promptForAppleIdentity();
      if (!r.ok) {
        if (r.reason === "unavailable") return;
        if (r.reason === "error" && r.message) {
          setBanner(r.message);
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
      setBanner(err instanceof Error ? err.message : "Apple sign-up failed.");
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
    setBanner(null);
    try {
      const r = await promptForIdToken();
      if (!r.ok) {
        if (r.reason === "misconfigured") {
          setBanner("Google is not configured in this build. Add client IDs to env.");
        } else if (r.reason === "error" && r.message) {
          setBanner(r.message);
        }
        return;
      }
      Keyboard.dismiss();
      await signInWithGoogleIdToken(r.idToken);
      void appHaptics.notificationAsync(NotificationFeedbackType.Success);
      router.replace("/(tabs)");
    } catch (err) {
      setBanner(err instanceof Error ? err.message : "Google sign-up failed.");
    } finally {
      setGoogleBusy(false);
    }
  }, [appleBusy, googleBusy, googleReady, guestBusy, promptForIdToken, router, signInWithGoogleIdToken]);

  const onSubmit = useCallback(async () => {
    if (busy || guestBusy || appleBusy) return;
    setSubmitAttempted(true);
    const nameErr = getNameSubmitError(firstName, lastName);
    if (nameErr) {
      setBanner(nameErr);
      void appHaptics.impactAsync(ImpactFeedbackStyle.Medium);
      return;
    }
    const emailErr = getEmailErrorMessageForSubmit(email);
    if (emailErr) {
      setBanner(emailErr);
      void appHaptics.impactAsync(ImpactFeedbackStyle.Medium);
      return;
    }
    const passErr = getRegisterPasswordSubmitError(password, passwordConfirm);
    if (passErr) {
      setBanner(passErr);
      void appHaptics.impactAsync(ImpactFeedbackStyle.Medium);
      return;
    }
    const fn = firstName.trim();
    const ln = lastName.trim();
    const e = normalizeEmailOrNull(email);
    if (!e) {
      setBanner("Enter a valid email address.");
      return;
    }
    setBusy(true);
    setBanner(null);
    try {
      Keyboard.dismiss();
      await signUp({
        email: e,
        password,
        passwordConfirm,
        firstName: fn,
        lastName: ln,
      });
      void appHaptics.notificationAsync(NotificationFeedbackType.Success);
      router.replace("/(tabs)");
    } catch (err) {
      setBanner(err instanceof Error ? err.message : "Could not create account.");
    } finally {
      setBusy(false);
    }
  }, [appleBusy, busy, guestBusy, email, firstName, lastName, password, passwordConfirm, router, signUp]);

  const onGuest = useCallback(async () => {
    if (guestBusy || busy || googleBusy || appleBusy) return;
    setGuestBusy(true);
    setBanner(null);
    try {
      Keyboard.dismiss();
      await continueAsGuest();
      void appHaptics.impactAsync(ImpactFeedbackStyle.Light);
      router.replace("/(tabs)");
    } catch (err) {
      setBanner(err instanceof Error ? err.message : "Please try again.");
    } finally {
      setGuestBusy(false);
    }
  }, [guestBusy, busy, googleBusy, appleBusy, continueAsGuest, router]);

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
                Already have an account?{" "}
              </Text>
              <Link href="/(auth)/login" style={{ color: linkColor, fontWeight: "700" }}>
                Sign in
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
                  label="Sign up with Apple"
                />
              ) : null}
              {appleAvailable && googleConfigured ? <View style={{ height: 10 }} /> : null}
              {googleConfigured ? (
                <GoogleSignInRow
                  onPress={() => void onGoogle()}
                  disabled={!googleReady || busy || guestBusy || appleBusy}
                  busy={googleBusy}
                  label="Sign up with Google"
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
            Name
          </Text>
          <View style={styles.nameRow}>
            <TextInput
              value={firstName}
              onChangeText={(t) => {
                setFirstName(t);
                setBanner(null);
              }}
              onBlur={() => setFirstTouched(true)}
              maxLength={AUTH_VALIDATION.maxNameLength}
              autoCapitalize="words"
              textContentType="givenName"
              autoComplete="name-given"
              placeholder="First"
              placeholderTextColor={placeholderColor}
              style={[fieldStyle, styles.nameHalf]}
              returnKeyType="next"
              enterKeyHint="next"
              blurOnSubmit={false}
              onSubmitEditing={() => lastNameRef.current?.focus()}
            />
            <TextInput
              ref={lastNameRef}
              value={lastName}
              onChangeText={(t) => {
                setLastName(t);
                setBanner(null);
              }}
              onBlur={() => setLastTouched(true)}
              maxLength={AUTH_VALIDATION.maxNameLength}
              autoCapitalize="words"
              textContentType="familyName"
              autoComplete="name-family"
              placeholder="Last"
              placeholderTextColor={placeholderColor}
              style={[fieldStyle, styles.nameHalf]}
              returnKeyType="next"
              enterKeyHint="next"
              blurOnSubmit={false}
              onSubmitEditing={() => emailRef.current?.focus()}
            />
          </View>
          {nameRowHint ? (
            <Text
              style={[styles.fieldHint, { color: hintErrorColor, fontSize: Math.round(12 * typo.scale) }]}
              accessibilityLiveRegion="polite"
            >
              {nameRowHint}
            </Text>
          ) : null}

          <Text style={[styles.fieldLabel, styles.fieldLabelSpaced, { color: labelInk, fontSize: Math.round(12 * typo.scale) }]}>
            Email
          </Text>
          <TextInput
            ref={emailRef}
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
              style={[styles.fieldHint, { color: hintErrorColor, fontSize: Math.round(12 * typo.scale) }]}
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
            onBlur={() => setPasswordTouched(true)}
            inputAccessibilityLabel="New password"
            placeholderTextColor={placeholderColor}
            shellStyle={fieldStyle}
            visible={passwordVisible}
            onToggleVisible={() => setPasswordVisible((v) => !v)}
            autoComplete="password-new"
            textContentType="newPassword"
            passwordRules={AUTH_VALIDATION.iosPasswordRules}
            returnKeyType="next"
            enterKeyHint="next"
            blurOnSubmit={false}
            onSubmitEditing={() => confirmPasswordRef.current?.focus()}
          />
          {passwordFieldHints.password ? (
            <Text
              style={[styles.fieldHint, { color: hintErrorColor, fontSize: Math.round(12 * typo.scale) }]}
              accessibilityLiveRegion="polite"
            >
              {passwordFieldHints.password}
            </Text>
          ) : null}
          <Text style={[styles.fieldLabel, styles.fieldLabelSpaced, { color: labelInk, fontSize: Math.round(12 * typo.scale) }]}>
            Confirm password
          </Text>
          <AuthPasswordField
            ref={confirmPasswordRef}
            value={passwordConfirm}
            onChangeText={(t) => {
              setPasswordConfirm(t);
              setBanner(null);
            }}
            onBlur={() => setConfirmTouched(true)}
            placeholder="Confirm password"
            inputAccessibilityLabel="Confirm password"
            placeholderTextColor={placeholderColor}
            shellStyle={fieldStyle}
            visible={confirmPasswordVisible}
            onToggleVisible={() => setConfirmPasswordVisible((v) => !v)}
            autoComplete="password-new"
            textContentType="newPassword"
            passwordRules={AUTH_VALIDATION.iosPasswordRules}
            returnKeyType="go"
            enterKeyHint="go"
            blurOnSubmit
            onSubmitEditing={() => void onSubmit()}
          />
          {passwordFieldHints.confirm ? (
            <Text
              style={[styles.fieldHint, { color: hintErrorColor, fontSize: Math.round(12 * typo.scale) }]}
              accessibilityLiveRegion="polite"
            >
              {passwordFieldHints.confirm}
            </Text>
          ) : null}

          <View style={styles.cta}>
            <AuthCtaButton
              title="Create account"
              pendingTitle="Creating account…"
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
  fieldLabelFirstInForm: {
    marginTop: 10,
  },
  fieldLabelSpaced: { marginTop: 16 },
  fieldHint: {
    fontWeight: "500",
    marginTop: 6,
    lineHeight: 18,
  },
  nameRow: { flexDirection: "row", gap: 10 },
  nameHalf: { flex: 1, minWidth: 0 },
  cta: { marginTop: 24 },
  footerText: {
    textAlign: "center",
    lineHeight: 22,
  },
  banner: {
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 11,
    paddingHorizontal: 14,
    marginBottom: 14,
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
