import { memo, useEffect } from "react";
import { Platform, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedProps,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";

import type { BoardEdgeStrokeGroup } from "../lib/boardLinks";

type Props = {
  width: number;
  height: number;
  groups: BoardEdgeStrokeGroup[];
  isDragging: boolean;
  /** Faster dash motion while choosing a bubble / add sheet (link emphasis). */
  emphasize?: boolean;
  /** Skip motion on links (accessibility) */
  reduceMotion?: boolean;
};

const AnimatedPath = Animated.createAnimatedComponent(Path);

const DASH_PATTERN = "7 11";
const DASH_CYCLE = 18;

/**
 * Straight segment links only (`M L` paths). Butt caps + solid strokes (no bbox‑skewed
 * objectBoundingBox gradients) for crisp geometry and lighter GPU work.
 */
function BoardEdgeSvg({
  width,
  height,
  groups,
  isDragging,
  emphasize,
  reduceMotion,
}: Props) {
  const dashOffset = useSharedValue(0);

  const showDash = !reduceMotion;
  const manyLinkGroups = groups.length >= 56;

  useEffect(() => {
    if (reduceMotion) {
      cancelAnimation(dashOffset);
      dashOffset.value = 0;
      return;
    }
    if (isDragging) {
      cancelAnimation(dashOffset);
      return;
    }
    if (manyLinkGroups) {
      cancelAnimation(dashOffset);
      dashOffset.value = 0;
      return;
    }
    const duration = emphasize ? 1600 : 3200;
    dashOffset.value = withRepeat(
      withTiming(DASH_CYCLE, {
        duration,
        easing: Easing.linear,
      }),
      -1,
      false,
    );
  }, [isDragging, emphasize, reduceMotion, manyLinkGroups, dashOffset]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: -dashOffset.value,
  }));

  if (width < 24 || height < 24 || groups.length === 0) return null;

  /** Many `AnimatedPath` + shared `dashOffset` is costly — static dashed or solid paths only. */
  const animateDashFlow = showDash && !isDragging && !manyLinkGroups;

  const rasterizeIdle =
    Platform.OS === "android"
      ? { renderToHardwareTextureAndroid: true as const }
      : Platform.OS === "ios"
        ? { shouldRasterizeIOS: true as const }
        : {};

  return (
    <View
      style={[styles.wrap, { opacity: isDragging ? 0.92 : 1 }]}
      pointerEvents="none"
      collapsable={false}
      {...(isDragging ? {} : rasterizeIdle)}
    >
      <Svg width={width} height={height} style={styles.svg} pointerEvents="none">
        {groups.map((g, i) => (
          <Path
            key={`${i}-halo`}
            d={g.d}
            stroke={g.glow}
            strokeWidth={3.1}
            strokeOpacity={0.36}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
        {animateDashFlow
          ? groups.map((g, i) => (
              <AnimatedPath
                key={`${i}-flow`}
                d={g.d}
                stroke={g.core}
                strokeWidth={1.62}
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={DASH_PATTERN}
                animatedProps={animatedProps}
              />
            ))
            : groups.map((g, i) => (
              <Path
                key={`${i}-core`}
                d={g.d}
                stroke={g.core}
                strokeWidth={1.68}
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={
                  showDash && !isDragging ? DASH_PATTERN : undefined
                }
              />
            ))}
      </Svg>
    </View>
  );
}

const MemoBoardEdgeSvg = memo(BoardEdgeSvg);
MemoBoardEdgeSvg.displayName = "BoardEdgeSvg";
export default MemoBoardEdgeSvg;

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    left: 0,
    top: 0,
    zIndex: 12,
    elevation: 0,
  },
  svg: {
    backgroundColor: "transparent",
  },
});
