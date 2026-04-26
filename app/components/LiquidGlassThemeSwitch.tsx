import { ImpactFeedbackStyle } from "expo-haptics";
import { appHaptics } from "@/lib/appHaptics";
import { LinearGradient } from "expo-linear-gradient";
import { Moon, Sun } from "lucide-react-native";
import { useEffect } from "react";
import { Platform, Pressable, StyleSheet, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";

import { usePalette } from "../hooks/usePalette";
import LiquidBlurView from "./LiquidBlurView";
import SkiaLiquidChrome from "./SkiaLiquidChrome";

const TRACK_W = 136;
const TRACK_H = 44;
const INSET = 4;
const THUMB_W = (TRACK_W - INSET * 2) / 2;
const R_OUT = 22;
const R_THUMB = 18;

/** Softer “liquid” motion — organic, not snappy */
const SPRING = { damping: 16, stiffness: 185, mass: 0.72 };
const TAP_SPRING = { damping: 15, stiffness: 400, mass: 0.34 };

/**
 * Pearlescent horizontal glass switch: daylight (left) ↔ moonlight (right).
 * Skia specular + blur — calmer, more “designed” than flat segments.
 */
export default function LiquidGlassThemeSwitch() {
  const { palette, isDark, setThemeMode, themeTransitionPending } = usePalette();
  const thumbX = useSharedValue(isDark ? THUMB_W : 0);
  /** Whole control “squeeze” like tab pills */
  const trackPressed = useSharedValue(0);
  const web = Platform.OS === "web";

  useEffect(() => {
    thumbX.value = withSpring(isDark ? THUMB_W : 0, SPRING);
  }, [isDark, thumbX]);

  const thumbAnim = useAnimatedStyle(() => ({
    transform: [{ translateX: thumbX.value }],
  }));

  const trackPressAnim = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - 0.024 * trackPressed.value }],
  }));

  const sheenPressAnim = useAnimatedStyle(() => ({
    opacity: 0.5 + 0.18 * trackPressed.value,
  }));

  const goLight = () => {
    if (isDark) {
      void appHaptics.impactAsync(ImpactFeedbackStyle.Light);
      setThemeMode("light");
    }
  };

  const goDark = () => {
    if (!isDark) {
      void appHaptics.impactAsync(ImpactFeedbackStyle.Light);
      setThemeMode("dark");
    }
  };

  const blurTint = isDark ? ("dark" as const) : ("light" as const);
  const active = palette.accent.pinkDark;
  const idle = palette.inkMuted;

  const thumbH = TRACK_H - INSET * 2;

  const segmentPressIn = () => {
    if (web) return;
    trackPressed.value = withSpring(1, TAP_SPRING);
  };
  const segmentPressOut = () => {
    trackPressed.value = withSpring(0, TAP_SPRING);
  };

  return (
    <Animated.View
      style={[
        styles.track,
        {
          width: TRACK_W,
          height: TRACK_H,
          borderColor: palette.glass.stroke,
          backgroundColor: web ? palette.glass.frost : "transparent",
          opacity: themeTransitionPending ? 0.86 : 1,
        },
        palette.shadowSoft,
        trackPressAnim,
      ]}
      accessibilityLabel="Appearance: light or dark"
    >
      {!web ? (
        <LiquidBlurView
          intensity={
            isDark
              ? palette.liquidGlass.themeTrack.dark
              : palette.liquidGlass.themeTrack.light
          }
          tint={blurTint}
          style={StyleSheet.absoluteFillObject}
        />
      ) : null}

      <LinearGradient
        colors={[
          palette.glass.tintBlue,
          palette.glass.tintLavender,
          palette.glass.tintPink,
        ]}
        style={[StyleSheet.absoluteFill, styles.tintWash]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      />
      <Animated.View style={[styles.innerSheenWrap, sheenPressAnim]}>
        <LinearGradient
          colors={[palette.glass.sheenTop, "transparent"]}
          style={StyleSheet.absoluteFill}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
        />
      </Animated.View>
      <View style={[styles.chromeOuter, { borderColor: palette.glass.stroke }]} />

      <View style={styles.inner}>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.thumbShell,
            {
              width: THUMB_W,
              height: thumbH,
              borderColor: palette.outline.soft,
            },
            thumbAnim,
          ]}
        >
          {!web ? (
            <LiquidBlurView
              intensity={
                isDark
                  ? palette.liquidGlass.themeThumb.dark
                  : palette.liquidGlass.themeThumb.light
              }
              tint={blurTint}
              style={StyleSheet.absoluteFillObject}
            />
          ) : null}
          <LinearGradient
            colors={[
              palette.glass.sheenTop,
              "rgba(255,220,240,0.25)",
              "transparent",
            ]}
            style={StyleSheet.absoluteFill}
            start={{ x: 0.2, y: 0 }}
            end={{ x: 0.8, y: 1 }}
          />
          {!web ? (
            <SkiaLiquidChrome
              variant="thumb"
              width={THUMB_W}
              height={thumbH}
              borderRadius={R_THUMB}
              emphasis
            />
          ) : null}
          <View style={[styles.thumbRim, { borderColor: palette.glass.stroke }]} />
        </Animated.View>

        <Pressable
          onPress={goLight}
          onPressIn={segmentPressIn}
          onPressOut={segmentPressOut}
          style={styles.segment}
          accessibilityRole="button"
          accessibilityLabel="Light mode"
          accessibilityState={{ selected: !isDark }}
        >
          <Sun
            size={20}
            color={!isDark ? active : idle}
            strokeWidth={2.25}
          />
        </Pressable>
        <Pressable
          onPress={goDark}
          onPressIn={segmentPressIn}
          onPressOut={segmentPressOut}
          style={styles.segment}
          accessibilityRole="button"
          accessibilityLabel="Dark mode"
          accessibilityState={{ selected: isDark }}
        >
          <Moon
            size={20}
            color={isDark ? active : idle}
            strokeWidth={2.25}
          />
        </Pressable>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  track: {
    borderRadius: R_OUT,
    borderWidth: 1,
    overflow: "hidden",
  },
  tintWash: {
    opacity: 0.55,
    pointerEvents: "none",
  },
  innerSheenWrap: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    height: 16,
    pointerEvents: "none",
  },
  chromeOuter: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: R_OUT,
    borderWidth: StyleSheet.hairlineWidth,
    margin: 0,
    pointerEvents: "none",
  },
  inner: {
    ...StyleSheet.absoluteFillObject,
    flexDirection: "row",
    padding: INSET,
  },
  thumbShell: {
    position: "absolute",
    left: INSET,
    top: INSET,
    zIndex: 1,
    borderRadius: R_THUMB,
    borderWidth: 1,
    overflow: "hidden",
  },
  thumbRim: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: R_THUMB,
    borderWidth: StyleSheet.hairlineWidth,
    pointerEvents: "none",
  },
  segment: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
  },
});
