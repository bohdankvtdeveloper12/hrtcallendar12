import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { getLabel, PlatformPressable } from "@react-navigation/elements";
import { CommonActions } from "@react-navigation/native";
import { ImpactFeedbackStyle } from "expo-haptics";
import { appHaptics } from "@/lib/appHaptics";
import { LinearGradient } from "expo-linear-gradient";
import type { ReactNode } from "react";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import {
  Platform,
  StyleSheet,
  Text,
  type StyleProp,
  type TextStyle,
  View,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { usePalette } from "../hooks/usePalette";
import LiquidGlassShell from "./LiquidGlassShell";

const THUMB_SPRING = { damping: 18, stiffness: 198, mass: 0.62 };
const TAP_SPRING = { damping: 15, stiffness: 400, mass: 0.34 };

const RAIL_MIN_H = 48;
const RAIL_PAD_H = 4;
const THUMB_INSET = 3;
const THUMB_RADIUS = 16;
const ICON_SIZE = 20;

type ExpoTabOptions = { href?: string | null };

type TabRailButtonProps = {
  focused: boolean;
  activeTint: string;
  inactiveTint: string;
  label: string;
  iconNode: ReactNode;
  showLabel: boolean;
  labelStyle?: StyleProp<TextStyle>;
  onPress: () => void;
  onLongPress: () => void;
};

const TabRailButton = memo(function TabRailButton({
  focused,
  activeTint,
  inactiveTint,
  label,
  iconNode,
  showLabel,
  labelStyle,
  onPress,
  onLongPress,
}: TabRailButtonProps) {
  const scale = useSharedValue(1);
  const bubble = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <PlatformPressable
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      android_ripple={{ borderless: true }}
      pressOpacity={1}
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={() => {
        if (Platform.OS !== "web") {
          appHaptics.impactAsync(ImpactFeedbackStyle.Light).catch(
            () => {},
          );
        }
        scale.value = withSpring(0.94, TAP_SPRING);
      }}
      onPressOut={() => {
        scale.value = withSpring(1, TAP_SPRING);
      }}
      style={styles.tabCell}
    >
      <Animated.View style={[styles.tabContent, bubble]}>
        <View style={styles.tabIconLabel}>
          {iconNode}
          {showLabel ? (
            <Text
              numberOfLines={1}
              style={[
                styles.label,
                labelStyle,
                { color: focused ? activeTint : inactiveTint },
              ]}
            >
              {label}
            </Text>
          ) : null}
        </View>
      </Animated.View>
    </PlatformPressable>
  );
});

function routeShownInTabBar(
  routeKey: string,
  descriptors: BottomTabBarProps["descriptors"],
) {
  const href = (descriptors[routeKey].options as ExpoTabOptions).href;
  return href !== null;
}

/**
 * Floating tab dock — same glass stack as the rest of the app (`LiquidGlassShell`),
 * soft sliding pill, no extra overlays so light mode stays airy on #EDE8F4.
 */
function LiquidGlassTabBar(props: BottomTabBarProps) {
  const { state, descriptors, navigation } = props;
  const insets = useSafeAreaInsets();
  const { palette, isDark } = usePalette();
  const web = Platform.OS === "web";

  const bottomPad = Math.max(insets.bottom, 8);

  const visibleRoutes = useMemo(
    () => state.routes.filter((r) => routeShownInTabBar(r.key, descriptors)),
    [descriptors, state.routes],
  );

  const focusedRoute = state.routes[state.index];
  const visibleIndex = Math.max(
    0,
    visibleRoutes.findIndex((r) => r.key === focusedRoute?.key),
  );

  /** Match other shells: calm wash, not a heavy dock */
  const tintOpts = useMemo(() => {
    if (isDark) {
      return { intensity: 48, tintOpacity: 0.4, sheenOpacity: 0.34 };
    }
    return { intensity: 50, tintOpacity: 0.28, sheenOpacity: 0.3 };
  }, [isDark]);

  const [slotWidth, setSlotWidth] = useState(0);
  const thumbX = useSharedValue(0);
  const didSpring = useRef(false);

  useEffect(() => {
    if (slotWidth <= 0) return;
    const target = visibleIndex * slotWidth + THUMB_INSET;
    if (!didSpring.current) {
      didSpring.current = true;
      thumbX.value = target;
      return;
    }
    thumbX.value = withSpring(target, THUMB_SPRING);
  }, [slotWidth, thumbX, visibleIndex]);

  const thumbAnim = useAnimatedStyle(() => ({
    transform: [{ translateX: thumbX.value }],
  }));

  const thumbW =
    slotWidth > 0 ? Math.max(0, slotWidth - THUMB_INSET * 2) : 0;
  const thumbH = RAIL_MIN_H - RAIL_PAD_H * 2;

  const thumbFill = isDark
    ? (["rgba(255,255,255,0.08)", "rgba(255,255,255,0.02)"] as const)
    : ([palette.surface.white, palette.surface.cream] as const);

  return (
    <View style={styles.outer} pointerEvents="box-none">
      <View
        style={[
          styles.floatPad,
          {
            paddingHorizontal: 8,
            paddingTop: 6,
            paddingBottom: bottomPad + 4,
          },
        ]}
      >
        <LiquidGlassShell
          borderRadius={24}
          blur={Platform.OS !== "web"}
          intensity={tintOpts.intensity}
          tintOpacity={tintOpts.tintOpacity}
          sheenHeight={12}
          sheenOpacity={tintOpts.sheenOpacity * 0.9}
          sheenVariant="diffuse"
          liquidHighlight
          ambientFloor
          rim="airy"
          style={[
            styles.shell,
            palette.shadowGlassAmbient,
            web && { backgroundColor: palette.glass.frost },
          ]}
        >
          <View
            style={styles.rail}
            onLayout={(e) => {
              const w = e.nativeEvent.layout.width;
              const n = visibleRoutes.length || 1;
              setSlotWidth(w / n);
            }}
          >
            {slotWidth > 0 && thumbW > 0 ? (
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.thumbShell,
                  {
                    width: thumbW,
                    height: thumbH,
                    top: RAIL_PAD_H,
                    borderColor: palette.outline.soft,
                  },
                  thumbAnim,
                ]}
              >
                <LinearGradient
                  colors={[...thumbFill]}
                  style={StyleSheet.absoluteFill}
                  start={{ x: 0.5, y: 0 }}
                  end={{ x: 0.5, y: 1 }}
                />
                <View
                  style={[
                    styles.thumbRim,
                    { borderColor: palette.glass.stroke },
                  ]}
                />
              </Animated.View>
            ) : null}

            <View style={styles.tabsRow} accessibilityRole="tablist">
              {visibleRoutes.map((route) => {
                const focused = route.key === focusedRoute?.key;
                const { options } = descriptors[route.key];
                const activeTint =
                  options.tabBarActiveTintColor ?? palette.accent.pinkDark;
                const inactiveTint =
                  options.tabBarInactiveTintColor ?? palette.inkMuted;
                const label = getLabel(
                  {
                    label:
                      typeof options.tabBarLabel === "string"
                        ? options.tabBarLabel
                        : undefined,
                    title: options.title,
                  },
                  route.name,
                );
                const iconNode = options.tabBarIcon?.({
                  focused,
                  color: focused ? activeTint : inactiveTint,
                  size: ICON_SIZE,
                });

                const onPress = () => {
                  const event = navigation.emit({
                    type: "tabPress",
                    target: route.key,
                    canPreventDefault: true,
                  });
                  if (!focused && !event.defaultPrevented) {
                    navigation.dispatch({
                      ...CommonActions.navigate(route),
                      target: state.key,
                    });
                  }
                };

                const onLongPress = () => {
                  navigation.emit({
                    type: "tabLongPress",
                    target: route.key,
                  });
                };

                const labelText =
                  typeof label === "string" ? label : route.name;

                return (
                  <TabRailButton
                    key={route.key}
                    focused={focused}
                    activeTint={activeTint}
                    inactiveTint={inactiveTint}
                    label={labelText}
                    iconNode={iconNode}
                    showLabel={options.tabBarShowLabel !== false}
                    labelStyle={options.tabBarLabelStyle}
                    onPress={onPress}
                    onLongPress={onLongPress}
                  />
                );
              })}
            </View>
          </View>
        </LiquidGlassShell>
      </View>
    </View>
  );
}

export default memo(LiquidGlassTabBar);

const styles = StyleSheet.create({
  outer: {
    width: "100%",
  },
  floatPad: {
    width: "100%",
  },
  shell: {
    overflow: "hidden",
  },
  rail: {
    position: "relative",
    minHeight: RAIL_MIN_H,
    paddingHorizontal: 3,
    paddingVertical: 0,
  },
  tabsRow: {
    flexDirection: "row",
    alignItems: "stretch",
    minHeight: RAIL_MIN_H,
  },
  tabCell: {
    flex: 1,
    zIndex: 2,
  },
  tabContent: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 5,
  },
  tabIconLabel: {
    alignItems: "center",
    justifyContent: "center",
    gap: 1,
  },
  label: {
    fontWeight: "800",
    fontSize: 10,
    letterSpacing: 0.2,
    maxWidth: "100%",
  },
  thumbShell: {
    position: "absolute",
    left: 0,
    zIndex: 1,
    borderRadius: THUMB_RADIUS,
    borderWidth: 1,
    overflow: "hidden",
  },
  thumbRim: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: THUMB_RADIUS,
    borderWidth: StyleSheet.hairlineWidth,
    pointerEvents: "none",
  },
});
