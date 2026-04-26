import { DarkTheme, DefaultTheme, ThemeProvider } from "@react-navigation/native";
import { Stack } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useEffect } from "react";
import { Platform } from "react-native";
import "react-native-reanimated";
import "@/app/splashBootstrap";
import "@/app/lib/startupInstrumentation";

/** Complete OAuth return from in-app browser (e.g. Google via auth.expo.io); must run near app entry. */
WebBrowser.maybeCompleteAuthSession();
import { GestureHandlerRootView } from "react-native-gesture-handler";

import AppStatusBar from "@/app/components/AppStatusBar";
import { AuthProvider } from "@/app/context/AuthContext";
import { LiquidGlassAccessProvider } from "@/app/context/LiquidGlassAccess";
import { PharmacyProvider, usePharmacy } from "@/app/store/PharmacyContext";
import { requestReminderPermissions } from "@/app/lib/reminderNotifications";

function RootNavigationShell({ children }: { children: React.ReactNode }) {
  const { preferences } = usePharmacy();
  const dark = preferences.themeMode === "dark";

  useEffect(() => {
    if (Platform.OS === "web") return;
    requestReminderPermissions().catch(() => {});
  }, []);

  return (
    <ThemeProvider value={dark ? DarkTheme : DefaultTheme}>
      {children}
      <AppStatusBar />
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <LiquidGlassAccessProvider>
        <AuthProvider>
          <PharmacyProvider>
            <RootNavigationShell>
              <Stack>
                <Stack.Screen name="index" options={{ headerShown: false }} />
                <Stack.Screen name="(auth)" options={{ headerShown: false }} />
                <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                <Stack.Screen
                  name="modal"
                  options={{ presentation: "modal", title: "Modal" }}
                />
              </Stack>
            </RootNavigationShell>
          </PharmacyProvider>
        </AuthProvider>
      </LiquidGlassAccessProvider>
    </GestureHandlerRootView>
  );
}
