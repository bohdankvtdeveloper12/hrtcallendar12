import { useIsFocused, useNavigationState, useRoute } from "@react-navigation/native";
import type { ReactNode } from "react";
import { useEffect } from "react";
import { Platform, StyleSheet } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import { usePharmacy } from "../store/PharmacyContext";

const SLIDE_PX = 26;
const SLIDE_MS = 260;

/** Last tab index after a completed switch — used to infer slide direction. */
let lastTabIndexForSlide = 0;
let hasSeededTabSlide = false;

type Props = { children: ReactNode };

/**
 * Subtle horizontal slide when a tab gains focus (native `NativeTabs` has no JS tab animation).
 * Web uses React Navigation `animation: 'shift'` in `_layout.web.tsx` instead.
 */
export default function TabSceneSlide({ children }: Props) {
  const { preferences } = usePharmacy();
  const reduceMotion = preferences.reduceMotion === true;
  const route = useRoute();
  const isFocused = useIsFocused();
  const translateX = useSharedValue(0);

  const tabSlice = useNavigationState((state) => {
    if (!state || !Array.isArray(state.routes)) return null;
    return {
      routes: state.routes,
      index: typeof state.index === "number" ? state.index : 0,
    };
  });

  const myIndex =
    tabSlice?.routes.findIndex((r) => r.name === route.name) ?? -1;

  useEffect(() => {
    if (
      Platform.OS === "web" ||
      reduceMotion ||
      !isFocused ||
      !tabSlice ||
      myIndex < 0 ||
      myIndex !== tabSlice.index
    ) {
      return;
    }

    if (!hasSeededTabSlide) {
      hasSeededTabSlide = true;
      lastTabIndexForSlide = myIndex;
      return;
    }

    const from = lastTabIndexForSlide;
    if (from !== myIndex) {
      const dir = myIndex > from ? 1 : -1;
      translateX.value = dir * SLIDE_PX;
      translateX.value = withTiming(0, {
        duration: SLIDE_MS,
        easing: Easing.out(Easing.cubic),
      });
    }
    lastTabIndexForSlide = myIndex;
  }, [isFocused, myIndex, reduceMotion, tabSlice, translateX]);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  if (Platform.OS === "web" || reduceMotion) {
    return <>{children}</>;
  }

  return (
    <Animated.View style={[styles.fill, style]}>{children}</Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
