import { memo, useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import type { QuickNode } from "../../lib/quickBoardStore";
import { hexForStepCode } from "../../lib/stepNodePalette";
import { BoardQuickTypeLucide } from "../lib/boardTypeLucideGlyph";
import { isSocialPlatformId } from "../lib/socialPlatformBrandIcon";
import { formatBoardDateReadable } from "../lib/boardDateYmd";
import { hairBubbleFaceLabel } from "../lib/hairBoard";
import { timeFlexBandDisplayLabel } from "../lib/boardTimeResolve";
import { usePalette } from "../hooks/usePalette";
import { theme } from "../styles/theme";
import { BOARD_NODE_SIZE, STEP_NODE_SIZE } from "./BoardNode";

type Props = {
  node: QuickNode;
  startX: number;
  startY: number;
  /** Board-space center of the trash target */
  trashCx: number;
  trashCy: number;
  linkBorderColor?: string;
  reduceMotion?: boolean;
  onComplete: () => void;
};

function TrashNodeExit({
  node,
  startX,
  startY,
  trashCx,
  trashCy,
  linkBorderColor,
  reduceMotion,
  onComplete,
}: Props) {
  const { palette, isDark } = usePalette();
  const t = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) {
      onComplete();
      return;
    }
    t.value = withTiming(
      1,
      { duration: 420, easing: Easing.out(Easing.cubic) },
      (finished) => {
        if (finished) {
          runOnJS(onComplete)();
        }
      },
    );
  }, [reduceMotion, onComplete, t]);

  const endX = trashCx - BOARD_NODE_SIZE / 2;
  const endY = trashCy - BOARD_NODE_SIZE / 2;

  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: interpolate(t.value, [0, 1], [startX, endX]) },
      { translateY: interpolate(t.value, [0, 1], [startY, endY]) },
      {
        rotateZ: `${interpolate(t.value, [0, 1], [0, -14])}deg`,
      },
      { scale: interpolate(t.value, [0, 1], [1, 0.18]) },
    ],
    opacity: interpolate(t.value, [0, 0.88, 1], [1, 1, 0]),
  }));

  const isTyped = Boolean(node.iconType);
  const isStep = node.iconType === "step";

  if (reduceMotion) {
    return null;
  }

  return (
    <Animated.View
      style={[styles.wrap, styles.slot, style]}
      pointerEvents="none"
      collapsable={false}
    >
      <View
        style={[
          styles.node,
          isStep && styles.nodeStep,
          isStep && styles.nodeStepClear,
          !isStep && node.tint ? { backgroundColor: node.tint } : null,
          !isTyped && styles.nodeDraftFill,
          linkBorderColor
            ? { borderColor: linkBorderColor, borderWidth: 2.5 }
            : !isTyped
              ? styles.nodeDraftBorder
              : null,
        ]}
      >
        {node.iconType === "step" &&
        node.stepNumber != null &&
        node.stepColorCode ? (
          <View
            style={[
              styles.stepFace,
              { backgroundColor: hexForStepCode(node.stepColorCode) },
            ]}
          >
            <Text style={styles.stepNum}>{node.stepNumber}</Text>
          </View>
        ) : node.iconType === "time" && (node.timeOfDay || node.timeFlexBand) ? (
          <View style={styles.timeFace}>
            <Text
              style={[styles.timeTxt, { color: palette.ink }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.82}
            >
              {node.timeOfDay?.trim()
                ? node.timeOfDay
                : node.timeFlexBand
                  ? `~${timeFlexBandDisplayLabel(node.timeFlexBand)}`
                  : ""}
            </Text>
          </View>
        ) : node.iconType === "hair" ? (
          <View style={styles.timeFace}>
            <Text
              style={[styles.timeTxt, { color: palette.ink }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.72}
            >
              {hairBubbleFaceLabel(node)}
            </Text>
          </View>
        ) : node.iconType === "pickDate" && node.pickedDate?.trim() ? (
          <View style={styles.timeFace}>
            <Text
              style={[styles.timeTxt, { color: palette.ink }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.72}
            >
              {formatBoardDateReadable(node.pickedDate.trim())}
            </Text>
          </View>
        ) : node.iconType === "task" && node.caption?.trim() ? (
          <View
            style={[
              styles.taskLabelFace,
              isDark ? styles.taskLabelFaceDark : styles.taskLabelFaceLight,
            ]}
          >
            <Text
              style={[styles.taskLabelTxt, { color: palette.ink }]}
              numberOfLines={2}
              adjustsFontSizeToFit
              minimumFontScale={0.72}
            >
              {node.caption.trim()}
            </Text>
          </View>
        ) : (
          <View style={[styles.glyph, isTyped && styles.glyphTyped]}>
            <BoardQuickTypeLucide
              iconType={node.iconType}
              socialPlatform={node.socialPlatform}
              dysphoriaRating={node.dysphoriaRating}
              nodeEmoji={node.nodeEmoji}
              size={
                (node.iconType === "social" && isSocialPlatformId(node.socialPlatform)) ||
                (node.iconType === "dysphoria" && node.dysphoriaRating != null) ||
                (node.iconType === "emoji" && node.nodeEmoji?.trim())
                  ? isStep
                    ? 22
                    : BOARD_NODE_SIZE
                  : isTyped
                    ? isStep
                      ? 22
                      : 27
                    : 26
              }
              medColor={palette.accent.pinkDark}
              isDark={isDark}
            />
          </View>
        )}
      </View>
    </Animated.View>
  );
}

export default memo(TrashNodeExit);

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    left: 0,
    top: 0,
    zIndex: 220,
    elevation: 24,
  },
  slot: {
    width: BOARD_NODE_SIZE,
    height: BOARD_NODE_SIZE,
    justifyContent: "center",
    alignItems: "center",
  },
  node: {
    width: BOARD_NODE_SIZE,
    height: BOARD_NODE_SIZE,
    borderRadius: BOARD_NODE_SIZE / 2,
    backgroundColor: "rgba(255,255,255,0.38)",
    borderWidth: theme.outline.width,
    borderColor: theme.outline.color,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    ...theme.shadowMd,
  },
  nodeStep: {
    width: STEP_NODE_SIZE,
    height: STEP_NODE_SIZE,
    borderRadius: STEP_NODE_SIZE / 2,
    alignSelf: "center",
  },
  nodeStepClear: {
    backgroundColor: "transparent",
  },
  nodeDraftFill: {
    backgroundColor: "rgba(255,255,255,0.52)",
  },
  nodeDraftBorder: {
    borderStyle: "solid",
    borderColor: "rgba(200, 170, 230, 0.5)",
  },
  glyph: {
    alignItems: "center",
    justifyContent: "center",
  },
  glyphTyped: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.12,
    shadowRadius: 2,
    elevation: 2,
  },
  stepFace: {
    alignItems: "center",
    justifyContent: "center",
    width: STEP_NODE_SIZE,
    height: STEP_NODE_SIZE,
    borderRadius: STEP_NODE_SIZE / 2,
    alignSelf: "center",
  },
  stepNum: {
    fontSize: 22,
    fontWeight: "900",
    color: "#ffffff",
    textAlign: "center",
    textShadowColor: "rgba(0,0,0,0.35)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  timeFace: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 2,
    width: "100%",
    height: "100%",
  },
  timeTxt: {
    fontSize: 13,
    fontWeight: "900",
    textAlign: "center",
    maxWidth: BOARD_NODE_SIZE - 10,
  },
  taskLabelFace: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 3,
    paddingVertical: 3,
    marginHorizontal: 2,
    marginVertical: 2,
    maxWidth: BOARD_NODE_SIZE - 2,
    minHeight: 36,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  taskLabelFaceLight: {
    backgroundColor: "rgba(204, 251, 241, 0.55)",
    borderColor: "rgba(13, 148, 136, 0.22)",
  },
  taskLabelFaceDark: {
    backgroundColor: "rgba(19, 78, 74, 0.38)",
    borderColor: "rgba(45, 212, 191, 0.28)",
  },
  taskLabelTxt: {
    fontSize: 11,
    fontWeight: "900",
    textAlign: "center",
    maxWidth: BOARD_NODE_SIZE - 8,
    letterSpacing: 0.15,
    lineHeight: 13,
  },
});
