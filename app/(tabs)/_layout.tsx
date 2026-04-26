import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import {
  Icon,
  Label,
  NativeTabs,
  VectorIcon,
} from "expo-router/unstable-native-tabs";
import { useMemo } from "react";
import { Platform } from "react-native";

import { usePalette } from "@/app/hooks/usePalette";

export const unstable_settings = {
  initialRouteName: "main",
};

/**
 * Native system tab bar (UITabBar / Material bottom nav) via Expo Router
 * `NativeTabs` — aligns with React Navigation native bottom tabs and Expo
 * [native tabs](https://docs.expo.dev/router/advanced/native-tabs/). On iOS 26+
 * the bar uses the system liquid-glass material; Android uses the platform bar.
 */
export default function TabLayout() {
  const { palette } = usePalette();

  const tabsProps = useMemo(() => {
    const ios = Platform.OS === "ios";
    return {
      tintColor: palette.accent.pinkDark,
      iconColor: {
        default: palette.inkMuted,
        selected: palette.accent.pinkDark,
      } as const,
      labelStyle: {
        default: {
          color: palette.inkMuted,
          fontSize: 10,
          fontWeight: "700" as const,
        },
        selected: {
          color: palette.accent.pinkDark,
          fontSize: 10,
          fontWeight: "800" as const,
        },
      },
      ...(ios
        ? {
            blurEffect: "systemChromeMaterial" as const,
            disableTransparentOnScrollEdge: true,
          }
        : {
            indicatorColor: palette.accent.pinkDark,
            rippleColor: palette.accent.pink,
            labelVisibilityMode: "labeled" as const,
          }),
    };
  }, [palette.accent.pinkDark, palette.accent.pink, palette.inkMuted]);

  return (
    <NativeTabs {...tabsProps}>
      <NativeTabs.Trigger name="main">
        <Label>Board</Label>
        <Icon
          sf={{ default: "square.grid.2x2", selected: "square.grid.2x2.fill" }}
          androidSrc={
            <VectorIcon family={MaterialIcons} name="view-quilt" />
          }
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="index">
        <Label>Today</Label>
        <Icon
          sf={{ default: "heart", selected: "heart.fill" }}
          androidSrc={<VectorIcon family={MaterialIcons} name="favorite" />}
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="calendar">
        <Label>Plan</Label>
        <Icon
          sf={{
            default: "calendar",
            selected: "calendar.circle.fill",
          }}
          androidSrc={
            <VectorIcon family={MaterialIcons} name="calendar-month" />
          }
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="settings">
        <Label>Account</Label>
        <Icon
          sf={{
            default: "person.crop.circle",
            selected: "person.crop.circle.fill",
          }}
          androidSrc={
            <VectorIcon family={MaterialIcons} name="account-circle" />
          }
        />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
