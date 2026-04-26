import type { BlurTint } from "expo-blur";
import { Trash2 } from "lucide-react-native";
import { memo, useMemo } from "react";
import {
  Alert,
  DynamicColorIOS,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from "react-native";

import { usePalette } from "../hooks/usePalette";
import LiquidBlurView from "./LiquidBlurView";

/** Circular target — centered on board; used for layout + hit tests in `main`. */
export const TRASH_DOCK_SIZE = 54;
export const TRASH_DOCK_W = TRASH_DOCK_SIZE;
export const TRASH_DOCK_H = TRASH_DOCK_SIZE;
/** @deprecated Centered dock — inset unused; kept for older imports. */
export const TRASH_DOCK_INSET = 0;

const ICON = 24;
const R = TRASH_DOCK_SIZE / 2;

function trashBlurTint(isDark: boolean): BlurTint {
  if (Platform.OS === "ios") {
    return isDark ? "systemChromeMaterialDark" : "systemChromeMaterialLight";
  }
  return isDark ? "dark" : "light";
}

type TrashDockProps = {
  dragging: boolean;
  trashHot: boolean;
  reduceMotion: boolean;
};

function TrashDock({ dragging, trashHot, reduceMotion }: TrashDockProps) {
  const { palette, isDark } = usePalette();

  const ringColor = useMemo(
    () =>
      Platform.OS === "ios"
        ? DynamicColorIOS({
            light: trashHot ? "rgba(251, 113, 133, 0.95)" : "rgba(72, 62, 98, 0.35)",
            dark: trashHot ? "rgba(253, 164, 175, 0.95)" : "rgba(255, 250, 255, 0.28)",
          })
        : trashHot
          ? palette.accent.pinkDark
          : palette.glass.stroke,
    [trashHot, palette.accent.pinkDark, palette.glass.stroke],
  );

  const wash = useMemo(
    () =>
      trashHot
        ? isDark
          ? "rgba(251, 113, 133, 0.22)"
          : "rgba(251, 113, 133, 0.18)"
        : isDark
          ? "rgba(28, 26, 40, 0.42)"
          : "rgba(255, 255, 255, 0.38)",
    [trashHot, isDark],
  );

  const iconColor = trashHot ? palette.accent.pinkDark : palette.inkMuted;

  return (
    <Pressable
      accessibilityHint="Appears while you move an item. Drop here to remove."
      accessibilityLabel="Trash"
      accessibilityRole="button"
      hitSlop={{ top: 14, bottom: 14, left: 14, right: 14 }}
      onPress={() =>
        Alert.alert(
          "Remove",
          "Drag a bubble here and let go to take it off this day.",
        )
      }
      style={styles.hit}
    >
      <View
        style={[
          styles.disc,
          {
            width: TRASH_DOCK_SIZE,
            height: TRASH_DOCK_SIZE,
            borderRadius: R,
            borderColor: ringColor,
            borderWidth: trashHot ? 2 : StyleSheet.hairlineWidth * 2,
          },
          palette.shadowSoft,
        ]}
      >
        {Platform.OS !== "web" ? (
          <LiquidBlurView
            intensity={
              isDark
                ? palette.liquidGlass.trash.dark
                : palette.liquidGlass.trash.light
            }
            style={StyleSheet.absoluteFillObject}
            tint={trashBlurTint(isDark)}
          />
        ) : null}
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFillObject,
            {
              borderRadius: R,
              backgroundColor: wash,
            },
          ]}
        />
        <View style={styles.iconSlot} pointerEvents="none">
          <Trash2
            color={iconColor}
            size={ICON}
            strokeWidth={trashHot ? 2.5 : 2.1}
            opacity={dragging && !reduceMotion ? 1 : 0.88}
          />
        </View>
      </View>
    </Pressable>
  );
}

export default memo(TrashDock);

const styles = StyleSheet.create({
  hit: {
    width: TRASH_DOCK_SIZE,
    height: TRASH_DOCK_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  disc: {
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  iconSlot: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
  },
});
