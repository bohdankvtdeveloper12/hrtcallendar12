import { LinearGradient } from "expo-linear-gradient";
import * as SplashScreen from "expo-splash-screen";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Platform,
  StyleSheet,
  useColorScheme,
  View,
} from "react-native";
import Animated, {
  Easing,
  cancelAnimation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

import AppBrandMark from "@/app/components/AppBrandMark";
import { buildAppTheme } from "@/app/styles/designTokens";

type ThemeMode = "light" | "dark";

type Props = {
  appReady: boolean;
  themeMode: ThemeMode | null;
  reduceMotion: boolean;
  onDismiss: () => void;
};

const SHIMMER_W = 120;
/** Minimum time the branded splash stays up before exit (ms). */
const MIN_SPLASH_MS = 1350;

function hideNativeSplash() {
  if (Platform.OS === "web") return;
  void SplashScreen.hideAsync().catch(() => {});
}

export default function OpeningSplashScreen({
  appReady,
  themeMode,
  reduceMotion,
  onDismiss,
}: Props) {
  const systemScheme = useColorScheme();
  const resolvedDark =
    themeMode != null
      ? themeMode === "dark"
      : systemScheme === "dark";

  const palette = useMemo(
    () => buildAppTheme(resolvedDark ? "dark" : "light"),
    [resolvedDark],
  );

  const [systemReduceMotion, setSystemReduceMotion] = useState(false);
  useEffect(() => {
    if (Platform.OS === "web") return;
    AccessibilityInfo.isReduceMotionEnabled()
      .then(setSystemReduceMotion)
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setSystemReduceMotion,
    );
    return () => sub.remove();
  }, []);

  const calm = reduceMotion || systemReduceMotion;

  const t = useSharedValue(0);
  const logo = useSharedValue(0);
  const rings = useSharedValue(0);
  const shimmer = useSharedValue(0);
  const float = useSharedValue(0);
  const exit = useSharedValue(0);
  const dismissed = useRef(false);
  const splashStartRef = useRef(Date.now());

  const finishDismiss = useCallback(() => {
    hideNativeSplash();
    onDismiss();
  }, [onDismiss]);

  const runEntrance = useCallback(() => {
    cancelAnimation(t);
    cancelAnimation(logo);
    cancelAnimation(rings);
    cancelAnimation(shimmer);
    cancelAnimation(float);
    cancelAnimation(exit);
    exit.value = 0;
    t.value = 0;
    logo.value = 0;
    rings.value = 0;
    shimmer.value = 0;
    float.value = 0;

    const easeOut = Easing.out(Easing.cubic);
    const easeInOut = Easing.inOut(Easing.sin);

    t.value = withTiming(1, { duration: calm ? 380 : 920, easing: easeOut });
    logo.value = withDelay(
      calm ? 40 : 90,
      withTiming(1, {
        duration: calm ? 300 : 720,
        easing: easeOut,
      }),
    );
    rings.value = withRepeat(
      withSequence(
        withTiming(1, { duration: calm ? 780 : 2600, easing: easeInOut }),
        withTiming(0, { duration: calm ? 780 : 2600, easing: easeInOut }),
      ),
      -1,
      false,
    );
    if (!calm) {
      shimmer.value = withRepeat(
        withTiming(1, { duration: 1520, easing: Easing.linear }),
        -1,
        false,
      );
      float.value = withDelay(
        520,
        withRepeat(
          withSequence(
            withTiming(1, { duration: 2400, easing: easeInOut }),
            withTiming(0, { duration: 2400, easing: easeInOut }),
          ),
          -1,
          false,
        ),
      );
    }
  }, [calm, exit, float, logo, rings, shimmer, t]);

  useEffect(() => {
    if (!appReady) {
      dismissed.current = false;
      exit.value = 0;
      cancelAnimation(exit);
      splashStartRef.current = Date.now();
      runEntrance();
    }
  }, [appReady, runEntrance, exit]);

  useEffect(() => {
    if (!appReady) return;
    if (dismissed.current) return;
    dismissed.current = true;

    cancelAnimation(shimmer);
    shimmer.value = 0;

    const waitMs = Math.max(0, MIN_SPLASH_MS - (Date.now() - splashStartRef.current));
    const exitMs = calm ? 380 : 620;
    exit.value = withDelay(
      waitMs,
      withTiming(
        1,
        { duration: exitMs, easing: Easing.in(Easing.cubic) },
        (finished) => {
          if (finished) runOnJS(finishDismiss)();
        },
      ),
    );

    return () => {
      cancelAnimation(exit);
    };
  }, [appReady, calm, exit, finishDismiss, shimmer]);

  useEffect(
    () => () => {
      cancelAnimation(t);
      cancelAnimation(logo);
      cancelAnimation(rings);
      cancelAnimation(shimmer);
      cancelAnimation(float);
      cancelAnimation(exit);
    },
    [t, logo, rings, shimmer, float, exit],
  );

  const meshStyle = useAnimatedStyle(() => ({
    opacity: interpolate(t.value, [0, 1], [0, 1]),
  }));

  const meshBStyle = useAnimatedStyle(() => ({
    opacity:
      interpolate(t.value, [0, 1], [0, 0.55]) *
      (0.82 + 0.18 * rings.value),
  }));

  const logoStyle = useAnimatedStyle(() => {
    const enter = logo.value;
    const ex = exit.value;
    const scale =
      interpolate(enter, [0, 1], [calm ? 0.98 : 0.82, 1]) *
      interpolate(ex, [0, 1], [1, calm ? 0.96 : 1.08]);
    const drift = calm ? 0 : interpolate(float.value, [0, 1], [0, -7]);
    return {
      opacity:
        interpolate(enter, [0, 1], [0, 1]) *
        interpolate(ex, [0, 1], [1, 0]),
      transform: [{ translateY: drift }, { scale }],
    };
  });

  const ringStyle = useAnimatedStyle(() => {
    const pulse = rings.value;
    const ex = exit.value;
    const s = interpolate(pulse, [0, 1], [1, calm ? 1.03 : 1.14]);
    return {
      opacity:
        (calm ? 0.1 : 0.2 + pulse * 0.2) *
        interpolate(ex, [0, 1], [1, 0]),
      transform: [{ scale: s * interpolate(ex, [0, 1], [1, 1.12]) }],
    };
  });

  const ring2Style = useAnimatedStyle(() => {
    const pulse = rings.value;
    const ex = exit.value;
    const s = interpolate(pulse, [0, 1], [1.06, 0.98]);
    return {
      opacity:
        (calm ? 0.07 : 0.12 + (1 - pulse) * 0.14) *
        interpolate(ex, [0, 1], [1, 0]),
      transform: [{ scale: s * interpolate(ex, [0, 1], [1, 1.06]) }],
    };
  });

  const titleStyle = useAnimatedStyle(() => ({
    opacity:
      interpolate(t.value, [0, 1], [0, 1]) *
      interpolate(exit.value, [0, 0.5], [1, 0]),
    transform: [
      {
        translateY:
          interpolate(t.value, [0, 1], [14, 0]) +
          interpolate(exit.value, [0, 1], [0, calm ? -6 : -16]),
      },
    ],
  }));

  const subStyle = useAnimatedStyle(() => ({
    opacity:
      interpolate(t.value, [0, 1], [0, 0.9]) *
      interpolate(exit.value, [0, 0.4], [1, 0]),
    transform: [{ translateY: interpolate(t.value, [0, 1], [10, 0]) }],
  }));

  const barStyle = useAnimatedStyle(() => ({
    opacity:
      interpolate(t.value, [0.3, 1], [0, 1]) *
      interpolate(exit.value, [0, 0.3], [1, 0]),
  }));

  const shimmerStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateX: interpolate(shimmer.value, [0, 1], [-SHIMMER_W, 320]),
      },
    ],
    opacity: calm ? 0 : 0.5,
  }));

  const rootStyle = useAnimatedStyle(() => ({
    opacity: interpolate(exit.value, [0, 0.9], [1, 0]),
  }));

  const gradTop = resolvedDark
    ? (["#1a1428", "#2d1c38", "#3a2242"] as const)
    : (["#fff5fb", "#f0e8ff", "#e8f8fc"] as const);
  const gradWash = resolvedDark
    ? (["rgba(232,160,200,0.12)", "transparent", "rgba(120,180,255,0.08)"] as const)
    : (["rgba(240,120,180,0.16)", "transparent", "rgba(120,200,255,0.1)"] as const);

  return (
    <Animated.View
      pointerEvents="auto"
      style={[styles.root, { backgroundColor: palette.bg.screen }, rootStyle]}
    >
      <Animated.View style={[StyleSheet.absoluteFill, meshStyle]} pointerEvents="none">
        <LinearGradient
          colors={[...gradTop]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, meshBStyle]} pointerEvents="none">
        <LinearGradient
          colors={[...gradWash]}
          locations={[0, 0.45, 1]}
          start={{ x: 0.2, y: 0 }}
          end={{ x: 0.85, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>

      {!calm ? (
        <View style={styles.ringHost} pointerEvents="none">
          <Animated.View style={[styles.orbRing, ringStyle]} />
          <Animated.View style={[styles.orbRing, styles.orbRingAlt, ring2Style]} />
        </View>
      ) : null}

      <View style={styles.center}>
        <Animated.View style={logoStyle}>
          <AppBrandMark size={Math.round(88)} opticalOffsetY={-6} />
        </Animated.View>
        <Animated.Text
          style={[styles.title, { color: palette.ink }, titleStyle]}
        >
          HRT Calendar
        </Animated.Text>
        <Animated.Text
          style={[styles.subtitle, { color: palette.inkMuted }, subStyle]}
        >
          Care, plan, rhythm
        </Animated.Text>
      </View>

      <Animated.View style={[styles.bottomBar, barStyle]}>
        <View
          style={[
            styles.track,
            {
              borderColor: palette.outline.soft,
              backgroundColor: resolvedDark
                ? "rgba(255,255,255,0.06)"
                : "rgba(255,255,255,0.55)",
            },
          ]}
        >
          {!calm ? (
            <Animated.View
              style={[
                styles.shimmer,
                {
                  width: SHIMMER_W,
                  backgroundColor: resolvedDark
                    ? "rgba(255,200,230,0.35)"
                    : "rgba(240,120,180,0.35)",
                },
                shimmerStyle,
              ]}
            />
          ) : (
            <View
              style={[
                styles.indeterminateDot,
                { backgroundColor: palette.accent.pinkDark },
              ]}
            />
          )}
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 99999,
    justifyContent: "center",
    alignItems: "center",
  },
  ringHost: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "center",
    alignItems: "center",
  },
  orbRing: {
    position: "absolute",
    width: 300,
    height: 300,
    borderRadius: 200,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderColor: "rgba(255,180,210,0.28)",
  },
  orbRingAlt: {
    width: 260,
    height: 260,
    borderRadius: 160,
    borderColor: "rgba(140,200,255,0.22)",
  },
  center: {
    alignItems: "center",
    paddingHorizontal: 32,
    marginTop: -36,
  },
  title: {
    marginTop: 22,
    fontSize: 28,
    fontWeight: "900",
    letterSpacing: -0.8,
    textAlign: "center",
  },
  subtitle: {
    marginTop: 8,
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: -0.2,
    textAlign: "center",
  },
  bottomBar: {
    position: "absolute",
    left: 32,
    right: 32,
    bottom: 48,
  },
  track: {
    height: 5,
    borderRadius: 100,
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
  },
  shimmer: {
    height: "100%",
    borderRadius: 100,
  },
  indeterminateDot: {
    width: 36,
    height: "100%",
    borderRadius: 100,
    alignSelf: "center",
    opacity: 0.85,
  },
});
