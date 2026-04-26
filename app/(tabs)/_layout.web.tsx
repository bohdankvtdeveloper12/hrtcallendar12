import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { Tabs } from "expo-router";
import React, { useMemo } from "react";
import { Easing, View } from "react-native";

import BoardTabBarIcon from "@/app/components/BoardTabBarIcon";
import LiquidGlassTabBar from "@/app/components/LiquidGlassTabBar";
import { usePalette } from "@/app/hooks/usePalette";

/**
 * Web has no system tab bar; keep the custom liquid-glass dock here.
 * See Expo [native tabs / web](https://docs.expo.dev/router/advanced/native-tabs/#custom-web-layout).
 */
export default function TabLayoutWeb() {
  const { palette } = usePalette();

  const screenOptions = useMemo(
    () => ({
      headerShown: false as const,
      tabBarActiveTintColor: palette.accent.pinkDark,
      tabBarInactiveTintColor: palette.inkMuted,
      tabBarBackground: () => <View pointerEvents="none" />,
      tabBarStyle: {
        backgroundColor: "transparent",
        borderTopWidth: 0,
        borderWidth: 0,
        elevation: 0,
        shadowOpacity: 0,
        shadowRadius: 0,
        shadowOffset: { width: 0, height: 0 },
        position: "relative" as const,
      },
      tabBarLabelStyle: {
        fontWeight: "800" as const,
        fontSize: 10,
        letterSpacing: 0.25,
      },
      animation: "shift" as const,
      transitionSpec: {
        animation: "timing" as const,
        config: {
          duration: 280,
          easing: Easing.out(Easing.cubic),
        },
      },
    }),
    [palette.accent.pinkDark, palette.inkMuted],
  );

  return (
    <Tabs
      initialRouteName="main"
      tabBar={(props) => <LiquidGlassTabBar {...props} />}
      screenOptions={screenOptions}
    >
      <Tabs.Screen
        name="main"
        options={{
          title: "Board",
          tabBarIcon: ({ color, focused, size }) => (
            <BoardTabBarIcon
              color={color}
              focused={focused}
              size={size ?? 22}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="index"
        options={{
          title: "Today",
          tabBarIcon: ({ color, size }) => (
            <MaterialIcons name="favorite" size={size ?? 22} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="calendar"
        options={{
          title: "Plan",
          tabBarAccessibilityLabel: "Plan — calendar and all doses",
          tabBarIcon: ({ color, size }) => (
            <MaterialIcons
              name="calendar-month"
              size={size ?? 22}
              color={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: "Account",
          tabBarLabel: "Account",
          tabBarAccessibilityLabel: "Account, profile, and app preferences",
          tabBarIcon: ({ color, size }) => (
            <MaterialIcons name="account-circle" size={size ?? 22} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
