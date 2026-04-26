import { forwardRef, useMemo, useState } from "react";
import {
    LayoutChangeEvent,
    StyleProp,
    StyleSheet,
    View,
    ViewStyle,
} from "react-native";
import {
    Gesture,
    GestureDetector,
    GestureStateChangeEvent,
    TapGestureHandlerEventPayload,
} from "react-native-gesture-handler";
import Animated, {
    Easing,
    runOnJS,
    useAnimatedStyle,
    useSharedValue,
    withDelay,
    withTiming,
} from "react-native-reanimated";

import { usePalette } from "../hooks/usePalette";
import LiquidBlurView from "./LiquidBlurView";
import SkiaLiquidChrome from "./SkiaLiquidChrome";

const ease = Easing.bezier(0.25, 0.1, 0.25, 1);
const easeOutExpo = Easing.bezier(0.16, 1, 0.3, 1);

const easeOutElastic = (bounciness: number) => {
  "worklet";
  return (x: number) => {
    "worklet";
    const c4 = (2 * Math.PI) / (4 / bounciness);
    return x === 0
      ? 0
      : x === 1
        ? 1
        : Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * c4) + 1;
  };
};

const BEGIN_ANIMATION_CONFIG = {
  duration: 280,
  easing: ease,
};

const END_ANIMATION_CONFIG = {
  duration: 1200,
  easing: easeOutElastic(1),
};

type Props = {
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
  disabled?: boolean;
  onPress?: (e: GestureStateChangeEvent<TapGestureHandlerEventPayload>) => void;
  hitSlop?: number;
  /** Defaults to theme `liquidGlass.button` when omitted */
  intensity?: number;
  tint?: "light" | "dark" | "default";
  chromeEmphasis?: boolean;
  disableScaleAnimation?: boolean;
  disableHighlightEffect?: boolean;
  accessibilityRole?: "button";
  accessibilityLabel?: string;
};

export const LiquidGlassButton = forwardRef<View, Props>(
  (
    {
      style,
      children,
      disabled = false,
      onPress,
      hitSlop = 8,
      intensity,
      tint = "light",
      chromeEmphasis = false,
      disableScaleAnimation = false,
      disableHighlightEffect = false,
      accessibilityRole,
      accessibilityLabel,
    },
    ref,
  ) => {
    const { palette, isDark } = usePalette();
    const tokenBlur = useMemo(
      () =>
        isDark
          ? palette.liquidGlass.button.dark
          : palette.liquidGlass.button.light,
      [isDark, palette.liquidGlass.button.dark, palette.liquidGlass.button.light],
    );
    const blurIntensity = intensity ?? tokenBlur;
    const scale = useSharedValue(1);
    const scaleX = useSharedValue(1);
    const scaleY = useSharedValue(1);
    const translateX = useSharedValue(0);
    const translateY = useSharedValue(0);
    const highlightOpacity = useSharedValue(0);
    const zIndex = useSharedValue(0);
    const [buttonWidth, setButtonWidth] = useState<number | null>(null);
    const [size, setSize] = useState({ width: 0, height: 0 });

    const handleLayout = (event: LayoutChangeEvent) => {
      const { width, height } = event.nativeEvent.layout;
      if (buttonWidth === null) {
        setButtonWidth(width);
      }
      setSize({ width, height });
    };

    const shouldDisableScale =
      disableScaleAnimation || (buttonWidth ?? 0) > 300;
    const flattenedStyle = StyleSheet.flatten(style);
    const borderRadius = flattenedStyle?.borderRadius ?? palette.radius.button;

    const outerStyle = {
      flex: flattenedStyle?.flex,
      borderRadius,
      overflow: "hidden" as const,
      marginHorizontal: flattenedStyle?.marginHorizontal,
      marginVertical: flattenedStyle?.marginVertical,
      marginLeft: flattenedStyle?.marginLeft,
      marginRight: flattenedStyle?.marginRight,
      marginTop: flattenedStyle?.marginTop,
      marginBottom: flattenedStyle?.marginBottom,
      position: flattenedStyle?.position,
      top: flattenedStyle?.top,
      left: flattenedStyle?.left,
      right: flattenedStyle?.right,
      bottom: flattenedStyle?.bottom,
      zIndex: flattenedStyle?.zIndex,
      opacity: disabled ? 0.5 : flattenedStyle?.opacity,
    } as const;

    const innerStyle = {
      ...flattenedStyle,
      borderRadius,
      flex: undefined,
      marginHorizontal: undefined,
      marginLeft: undefined,
      marginRight: undefined,
      marginTop: undefined,
      marginBottom: undefined,
      marginVertical: undefined,
      position: undefined,
      top: undefined,
      left: undefined,
      right: undefined,
      bottom: undefined,
      zIndex: undefined,
      opacity: undefined,
      overflow: "hidden" as const,
    };

    const animatedContainerStyle = useAnimatedStyle(() => ({
      transform: [
        { translateX: translateX.value },
        { translateY: translateY.value },
        { scale: scale.value },
        { scaleX: scaleX.value },
        { scaleY: scaleY.value },
      ],
      zIndex: (flattenedStyle?.zIndex ?? 0) + zIndex.value,
    }));

    const animatedHighlightStyle = useAnimatedStyle(() => ({
      ...StyleSheet.absoluteFillObject,
      backgroundColor: "rgba(255, 255, 255, 0.24)",
      opacity: highlightOpacity.value,
      pointerEvents: "none" as const,
    }));

    const panGesture = useMemo(
      () =>
        Gesture.Pan()
          .enabled(!disabled && !shouldDisableScale)
          .activeOffsetY([-5, 5])
          .activeOffsetX([-5, 5])
          .minDistance(0)
          .maxPointers(1)
          .onUpdate((e) => {
            "worklet";
            const dragY = e.translationY;
            const dragX = e.translationX;

            const rawFactorY = Math.abs(dragY) / 80;
            const rawFactorX = Math.abs(dragX) / 80;
            const dragFactorY = Math.log(1 + rawFactorY * 2) / Math.log(3);
            const dragFactorX = Math.log(1 + rawFactorX * 2) / Math.log(3);

            const scaleYFromVertical = dragFactorY * 0.1;
            const scaleXFromVertical = -dragFactorY * 0.1;
            const scaleXFromHorizontal = dragFactorX * 0.1;
            const scaleYFromHorizontal = -dragFactorX * 0.1;

            scaleY.value = 1 + scaleYFromVertical + scaleYFromHorizontal;
            scaleX.value = 1 + scaleXFromVertical + scaleXFromHorizontal;
            translateX.value =
              Math.sign(dragX) * Math.log(1 + Math.abs(dragX) / 20) * 6;
            translateY.value =
              Math.sign(dragY) * Math.log(1 + Math.abs(dragY) / 20) * 6;
          })
          .onFinalize(() => {
            "worklet";
            scaleX.value = withTiming(1, END_ANIMATION_CONFIG);
            scaleY.value = withTiming(1, END_ANIMATION_CONFIG);
            translateX.value = withTiming(0, END_ANIMATION_CONFIG);
            translateY.value = withTiming(0, END_ANIMATION_CONFIG);
          }),
      [
        disabled,
        shouldDisableScale,
        scaleX,
        scaleY,
        translateX,
        translateY,
      ],
    );

    const tapGesture = useMemo(
      () =>
        Gesture.Tap()
          .enabled(!disabled)
          .hitSlop(hitSlop)
          .onTouchesDown(() => {
            "worklet";
            if (!shouldDisableScale) {
              scale.value = withTiming(1.14, BEGIN_ANIMATION_CONFIG);
            }
            if (!disableHighlightEffect) {
              highlightOpacity.value = withTiming(1, BEGIN_ANIMATION_CONFIG);
            }
            zIndex.value = 999;
          })
          .onTouchesCancelled(() => {
            "worklet";
            if (!shouldDisableScale) {
              scale.value = withTiming(1, END_ANIMATION_CONFIG);
            }
            if (!disableHighlightEffect) {
              highlightOpacity.value = withTiming(0, {
                duration: END_ANIMATION_CONFIG.duration / 1.5,
                easing: easeOutExpo,
              });
            }
            zIndex.value = withDelay(
              END_ANIMATION_CONFIG.duration,
              withTiming(0, { duration: 0 }),
            );
          })
          .onEnd((e) => {
            "worklet";
            if (!shouldDisableScale) {
              scale.value = withTiming(1, END_ANIMATION_CONFIG);
            }
            if (!disableHighlightEffect) {
              highlightOpacity.value = withTiming(0, {
                duration: END_ANIMATION_CONFIG.duration / 1.5,
                easing: easeOutExpo,
              });
            }
            zIndex.value = withDelay(
              END_ANIMATION_CONFIG.duration,
              withTiming(0, { duration: 0 }),
            );
            if (onPress) {
              runOnJS(onPress)(e);
            }
          }),
      [
        disabled,
        hitSlop,
        shouldDisableScale,
        disableHighlightEffect,
        onPress,
        highlightOpacity,
        scale,
        zIndex,
      ],
    );

    const composedGesture = useMemo(
      () => Gesture.Exclusive(panGesture, tapGesture),
      [tapGesture, panGesture],
    );

    return (
      <Animated.View
        ref={ref}
        style={[outerStyle, animatedContainerStyle]}
        onLayout={handleLayout}
        accessibilityRole={accessibilityRole}
        accessibilityLabel={accessibilityLabel}
      >
        <GestureDetector gesture={composedGesture}>
          <View style={innerStyle}>
            <LiquidBlurView
              intensity={blurIntensity}
              tint={tint}
              style={StyleSheet.absoluteFillObject}
            />
            <SkiaLiquidChrome
              width={size.width}
              height={size.height}
              borderRadius={Number(borderRadius) || palette.radius.button}
              emphasis={chromeEmphasis}
            />
            {children}
            <Animated.View style={[animatedHighlightStyle, { borderRadius }]} />
          </View>
        </GestureDetector>
      </Animated.View>
    );
  },
);

LiquidGlassButton.displayName = "LiquidGlassButton";

export default LiquidGlassButton;
