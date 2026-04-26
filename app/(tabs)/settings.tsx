import { type ReactNode, useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text as RNText,
  type TextProps,
  View,
  useWindowDimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Constants from "expo-constants";
import { useFocusEffect, useRouter } from "expo-router";
import {
  Bell,
  BookOpen,
  ChevronRight,
  Cloud,
  Download,
  ExternalLink,
  FileText,
  LogOut,
  Mail,
  Shield,
  Stethoscope,
  Vibrate,
} from "lucide-react-native";

import AppButton from "../components/AppButton";
import AppShellTabHeader from "../components/AppShellTabHeader";
import AuthPasswordField from "../components/AuthPasswordField";
import { authFieldShell } from "../components/AuthScreenLayout";
import GlassCard from "../components/GlassCard";
import LiquidGlassThemeSwitch from "../components/LiquidGlassThemeSwitch";
import LiquidScreenBackground from "../components/LiquidScreenBackground";
import TabSceneSlide from "../components/TabSceneSlide";
import { useLiquidGlassSurface } from "../context/LiquidGlassAccess";
import { useAppTypography } from "../hooks/useAppTypography";
import { usePalette } from "../hooks/usePalette";
import { usePharmacyStore } from "../store/usePharmacyStore";
import { useAuth } from "@/app/context/AuthContext";
import { authDeleteAccount, formatGuestUserHandle } from "@/app/lib/authApi";
import { formatLabsExportText } from "../lib/insights";
import { eraseAllSchedulesForCurrentUser } from "@/lib/eraseUserSchedules";
import { buildPharmacyExportJson } from "@/lib/exportPharmacySnapshot";
import { LEGAL_PUBLIC_ENV, readLegalUrl } from "@/app/lib/legalUrls";
import type { AppTheme } from "../styles/designTokens";

type SettingsStyles = ReturnType<typeof createSettingsStyles>;

/** No long-press text selection on this screen (cleaner Account UI). */
function SettingsText({ style, children, ...rest }: TextProps) {
  return (
    <RNText
      selectable={false}
      {...rest}
      style={[Platform.OS === "web" && ({ userSelect: "none" } as const), style]}
    >
      {children}
    </RNText>
  );
}

function createSettingsStyles(t: AppTheme, isDark: boolean) {
  return StyleSheet.create({
    root: { flex: 1 },
    /** Match Today / Plan tab horizontal inset (`layout.tabScreenPadH`). */
    content: { paddingHorizontal: t.layout.tabScreenPadH },
    groupLabel: {
      marginTop: 22,
      marginBottom: 10,
      fontWeight: "800",
      color: t.inkMuted,
      letterSpacing: 0.2,
    },
    profileHero: {
      borderRadius: 22,
      paddingVertical: 2,
    },
    appearanceRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      minHeight: 52,
    },
    chip: {
      flex: 1,
      minWidth: "30%",
      paddingVertical: 12,
      borderRadius: 14,
      borderWidth: t.outline.width,
      borderColor: t.outline.soft,
      backgroundColor: t.glass.frost,
      alignItems: "center",
    },
    chipOn: {
      backgroundColor: t.accent.yellow,
      borderColor: t.outline.color,
    },
    chipTxt: { fontWeight: "900", color: t.ink, fontSize: 13 },
    chipTxtOn: { color: t.ink },
    switchRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    switchTxt: { flex: 1 },
    switchTitle: { fontWeight: "900", color: t.ink },
    switchSub: { marginTop: 4, fontWeight: "600", color: t.inkMuted },
    body: {
      fontWeight: "600",
      color: t.inkMuted,
      lineHeight: 22,
      marginBottom: 14,
    },
    danger: {
      paddingVertical: 12,
      alignItems: "center",
      borderRadius: 12,
      borderWidth: t.outline.width,
      borderColor: isDark ? "rgba(248,113,113,0.55)" : "#e11d48",
      backgroundColor: isDark ? "rgba(127,29,29,0.4)" : "#fff1f2",
    },
    dangerDisabled: { opacity: 0.55 },
    dangerTxt: {
      fontWeight: "900",
      color: isDark ? "#fecaca" : "#be123c",
    },
    meta: {
      fontWeight: "600",
      color: t.inkMuted,
      lineHeight: 20,
    },
    accountHead: {
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      marginBottom: 12,
    },
    avatarRing: {
      width: 58,
      height: 58,
      borderRadius: 29,
      padding: 3,
    },
    avatarInner: {
      flex: 1,
      borderRadius: 26,
      alignItems: "center",
      justifyContent: "center",
    },
    avatarTxt: { fontWeight: "900" },
    accountMeta: { flex: 1, minWidth: 0 },
    accountHint: { fontWeight: "600", lineHeight: 20 },
    bentoRow: {
      flexDirection: "row",
      gap: 12,
      marginBottom: 12,
    },
    bentoCol: {
      flex: 1,
      minWidth: 0,
    },
    bentoColFull: {
      width: "100%",
      marginBottom: 12,
    },
    linkRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingVertical: 4,
    },
    linkTitle: { fontWeight: "900", color: t.ink, flex: 1 },
    linkChev: { fontWeight: "800", color: t.inkMuted, fontSize: 18 },
    sectionTitleRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      marginTop: 26,
      marginBottom: 12,
    },
    sectionTitleRowFirst: {
      marginTop: 8,
    },
    lfDivider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: t.outline.soft,
      marginVertical: 12,
    },
    lfSectionLabel: {
      fontWeight: "800",
      color: t.inkMuted,
      fontSize: 12,
      letterSpacing: 0.35,
      textTransform: "uppercase" as const,
      marginBottom: 10,
      marginTop: 2,
    },
    lfChipRow: {
      flexDirection: "row",
      gap: 10,
    },
    sectionAccent: {
      width: 3,
      height: 15,
      borderRadius: 2,
    },
    syncPill: {
      alignSelf: "flex-start",
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 999,
      borderWidth: t.outline.width,
      borderColor: t.outline.soft,
      backgroundColor: t.glass.frost,
      marginBottom: 14,
    },
    syncDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    textLinkBtn: {
      alignSelf: "flex-start",
      paddingVertical: 10,
      paddingHorizontal: 2,
    },
    textLinkLabel: { fontWeight: "800", fontSize: 14 },
    navRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingVertical: 13,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: t.outline.soft,
    },
    navRowFirst: {
      borderTopWidth: 0,
      paddingTop: 2,
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: "rgba(12, 10, 18, 0.55)",
      justifyContent: "center",
      paddingHorizontal: 22,
    },
    modalCard: {
      borderRadius: 22,
      padding: 20,
      borderWidth: t.outline.width,
      borderColor: t.outline.soft,
      backgroundColor: isDark ? "rgba(34,30,44,0.97)" : "rgba(255,252,255,0.98)",
      maxWidth: 440,
      width: "100%",
      alignSelf: "center",
    },
    modalTitle: { fontWeight: "900", color: t.ink, fontSize: 18, marginBottom: 10 },
    modalBody: {
      fontWeight: "600",
      color: t.inkMuted,
      lineHeight: 21,
      fontSize: 14,
      marginBottom: 14,
    },
    modalActions: { flexDirection: "row", gap: 10, marginTop: 6 },
    modalActionGrow: { flex: 1 },
  });
}

function SettingsSectionTitle({
  children,
  typoScale,
  palette,
  styles,
  first,
}: {
  children: string;
  typoScale: number;
  palette: AppTheme;
  styles: SettingsStyles;
  first?: boolean;
}) {
  return (
    <View
      style={[styles.sectionTitleRow, first ? styles.sectionTitleRowFirst : undefined]}
      accessibilityRole="header"
    >
      <View style={[styles.sectionAccent, { backgroundColor: palette.accent.pink }]} />
      <SettingsText
        style={[
          styles.groupLabel,
          {
            marginTop: 0,
            marginBottom: 0,
            fontSize: Math.round(13 * typoScale),
            color: palette.ink,
            flex: 1,
          },
        ]}
      >
        {children}
      </SettingsText>
    </View>
  );
}

export default function SettingsTab() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { width: winW } = useWindowDimensions();
  const twoCol = winW >= 400;
  const { user, token, signOut, isGuest } = useAuth();
  /** Google-only accounts have no password on the server. */
  const deleteNeedsPassword = user?.hasPassword !== false;
  const { palette, isDark } = usePalette();
  const styles = useMemo(
    () => createSettingsStyles(palette, isDark),
    [palette, isDark],
  );
  const typo = useAppTypography();
  const [erasing, setErasing] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deletePwVisible, setDeletePwVisible] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const fieldStyle = useMemo(
    () => authFieldShell(palette, typo.scale, isDark),
    [palette, typo.scale, isDark],
  );
  const privacyPolicyUrl = useMemo(
    () => readLegalUrl(process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL),
    [],
  );
  const termsOfServiceUrl = useMemo(
    () => readLegalUrl(process.env.EXPO_PUBLIC_TERMS_OF_SERVICE_URL),
    [],
  );
  const {
    preferences,
    selectedDate,
    data,
    regimens,
    templates,
    setSortBy,
    setReduceMotion,
    setHapticsEnabled,
    setDoseRemindersEnabled,
    setPlanRemindersEnabled,
    setWeekStartsOn,
    clearAllData,
    supplies,
    healthLogs,
  } = usePharmacyStore();
  const { reduceTransparency } = useLiquidGlassSurface();

  const exportHealthLogs = async () => {
    const end = new Date().toISOString().split("T")[0];
    const startD = new Date();
    startD.setDate(startD.getDate() - 180);
    const start = startD.toISOString().split("T")[0];
    const message = formatLabsExportText(healthLogs, start, end);
    try {
      await Share.share({ message });
    } catch {
      /* dismissed */
    }
  };

  const openSystemSettings = () => {
    void Linking.openSettings();
  };

  const confirmClear = () => {
    const cloud =
      token != null
        ? " Pharmacy data, local Plan Board, and your cloud board will be cleared."
        : " Pharmacy data and local Plan Board will be cleared.";
    Alert.alert("Erase all schedules?", `This cannot be undone.${cloud}`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Erase",
        style: "destructive",
        onPress: () => {
          void (async () => {
            setErasing(true);
            try {
              await eraseAllSchedulesForCurrentUser({
                clearPharmacy: clearAllData,
                userId: user?.id ?? null,
                token,
                onSessionExpired: () => {
                  void signOut();
                },
              });
            } finally {
              setErasing(false);
            }
          })();
        },
      },
    ]);
  };

  const confirmLogout = () => {
    if (isGuest) {
      Alert.alert(
        "Log out of guest account?",
        "You can create a full account or sign in any time. Your guest profile stays on the server until you delete the cloud account.",
        [
          { text: "Stay", style: "cancel" },
          {
            text: "Log out",
            style: "destructive",
            onPress: () => {
              void signOut().then(() => router.replace("/(auth)/login"));
            },
          },
        ],
      );
      return;
    }
    Alert.alert(
      "Log out?",
      "You can sign in again any time. Schedules on this device are not deleted when you log out.",
      [
        { text: "Stay signed in", style: "cancel" },
        {
          text: "Log out",
          style: "destructive",
          onPress: () => {
            void signOut().then(() => router.replace("/(auth)/login"));
          },
        },
      ],
    );
  };

  const initials = useMemo(() => {
    if (!user) return "";
    if (user.isGuest) {
      return formatGuestUserHandle(user).slice(0, 2).toUpperCase() || "G?";
    }
    const a = user.firstName.trim().charAt(0);
    const b = user.lastName.trim().charAt(0);
    return `${a}${b}`.toUpperCase() || "?";
  }, [user]);

  const accountDisplayName = useMemo(() => {
    if (!user) return "";
    if (user.isGuest) return formatGuestUserHandle(user);
    return `${user.firstName} ${user.lastName}`.trim();
  }, [user]);

  const appVersion =
    Constants.expoConfig?.version ??
    (Constants as { nativeAppVersion?: string }).nativeAppVersion ??
    "—";
  const buildNumber =
    (Constants as { expoConfig?: { ios?: { buildNumber?: string } } }).expoConfig
      ?.ios?.buildNumber ??
    (Constants as { nativeBuildVersion?: string }).nativeBuildVersion ??
    null;

  const [notifPerm, setNotifPerm] = useState<string | null>(null);

  const refreshNotifPermission = useCallback(() => {
    if (Platform.OS === "web") {
      setNotifPerm(null);
      return;
    }
    void import("expo-notifications").then((N) => {
      N.getPermissionsAsync()
        .then(({ status }) => setNotifPerm(status))
        .catch(() => setNotifPerm("unknown"));
    });
  }, []);

  useFocusEffect(
    useCallback(() => {
      refreshNotifPermission();
    }, [refreshNotifPermission]),
  );

  const notifPermLabel = useMemo(() => {
    if (Platform.OS === "web") return null;
    if (notifPerm == null) return "Checking…";
    if (notifPerm === "granted") return "Allowed";
    if (notifPerm === "denied") return "Denied — tap below to enable in system settings";
    if (notifPerm === "undetermined") return "Not decided yet";
    return notifPerm;
  }, [notifPerm]);

  const exportPharmacyJson = async () => {
    const json = buildPharmacyExportJson({
      selectedDate,
      data,
      regimens,
      healthLogs,
      supplies,
      templates,
    });
    try {
      await Share.share({
        message: json,
        title: "Pharmacy data export",
      });
    } catch {
      /* dismissed */
    }
  };

  const openPrivacyOverview = () => {
    Alert.alert(
      "Privacy",
      "Pharmacy schedules, health logs, and supplies are stored on this device. " +
        "When you sign in, your Plan Board can sync to our servers for backup across devices. " +
        "We do not sell your data. You can erase local data from Data & exports or delete your cloud account from Profile.",
      [{ text: "OK" }],
    );
  };

  const openFeedbackMail = () => {
    const raw = process.env.EXPO_PUBLIC_SUPPORT_EMAIL?.trim() ?? "";
    const to = raw && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw) ? raw : "";
    const q = `subject=${encodeURIComponent("HRT Calendar feedback")}&body=${encodeURIComponent(
      `\n\n— App v${appVersion} (${Platform.OS})`,
    )}`;
    void Linking.openURL(to ? `mailto:${to}?${q}` : `mailto:?${q}`);
  };

  const openHostedLegal = (url: string | null, title: string, envKey: string) => {
    if (!url) {
      Alert.alert(
        title,
        `Set ${envKey} in your Expo env (e.g. .env or EAS Secrets) to a public https:// URL — for example a page on your marketing site, Notion (public link), GitHub Pages, or Cloudflare Pages.`,
        [{ text: "OK" }],
      );
      return;
    }
    void Linking.openURL(url);
  };

  const openMedicalDisclaimer = () => {
    Alert.alert(
      "Not medical advice",
      "HRT Calendar helps you organize doses and notes. It does not diagnose, treat, or replace care from a licensed clinician. Always follow professional medical advice.",
      [{ text: "OK" }],
    );
  };

  const closeDeleteModal = () => {
    setDeleteOpen(false);
    setDeletePassword("");
    setDeletePwVisible(false);
  };

  const submitDeleteAccount = () => {
    if (!token) return;
    const pw = deletePassword.trim();
    if (deleteNeedsPassword && pw.length < 1) {
      Alert.alert(
        "Password required",
        "Enter your current password to confirm that you want to delete your cloud account.",
      );
      return;
    }
    void (async () => {
      setDeleteBusy(true);
      try {
        await authDeleteAccount(token, deleteNeedsPassword ? pw : undefined);
        closeDeleteModal();
        await signOut();
        Alert.alert(
          "Account deleted",
          "Your cloud profile and Plan Board backup are removed. Pharmacy data on this device was not changed.",
          [{ text: "OK", onPress: () => router.replace("/(auth)/login") }],
        );
      } catch (e) {
        Alert.alert("Could not delete account", e instanceof Error ? e.message : "Try again.");
      } finally {
        setDeleteBusy(false);
      }
    })();
  };

  const Row = ({ children }: { children: ReactNode }) => (
    <View
      style={[
        styles.bentoRow,
        !twoCol && { flexDirection: "column" },
      ]}
    >
      {children}
    </View>
  );

  const Col = ({ children }: { children: ReactNode }) => (
    <View style={twoCol ? styles.bentoCol : { width: "100%" }}>{children}</View>
  );

  return (
    <LiquidScreenBackground>
      <TabSceneSlide>
        <View style={styles.root}>
          <Modal
            visible={deleteOpen}
            transparent
            animationType="fade"
            onRequestClose={closeDeleteModal}
          >
            <KeyboardAvoidingView
              behavior={Platform.OS === "ios" ? "padding" : undefined}
              style={styles.modalBackdrop}
            >
              <View style={styles.modalCard}>
                <SettingsText style={[styles.modalTitle, { fontSize: Math.round(18 * typo.scale) }]}>
                  Delete cloud account?
                </SettingsText>
                <SettingsText style={[styles.modalBody, { fontSize: Math.round(14 * typo.scale) }]}>
                  {deleteNeedsPassword
                    ? "This permanently removes your login, profile, and synced Plan Board from our servers. Pharmacy data stored on this device is not deleted."
                    : "This permanently removes your Google-linked profile and synced Plan Board from our servers. Pharmacy data on this device is not deleted. Tap Delete to confirm."}
                </SettingsText>
                {deleteNeedsPassword ? (
                  <AuthPasswordField
                    value={deletePassword}
                    onChangeText={setDeletePassword}
                    placeholder="Current password"
                    placeholderTextColor={palette.inkMuted}
                    shellStyle={fieldStyle}
                    visible={deletePwVisible}
                    onToggleVisible={() => setDeletePwVisible((v) => !v)}
                    autoComplete="password"
                    textContentType="password"
                  />
                ) : null}
                <View style={styles.modalActions}>
                  <View style={styles.modalActionGrow}>
                    <AppButton
                      title="Cancel"
                      variant="ghost"
                      onPress={closeDeleteModal}
                      disabled={deleteBusy}
                    />
                  </View>
                  <View style={styles.modalActionGrow}>
                    {deleteBusy ? (
                      <View style={{ alignItems: "center", justifyContent: "center", minHeight: 48 }}>
                        <ActivityIndicator color={palette.accent.pinkDark} />
                      </View>
                    ) : (
                      <AppButton title="Delete" variant="danger" onPress={submitDeleteAccount} />
                    )}
                  </View>
                </View>
              </View>
            </KeyboardAvoidingView>
          </Modal>
          <ScrollView
            contentContainerStyle={[
              styles.content,
              {
                paddingTop: insets.top + palette.layout.tabScreenPadTopExtra,
                paddingBottom: insets.bottom + 100,
              },
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <AppShellTabHeader
              paddingTop={0}
              subtitle="Account, sync, and preferences"
            />

            <SettingsSectionTitle typoScale={typo.scale} palette={palette} styles={styles} first>
              Profile
            </SettingsSectionTitle>
            <View style={[styles.bentoColFull, styles.profileHero]}>
              <GlassCard variant="pink" glass intensity={isDark ? 34 : 46} sheenOpacity={0.48}>
                {user ? (
                  <>
                    <View style={styles.accountHead}>
                      <LinearGradient
                        colors={[palette.accent.pink, palette.surface.sky]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={styles.avatarRing}
                      >
                        <View
                          style={[
                            styles.avatarInner,
                            { backgroundColor: palette.surface.white },
                          ]}
                        >
                          <SettingsText
                            style={[
                              styles.avatarTxt,
                              {
                                fontSize: Math.round(17 * typo.scale),
                                color: palette.accent.pinkDark,
                              },
                            ]}
                          >
                            {initials}
                          </SettingsText>
                        </View>
                      </LinearGradient>
                      <View style={styles.accountMeta}>
                        <SettingsText
                          style={[
                            styles.switchTitle,
                            {
                              fontSize: Math.round(18 * typo.scale),
                              marginBottom: 4,
                            },
                          ]}
                        >
                          {accountDisplayName}
                        </SettingsText>
                        <SettingsText
                          style={[
                            styles.body,
                            {
                              fontSize: Math.round(14 * typo.scale),
                              marginBottom: 0,
                              opacity: 0.88,
                            },
                          ]}
                        >
                          {user.email}
                        </SettingsText>
                        {isGuest ? (
                          <SettingsText
                            style={[
                              styles.accountHint,
                              {
                                fontSize: Math.round(12 * typo.scale),
                                color: palette.inkMuted,
                                marginTop: 4,
                                marginBottom: 0,
                                lineHeight: 16,
                              },
                            ]}
                          >
                            Guest account ·{" "}
                            {token
                              ? "Plan Board syncs to the cloud"
                              : "Sign in again to sync if your session ended"}
                          </SettingsText>
                        ) : null}
                      </View>
                    </View>
                    <View style={styles.syncPill}>
                      <View
                        style={[
                          styles.syncDot,
                          {
                            backgroundColor: token
                              ? palette.accent.mint
                              : palette.inkFaint,
                          },
                        ]}
                      />
                      <Cloud size={16} color={palette.accent.pinkDark} strokeWidth={2.2} />
                      <SettingsText
                        style={[
                          styles.accountHint,
                          {
                            fontSize: Math.round(12 * typo.scale),
                            color: palette.ink,
                            flex: 1,
                            marginBottom: 0,
                          },
                        ]}
                      >
                        {(() => {
                          if (!token) {
                            return "Local session only · sign in again to sync";
                          }
                          if (isGuest) {
                            return "Plan Board sync · " + formatGuestUserHandle(user);
                          }
                          return "Plan Board sync · signed in";
                        })()}
                      </SettingsText>
                    </View>
                    <SettingsText
                      style={[
                        styles.accountHint,
                        {
                          fontSize: Math.round(12 * typo.scale),
                          color: palette.inkMuted,
                          marginBottom: 16,
                          lineHeight: 18,
                        },
                      ]}
                    >
                      Pharmacy schedules, logs, and supplies stay on this device unless you export them.
                    </SettingsText>
                    {isGuest ? (
                      <>
                        <AppButton
                          title="Create a full account"
                          variant="primary"
                          onPress={() => router.push("/(auth)/register")}
                        />
                        <View style={{ height: 10 }} />
                        <AppButton
                          title="Sign in with another account"
                          variant="secondary"
                          onPress={() => router.push("/(auth)/login")}
                        />
                        <View style={{ height: 10 }} />
                      </>
                    ) : null}
                    <AppButton
                      title="Log out"
                      variant="secondary"
                      icon={
                        <LogOut
                          size={20}
                          color={palette.accent.pinkDark}
                          strokeWidth={2.4}
                        />
                      }
                      onPress={confirmLogout}
                    />
                    {user && token ? (
                      <Pressable
                        onPress={() => setDeleteOpen(true)}
                        style={styles.textLinkBtn}
                        accessibilityRole="button"
                        accessibilityLabel="Delete cloud account"
                      >
                        <SettingsText
                          style={[
                            styles.textLinkLabel,
                            { fontSize: Math.round(14 * typo.scale), color: palette.accent.coral },
                          ]}
                        >
                          Delete cloud account…
                        </SettingsText>
                      </Pressable>
                    ) : null}
                  </>
                ) : (
                  <View>
                    <SettingsText
                      style={[
                        styles.body,
                        { fontSize: Math.round(14 * typo.scale), marginBottom: 16 },
                      ]}
                    >
                      Sign in to sync your Plan Board across devices. Pharmacy data always stays on this
                      phone first.
                    </SettingsText>
                    <AppButton
                      title="Sign in"
                      variant="primary"
                      onPress={() => router.push("/(auth)/login")}
                    />
                  </View>
                )}
              </GlassCard>
            </View>

            <SettingsSectionTitle typoScale={typo.scale} palette={palette} styles={styles}>
              Look & feel
            </SettingsSectionTitle>
            <View style={styles.bentoColFull}>
              <GlassCard variant="white" glass intensity={42} sheenOpacity={0.42}>
                <View style={styles.appearanceRow}>
                  <View style={styles.switchTxt}>
                    <SettingsText
                      style={[
                        styles.switchTitle,
                        { fontSize: Math.round(16 * typo.scale) },
                      ]}
                    >
                      Dark mode
                    </SettingsText>
                    <SettingsText
                      style={[
                        styles.switchSub,
                        {
                          fontSize: Math.round(12 * typo.scale),
                          marginTop: 3,
                          lineHeight: 16,
                        },
                      ]}
                    >
                      Match system lighting or choose manually.
                    </SettingsText>
                  </View>
                  <LiquidGlassThemeSwitch />
                </View>

                <View style={styles.lfDivider} />

                <SettingsText style={[styles.lfSectionLabel, { fontSize: Math.round(11 * typo.scale) }]}>
                  Week starts on
                </SettingsText>
                <View style={styles.lfChipRow}>
                  <SortChip
                    s={styles}
                    label="Sunday"
                    active={preferences.weekStartsOn !== "monday"}
                    onPress={() => setWeekStartsOn("sunday")}
                  />
                  <SortChip
                    s={styles}
                    label="Monday"
                    active={preferences.weekStartsOn === "monday"}
                    onPress={() => setWeekStartsOn("monday")}
                  />
                </View>

                <View style={styles.lfDivider} />

                <View style={styles.switchRow}>
                  <View style={styles.switchTxt}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <Vibrate size={18} color={palette.accent.pinkDark} strokeWidth={2.2} />
                      <SettingsText
                        style={[styles.switchTitle, { fontSize: Math.round(15 * typo.scale) }]}
                      >
                        Haptics
                      </SettingsText>
                    </View>
                    <SettingsText
                      style={[
                        styles.switchSub,
                        { fontSize: Math.round(12 * typo.scale), lineHeight: 16 },
                      ]}
                    >
                      Light taps on buttons and board actions.
                    </SettingsText>
                  </View>
                  <Switch
                    value={preferences.hapticsEnabled !== false}
                    onValueChange={setHapticsEnabled}
                    trackColor={{
                      false: palette.outline.soft,
                      true: palette.accent.pink,
                    }}
                    thumbColor={palette.surface.white}
                  />
                </View>

                <View style={styles.lfDivider} />

                <View style={styles.switchRow}>
                  <View style={styles.switchTxt}>
                    <SettingsText
                      style={[styles.switchTitle, { fontSize: Math.round(15 * typo.scale) }]}
                    >
                      Reduce motion
                    </SettingsText>
                    <SettingsText
                      style={[
                        styles.switchSub,
                        { fontSize: Math.round(12 * typo.scale), lineHeight: 16 },
                      ]}
                    >
                      Softer transitions when your system prefers less motion.
                    </SettingsText>
                  </View>
                  <Switch
                    value={preferences.reduceMotion === true}
                    onValueChange={setReduceMotion}
                    trackColor={{
                      false: palette.outline.soft,
                      true: palette.accent.pink,
                    }}
                    thumbColor={palette.surface.white}
                  />
                </View>

                <View style={styles.lfDivider} />

                <SettingsText style={[styles.lfSectionLabel, { fontSize: Math.round(11 * typo.scale) }]}>
                  Today tab order
                </SettingsText>
                <View style={styles.lfChipRow}>
                  <SortChip
                    s={styles}
                    label="By time"
                    active={preferences.sortBy === "time"}
                    onPress={() => setSortBy("time")}
                  />
                  <SortChip
                    s={styles}
                    label="Added order"
                    active={preferences.sortBy === "added"}
                    onPress={() => setSortBy("added")}
                  />
                </View>
              </GlassCard>
            </View>

            <SettingsSectionTitle typoScale={typo.scale} palette={palette} styles={styles}>
              Reminders & notifications
            </SettingsSectionTitle>
            <View style={styles.bentoColFull}>
              <GlassCard variant="mint" glass intensity={36}>
                <View style={styles.switchRow}>
                  <View style={styles.switchTxt}>
                    <SettingsText
                      style={[
                        styles.switchTitle,
                        { fontSize: Math.round(15 * typo.scale) },
                      ]}
                    >
                      Dose reminders
                    </SettingsText>
                    <SettingsText
                      style={[
                        styles.switchSub,
                        { fontSize: Math.round(12 * typo.scale), lineHeight: 16 },
                      ]}
                    >
                      Schedule local alerts for recurring regimens.
                    </SettingsText>
                  </View>
                  <Switch
                    value={preferences.doseRemindersEnabled !== false}
                    onValueChange={(v) => {
                      setDoseRemindersEnabled(v);
                      refreshNotifPermission();
                    }}
                    trackColor={{
                      false: palette.outline.soft,
                      true: palette.accent.pink,
                    }}
                    thumbColor={palette.surface.white}
                  />
                </View>
                <View style={styles.switchRow}>
                  <View style={styles.switchTxt}>
                    <SettingsText
                      style={[
                        styles.switchTitle,
                        { fontSize: Math.round(15 * typo.scale) },
                      ]}
                    >
                      Plan time alerts
                    </SettingsText>
                    <SettingsText
                      style={[
                        styles.switchSub,
                        { fontSize: Math.round(12 * typo.scale), lineHeight: 16 },
                      ]}
                    >
                      Local alerts for Plan items that have a time (link a time bubble to your
                      task or reminder).
                    </SettingsText>
                  </View>
                  <Switch
                    value={preferences.planRemindersEnabled !== false}
                    onValueChange={(v) => {
                      setPlanRemindersEnabled(v);
                      refreshNotifPermission();
                    }}
                    trackColor={{
                      false: palette.outline.soft,
                      true: palette.accent.pink,
                    }}
                    thumbColor={palette.surface.white}
                  />
                </View>
                {Platform.OS !== "web" ? (
                  <SettingsText
                    style={[
                      styles.meta,
                      {
                        fontSize: Math.round(11 * typo.scale),
                        marginTop: 8,
                        marginBottom: 12,
                      },
                    ]}
                  >
                    Notifications: {notifPermLabel}
                  </SettingsText>
                ) : (
                  <SettingsText
                    style={[
                      styles.meta,
                      { fontSize: Math.round(12 * typo.scale), marginTop: 8, marginBottom: 12 },
                    ]}
                  >
                    Notifications are limited on web.
                  </SettingsText>
                )}
                <Pressable
                  onPress={openSystemSettings}
                  accessibilityRole="button"
                  accessibilityLabel="Open system notification settings"
                  style={[
                    styles.chip,
                    {
                      flex: 0,
                      minWidth: undefined,
                      width: "100%",
                      flexDirection: "row",
                      justifyContent: "space-between",
                      alignItems: "center",
                      paddingHorizontal: 14,
                    },
                  ]}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                    <Bell size={18} color={palette.accent.pinkDark} strokeWidth={2.2} />
                    <SettingsText style={[styles.chipTxt, { fontSize: Math.round(14 * typo.scale) }]}>
                      Open system settings
                    </SettingsText>
                  </View>
                  <ChevronRight size={20} color={palette.inkMuted} strokeWidth={2.4} />
                </Pressable>
              </GlassCard>
            </View>

            {reduceTransparency && Platform.OS !== "web" ? (
              <SettingsText
                style={[
                  styles.meta,
                  {
                    fontSize: Math.round(12 * typo.scale),
                    marginTop: 0,
                    marginBottom: 12,
                  },
                ]}
              >
                System “Reduce Transparency” is on — frosted panels use solid surfaces for clarity.
              </SettingsText>
            ) : null}

            <SettingsSectionTitle typoScale={typo.scale} palette={palette} styles={styles}>
              Data & exports
            </SettingsSectionTitle>
            <View style={styles.bentoColFull}>
              <GlassCard variant="white" glass intensity={36}>
                <SettingsText
                  style={[
                    styles.meta,
                    {
                      fontSize: Math.round(12 * typo.scale),
                      marginBottom: 10,
                      lineHeight: 18,
                    },
                  ]}
                >
                  Export a private backup or share a short health-log summary. Treat files like medical
                  information.
                </SettingsText>
                <Pressable
                  onPress={exportPharmacyJson}
                  style={[styles.navRow, styles.navRowFirst]}
                  accessibilityRole="button"
                  accessibilityLabel="Export pharmacy data as JSON"
                >
                  <Download size={20} color={palette.accent.teal} strokeWidth={2} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <SettingsText style={[styles.linkTitle, { fontSize: Math.round(15 * typo.scale) }]}>
                      Pharmacy backup (JSON)
                    </SettingsText>
                    <SettingsText style={[styles.switchSub, { fontSize: Math.round(11 * typo.scale) }]}>
                      Doses, regimens, logs, supplies — keep offline and secure.
                    </SettingsText>
                  </View>
                  <ChevronRight size={20} color={palette.inkMuted} strokeWidth={2.4} />
                </Pressable>
                <Pressable
                  onPress={exportHealthLogs}
                  style={styles.navRow}
                  accessibilityRole="button"
                  accessibilityLabel="Share health log summary"
                >
                  <FileText size={20} color={palette.accent.pinkDark} strokeWidth={2} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <SettingsText style={[styles.linkTitle, { fontSize: Math.round(15 * typo.scale) }]}>
                      Health log summary
                    </SettingsText>
                    <SettingsText style={[styles.switchSub, { fontSize: Math.round(11 * typo.scale) }]}>
                      Last 180 days as plain text — not medical advice.
                    </SettingsText>
                  </View>
                  <ChevronRight size={20} color={palette.inkMuted} strokeWidth={2.4} />
                </Pressable>
              </GlassCard>
            </View>

            <SettingsSectionTitle typoScale={typo.scale} palette={palette} styles={styles}>
              Legal, safety & support
            </SettingsSectionTitle>
            <View style={styles.bentoColFull}>
              <GlassCard variant="sky" glass intensity={34}>
                <Pressable
                  onPress={() =>
                    openHostedLegal(
                      privacyPolicyUrl,
                      "Privacy policy",
                      LEGAL_PUBLIC_ENV.privacyPolicy,
                    )
                  }
                  style={[styles.navRow, styles.navRowFirst]}
                  accessibilityRole="button"
                >
                  <ExternalLink size={20} color={palette.accent.pinkDark} strokeWidth={2} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <SettingsText style={[styles.linkTitle, { fontSize: Math.round(15 * typo.scale) }]}>
                      Privacy policy
                    </SettingsText>
                    <SettingsText style={[styles.switchSub, { fontSize: Math.round(11 * typo.scale) }]}>
                      Opens your hosted page in the browser.
                    </SettingsText>
                  </View>
                  <ChevronRight size={20} color={palette.inkMuted} strokeWidth={2.4} />
                </Pressable>
                <Pressable
                  onPress={() =>
                    openHostedLegal(
                      termsOfServiceUrl,
                      "Terms of use",
                      LEGAL_PUBLIC_ENV.termsOfService,
                    )
                  }
                  style={styles.navRow}
                  accessibilityRole="button"
                >
                  <BookOpen size={20} color={palette.accent.teal} strokeWidth={2} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <SettingsText style={[styles.linkTitle, { fontSize: Math.round(15 * typo.scale) }]}>
                      Terms of use
                    </SettingsText>
                    <SettingsText style={[styles.switchSub, { fontSize: Math.round(11 * typo.scale) }]}>
                      Rules for using the app and cloud features.
                    </SettingsText>
                  </View>
                  <ChevronRight size={20} color={palette.inkMuted} strokeWidth={2.4} />
                </Pressable>
                <Pressable onPress={openPrivacyOverview} style={styles.navRow} accessibilityRole="button">
                  <Shield size={20} color={palette.accent.pinkDark} strokeWidth={2} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <SettingsText style={[styles.linkTitle, { fontSize: Math.round(15 * typo.scale) }]}>
                      Privacy overview (in app)
                    </SettingsText>
                    <SettingsText style={[styles.switchSub, { fontSize: Math.round(11 * typo.scale) }]}>
                      Short summary of local vs cloud data.
                    </SettingsText>
                  </View>
                  <ChevronRight size={20} color={palette.inkMuted} strokeWidth={2.4} />
                </Pressable>
                <Pressable onPress={openMedicalDisclaimer} style={styles.navRow} accessibilityRole="button">
                  <Stethoscope size={20} color={palette.accent.pinkDark} strokeWidth={2} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <SettingsText style={[styles.linkTitle, { fontSize: Math.round(15 * typo.scale) }]}>
                      Medical disclaimer
                    </SettingsText>
                    <SettingsText style={[styles.switchSub, { fontSize: Math.round(11 * typo.scale) }]}>
                      Not medical advice — required clarity for health-adjacent tools.
                    </SettingsText>
                  </View>
                  <ChevronRight size={20} color={palette.inkMuted} strokeWidth={2.4} />
                </Pressable>
                <Pressable onPress={openFeedbackMail} style={styles.navRow} accessibilityRole="button">
                  <Mail size={20} color={palette.accent.teal} strokeWidth={2} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <SettingsText style={[styles.linkTitle, { fontSize: Math.round(15 * typo.scale) }]}>
                      Send feedback
                    </SettingsText>
                    <SettingsText style={[styles.switchSub, { fontSize: Math.round(11 * typo.scale) }]}>
                      Opens mail with version prefilled
                      {process.env.EXPO_PUBLIC_SUPPORT_EMAIL?.trim() ? " to your support address." : "."}
                    </SettingsText>
                  </View>
                  <ChevronRight size={20} color={palette.inkMuted} strokeWidth={2.4} />
                </Pressable>
              </GlassCard>
            </View>

            <View style={styles.bentoColFull}>
              <GlassCard variant="mint" glass intensity={32}>
                <SettingsText style={[styles.body, { fontSize: Math.round(13 * typo.scale), marginBottom: 12 }]}>
                  {token
                    ? "Clears pharmacy schedules, favorites, logs, supplies, local Plan Board, and your synced cloud board."
                    : "Clears pharmacy schedules, favorites, logs, supplies, and local Plan Board."}
                </SettingsText>
                <Pressable
                  style={[styles.danger, erasing && styles.dangerDisabled]}
                  onPress={confirmClear}
                  disabled={erasing}
                >
                  {erasing ? (
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                      <ActivityIndicator color={isDark ? "#fecaca" : "#be123c"} />
                      <SettingsText style={[styles.dangerTxt, { fontSize: Math.round(15 * typo.scale) }]}>
                        Erasing…
                      </SettingsText>
                    </View>
                  ) : (
                    <SettingsText style={[styles.dangerTxt, { fontSize: Math.round(15 * typo.scale) }]}>
                      Erase all schedules
                    </SettingsText>
                  )}
                </Pressable>
              </GlassCard>
            </View>

            <SettingsSectionTitle typoScale={typo.scale} palette={palette} styles={styles}>
              About
            </SettingsSectionTitle>
            <Row>
              <Col>
                <GlassCard variant="sky" glass intensity={30}>
                  <SettingsText style={[styles.meta, { fontSize: Math.round(13 * typo.scale) }]}>
                    Pill Studio · pharmacy & calendar companion{"\n"}
                    Expo SDK {Constants.expoConfig?.sdkVersion ?? "54"}
                  </SettingsText>
                </GlassCard>
              </Col>
              <Col>
                <GlassCard variant="white" glass intensity={30}>
                  <SettingsText
                    style={[styles.switchTitle, { fontSize: Math.round(14 * typo.scale), marginBottom: 6 }]}
                  >
                    Version
                  </SettingsText>
                  <SettingsText style={[styles.meta, { fontSize: Math.round(15 * typo.scale), marginBottom: 4 }]}>
                    {appVersion}
                    {buildNumber ? ` (${buildNumber})` : ""}
                  </SettingsText>
                  <SettingsText
                    style={[
                      styles.meta,
                      { fontSize: Math.round(11 * typo.scale), marginBottom: 12 },
                    ]}
                  >
                    {Platform.OS === "ios"
                      ? "iOS"
                      : Platform.OS === "android"
                        ? "Android"
                        : Platform.OS === "web"
                          ? "Web"
                          : Platform.OS}
                  </SettingsText>
                  <View style={styles.linkRow}>
                    <Shield size={18} color={palette.inkMuted} strokeWidth={2} />
                    <SettingsText style={[styles.meta, { fontSize: Math.round(12 * typo.scale), flex: 1 }]}>
                      Pharmacy data stays on-device. Board sync uses your account only when signed in.
                    </SettingsText>
                  </View>
                </GlassCard>
              </Col>
            </Row>
          </ScrollView>
        </View>
      </TabSceneSlide>
    </LiquidScreenBackground>
  );
}

function SortChip({
  s,
  label,
  active,
  onPress,
}: {
  s: SettingsStyles;
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[s.chip, active && s.chipOn]}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
    >
      <SettingsText style={[s.chipTxt, active && s.chipTxtOn]}>{label}</SettingsText>
    </Pressable>
  );
}

