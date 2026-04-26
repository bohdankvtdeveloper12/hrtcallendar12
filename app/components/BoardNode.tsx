import type { BlurTint } from "expo-blur";
import { ImpactFeedbackStyle } from "expo-haptics";
import { appHaptics } from "@/lib/appHaptics";
import { LinearGradient } from "expo-linear-gradient";
import { memo, useEffect, useMemo } from "react";
import {
  DynamicColorIOS,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  cancelAnimation,
  interpolate,
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import { hrtMedKindShort } from "../../lib/hrtMedKind";
import type { QuickNode } from "../../lib/quickBoardStore";
import { hexForStepCode } from "../../lib/stepNodePalette";
import { boardGlyphHex } from "../styles/boardGlyphPalette";
import { formatBoardDateReadable } from "../lib/boardDateYmd";
import { hairBubbleFaceLabel } from "../lib/hairBoard";
import { socialPlatformLabel } from "../lib/socialPlatforms";
import { isSocialPlatformId } from "../lib/socialPlatformBrandIcon";
import { BoardQuickTypeLucide } from "../lib/boardTypeLucideGlyph";
import { timeFlexBandDisplayLabel } from "../lib/boardTimeResolve";
import { usePalette } from "../hooks/usePalette";
import { boardNodeDraftBorderColor } from "../lib/nativeTabChrome";
import type { AppTheme } from "../styles/designTokens";
import LiquidBlurView from "./LiquidBlurView";
import SkiaLiquidChrome from "./SkiaLiquidChrome";

export const BOARD_NODE_SIZE = 58;
/** Step bubbles render smaller than other types */
export const STEP_NODE_SIZE = 48;

/** Limit runOnJS during pan — keeps heavy boards (many links) from stalling the UI thread */
const DRAG_TO_JS_MS = 22;

const SPRING = { damping: 32, stiffness: 540 };
const SPRING_SNAPPY = { damping: 34, stiffness: 580 };
const SPRING_REDUCED = { damping: 38, stiffness: 620 };
const TAP_SPRING = { damping: 15, stiffness: 400, mass: 0.34 };

const NODE_R = BOARD_NODE_SIZE / 2;

/**
 * Blur materials aligned with system tab chrome (Expo native tabs / iOS liquid glass).
 * @see https://docs.expo.dev/router/advanced/native-tabs/
 */
function nodeChromeBlurTint(isDark: boolean): BlurTint {
  if (Platform.OS === "ios") {
    return isDark ? "systemChromeMaterialDark" : "systemChromeMaterialLight";
  }
  return isDark ? "dark" : "light";
}

type Props = {
  node: QuickNode;
  /** When this node is in a multi-node link cluster, matches other members */
  linkBorderColor?: string;
  maxX: number;
  maxY: number;
  /** Live position while dragging (e.g. trash hit-test) — does not persist */
  onDragMove?: (id: string, x: number, y: number) => void;
  onMoveEnd: (id: string, x: number, y: number) => void;
  onTap: (id: string) => void;
  /** e.g. long-press a link bubble to edit the URL after tap-to-open */
  onLongPress?: (id: string) => void;
  /** Fires on finger down/up on the bubble so parent can lock horizontal sub-board scroll before pan fully activates. */
  onNodePointerLockChange?: (locked: boolean) => void;
  onDragActiveChange?: (id: string, active: boolean) => void;
  /** Lift above other nodes while dragging */
  dragging?: boolean;
  /** Less motion while dragging (accessibility) */
  reduceMotion?: boolean;
  /** Android: skip Skia specular when many nodes — smoother board */
  chromeLite?: boolean;
  /** Light vs dark — passed in so memo + glyphs track appearance toggles */
  isDark: boolean;
  /** Strong ring while the add sheet targets this bubble */
  focused?: boolean;
};

function NodeGlyph({
  iconType,
  socialPlatform,
  dysphoriaRating,
  nodeEmoji,
  size = 24,
  medColor,
  isDark,
}: {
  iconType?: QuickNode["iconType"];
  socialPlatform?: string;
  dysphoriaRating?: 1 | 2 | 3 | 4 | 5;
  nodeEmoji?: string;
  size?: number;
  medColor: string;
  isDark: boolean;
}) {
  return (
    <BoardQuickTypeLucide
      iconType={iconType}
      socialPlatform={socialPlatform}
      dysphoriaRating={dysphoriaRating}
      nodeEmoji={nodeEmoji}
      size={size}
      medColor={medColor}
      isDark={isDark}
    />
  );
}

function BoardNode({
  node,
  linkBorderColor,
  maxX,
  maxY,
  onDragMove,
  onMoveEnd,
  onTap,
  onLongPress,
  onNodePointerLockChange,
  onDragActiveChange,
  dragging,
  reduceMotion,
  chromeLite = false,
  isDark,
  focused = false,
}: Props) {
  const { palette } = usePalette();
  const styles = useMemo(
    () => createBoardNodeStyles(palette, isDark),
    [palette, isDark],
  );
  const draftRingStyle = useMemo(
    () => ({
      borderStyle: "solid" as const,
      borderColor: boardNodeDraftBorderColor(palette),
      borderWidth: palette.outline.width,
    }),
    [palette],
  );
  const x = useSharedValue(node.x);
  const y = useSharedValue(node.y);
  const startX = useSharedValue(node.x);
  const startY = useSharedValue(node.y);
  const drag = useSharedValue(0);
  const appear = useSharedValue(0);
  const lastDragBridgeMs = useSharedValue(0);
  /** Tab-bar style press “squeeze” on the glass face (cleared when a drag starts) */
  const pressBoost = useSharedValue(0);
  /** Soft pulse when the board highlights this bubble (chain pick / sheet focus) */
  const focusPulse = useSharedValue(1);

  const isTyped = Boolean(node.iconType);
  const isStep = node.iconType === "step";

  useEffect(() => {
    appear.value = withSpring(1, reduceMotion ? SPRING_REDUCED : SPRING_SNAPPY);
  }, [appear, reduceMotion]);

  useEffect(() => {
    if (reduceMotion || !focused) {
      cancelAnimation(focusPulse);
      focusPulse.value = withSpring(1, SPRING_REDUCED);
      return;
    }
    focusPulse.value = withRepeat(
      withSequence(
        withTiming(1.045, { duration: 880 }),
        withTiming(1, { duration: 880 }),
      ),
      -1,
      false,
    );
    return () => {
      cancelAnimation(focusPulse);
      focusPulse.value = 1;
    };
  }, [focused, focusPulse, reduceMotion]);

  const pan = Gesture.Pan()
    .minDistance(6)
    .onTouchesDown(() => {
      "worklet";
      if (onNodePointerLockChange) {
        runOnJS(onNodePointerLockChange)(true);
      }
    })
    .onTouchesCancelled(() => {
      "worklet";
      if (onNodePointerLockChange) {
        runOnJS(onNodePointerLockChange)(false);
      }
    })
    .onBegin(() => {
      startX.value = x.value;
      startY.value = y.value;
      lastDragBridgeMs.value = -1e9;
      pressBoost.value = withTiming(0, { duration: 70 });
    })
    /** Trash + drag chrome only after the pan actually activates (not on a short tap). */
    .onStart(() => {
      startX.value = x.value;
      startY.value = y.value;
      drag.value = withSpring(1, reduceMotion ? SPRING_REDUCED : SPRING);
      if (onDragActiveChange) {
        runOnJS(onDragActiveChange)(node.id, true);
      }
    })
    .onUpdate((e) => {
      "worklet";
      const nx = Math.max(0, Math.min(startX.value + e.translationX, maxX));
      const ny = Math.max(0, Math.min(startY.value + e.translationY, maxY));
      x.value = nx;
      y.value = ny;
      if (!onDragMove) return;
      const now = performance.now();
      if (now - lastDragBridgeMs.value < DRAG_TO_JS_MS) return;
      lastDragBridgeMs.value = now;
      runOnJS(onDragMove)(node.id, nx, ny);
    })
    .onEnd(() => {
      drag.value = withSpring(0, reduceMotion ? SPRING_REDUCED : SPRING);
      if (onDragActiveChange) {
        runOnJS(onDragActiveChange)(node.id, false);
      }
      runOnJS(onMoveEnd)(node.id, x.value, y.value);
    })
    .onFinalize(() => {
      if (onNodePointerLockChange) {
        runOnJS(onNodePointerLockChange)(false);
      }
      if (onDragActiveChange) {
        runOnJS(onDragActiveChange)(node.id, false);
      }
    });

  useAnimatedReaction(
    () => [node.x, node.y],
    (next, prev) => {
      if (!prev || next[0] !== prev[0] || next[1] !== prev[1]) {
        x.value = withSpring(node.x, reduceMotion ? SPRING_REDUCED : SPRING);
        y.value = withSpring(node.y, reduceMotion ? SPRING_REDUCED : SPRING);
      }
    },
    [node.x, node.y, reduceMotion],
  );

  const style = useAnimatedStyle(
    () => {
      const tilt = reduceMotion ? 0.6 : 2.2;
      return {
        zIndex: dragging ? 100 : 22,
        transform: [
          { translateX: x.value },
          { translateY: y.value },
          {
            scale:
              interpolate(appear.value, [0, 1], [0.88, 1]) * focusPulse.value,
          },
          {
            rotateZ: `${interpolate(drag.value, [0, 1], [0, tilt])}deg`,
          },
        ],
        opacity: interpolate(appear.value, [0, 1], [0.65, 1]),
        shadowOpacity: interpolate(drag.value, [0, 1], [0.14, 0.36]),
        shadowRadius: interpolate(drag.value, [0, 1], [10, 26]),
        elevation: interpolate(drag.value, [0, 1], [4, 18]),
      };
    },
    [dragging, focusPulse, reduceMotion],
  );

  const glassR = isStep ? STEP_NODE_SIZE / 2 : NODE_R;
  /**
   * Always use blur + Skia chrome (same path as Expo Go / Android). Native Callstack
   * `LiquidGlassView` was removed so TestFlight and `expo start` builds match visually.
   */
  const useNativeGlass = Platform.OS !== "web";

  /** Native-tabs doc: PlatformColor / DynamicColorIOS so chrome tracks ambient light/dark. */
  const adaptiveChromeStroke = useMemo(
    () =>
      Platform.OS === "ios"
        ? DynamicColorIOS({
            light: "rgba(56, 48, 74, 0.44)",
            dark: "rgba(255, 250, 255, 0.36)",
          })
        : palette.glass.stroke,
    [palette.glass.stroke],
  );

  const sheenStyle = useAnimatedStyle(
    () => {
      const motion = reduceMotion ? 0 : 1;
      return {
        opacity:
          0.42 +
          drag.value * 0.22 +
          pressBoost.value * 0.26 * motion,
        transform: reduceMotion
          ? []
          : [
              {
                translateX: interpolate(pressBoost.value, [0, 1], [0, 12]),
              },
              {
                scaleX: interpolate(pressBoost.value, [0, 1], [1, 1.12]),
              },
            ],
      };
    },
    [reduceMotion],
  );

  /** Slight squeeze on the glass slab only — face stays unscaled for crisp vectors (Expo native-tabs style chrome). */
  const pressMaterialStyle = useAnimatedStyle(
    () => ({
      transform: [
        {
          scale: reduceMotion
            ? 1
            : interpolate(pressBoost.value, [0, 1], [1, 0.97]),
        },
      ],
    }),
    [reduceMotion],
  );

  const borderStyle = linkBorderColor
    ? {
        borderColor: linkBorderColor,
        borderWidth: focused ? 3.2 : 2.5,
      }
    : !isTyped
      ? draftRingStyle
      : focused
        ? {
            borderColor: palette.hrt.rhythm.doseAccent,
            borderWidth: 3.2,
          }
        : {
            borderColor: adaptiveChromeStroke,
            borderWidth: palette.outline.width,
          };

  /** Callstack samples use explicit width/height on `LiquidGlassView` (not only absolute fill). */
  const nodeDim = isStep ? STEP_NODE_SIZE : BOARD_NODE_SIZE;

  const faceContent = (
    <>
      {node.iconType === "step" &&
      node.stepNumber != null &&
      node.stepColorCode ? (
        <View
          style={[
            styles.stepNodeFace,
            { backgroundColor: hexForStepCode(node.stepColorCode) },
          ]}
        >
          <Text style={styles.stepNodeNum}>{node.stepNumber}</Text>
        </View>
      ) : node.iconType === "time" && (node.timeOfDay || node.timeFlexBand) ? (
        <View style={styles.timeFace}>
          <Text
            style={styles.timeFaceTxt}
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
            style={styles.timeFaceTxt}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.75}
          >
            {hairBubbleFaceLabel(node)}
          </Text>
        </View>
      ) : node.iconType === "pickDate" && node.pickedDate?.trim() ? (
        <View style={styles.timeFace}>
          <Text
            style={styles.timeFaceTxt}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.72}
          >
            {formatBoardDateReadable(node.pickedDate.trim())}
          </Text>
        </View>
      ) : node.iconType === "task" && node.caption?.trim() ? (
        <View style={styles.taskFace}>
          <Text
            style={styles.taskFaceTxt}
            numberOfLines={2}
            adjustsFontSizeToFit
            minimumFontScale={0.72}
          >
            {node.caption.trim()}
          </Text>
        </View>
      ) : (
        <View style={styles.glyphCol}>
          <View style={[styles.glyph, isTyped && styles.glyphTyped]}>
            <NodeGlyph
              iconType={node.iconType}
              socialPlatform={node.socialPlatform}
              dysphoriaRating={node.dysphoriaRating}
              nodeEmoji={node.nodeEmoji}
              size={
                (node.iconType === "social" &&
                  isSocialPlatformId(node.socialPlatform)) ||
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
              medColor={palette.hrt.rhythm.doseAccent}
              isDark={isDark}
            />
          </View>
          {node.iconType === "med" && hrtMedKindShort(node.hrtMedKind) ? (
            <Text style={[styles.medHrtMini, { color: palette.hrt.rhythm.doseAccent }]}>
              {hrtMedKindShort(node.hrtMedKind)}
            </Text>
          ) : null}
        </View>
      )}
    </>
  );

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[styles.nodeWrap, styles.nodeSlot, style]}>
        <Pressable
          hitSlop={14}
          style={[
            styles.node,
            isStep && styles.nodeStep,
            isStep && styles.nodeStepClear,
            borderStyle,
          ]}
          onPressIn={() => {
            if (reduceMotion) return;
            pressBoost.value = withSpring(1, TAP_SPRING);
          }}
          onPressOut={() => {
            pressBoost.value = withSpring(0, TAP_SPRING);
          }}
          onPress={() => {
            if (Platform.OS !== "web") {
              appHaptics.impactAsync(ImpactFeedbackStyle.Light).catch(
                () => {},
              );
            }
            onTap(node.id);
          }}
          onLongPress={
            onLongPress
              ? () => {
                  if (Platform.OS !== "web") {
                    appHaptics.impactAsync(ImpactFeedbackStyle.Medium).catch(
                      () => {},
                    );
                  }
                  onLongPress(node.id);
                }
              : undefined
          }
          accessibilityRole="button"
          accessibilityLabel={
            node.iconType === "med" && node.caption?.trim()
              ? `Medication ${node.caption.trim()}${
                  hrtMedKindShort(node.hrtMedKind)
                    ? `, ${hrtMedKindShort(node.hrtMedKind)}`
                    : ""
                }`
              : node.iconType === "time" && (node.timeOfDay || node.timeFlexBand)
                ? `Time ${
                    node.timeOfDay?.trim()
                      ? node.timeOfDay
                      : node.timeFlexBand
                        ? timeFlexBandDisplayLabel(node.timeFlexBand)
                        : ""
                  }`
                : node.iconType === "step" &&
                    node.stepNumber != null &&
                    node.stepColorCode
                  ? `Step ${node.stepNumber}`
                  : node.iconType === "hair"
                    ? `Hair ${hairBubbleFaceLabel(node)}${
                        node.caption?.trim() ? `, ${node.caption.trim()}` : ""
                      }`
                    : node.iconType === "pickDate" && node.pickedDate?.trim()
                      ? `Date ${formatBoardDateReadable(node.pickedDate.trim())}${
                          node.caption?.trim() ? `, ${node.caption.trim()}` : ""
                        }`
                    : node.iconType === "task"
                      ? node.caption?.trim()
                        ? `Task, ${node.caption.trim()}`
                        : "Task — add a label to name this beat"
                    : node.iconType === "social"
                      ? `Social, ${node.caption?.trim() || socialPlatformLabel(node.socialPlatform)}`
                    : node.iconType === "dysphoria"
                      ? `Dysphoria check-in${
                          node.caption?.trim() ? `, ${node.caption.trim()}` : ""
                        }`
                    : node.iconType === "emoji" && node.nodeEmoji?.trim()
                      ? `Emoji, ${node.nodeEmoji.trim()}${
                          node.caption?.trim() && node.caption !== node.nodeEmoji
                            ? `, ${node.caption.trim()}`
                            : ""
                        }`
                    : node.iconType === "place" &&
                        node.mapLat != null &&
                        node.mapLng != null
                      ? `Map pin${node.caption?.trim() ? `, ${node.caption.trim()}` : ""}`
                      : node.iconType
                        ? `Day item ${node.iconType}`
                        : "New bubble — tap to choose a type"
          }
        >
          <View
            style={[
              StyleSheet.absoluteFillObject,
              { borderRadius: glassR, overflow: "hidden" },
            ]}
            pointerEvents="box-none"
          >
            <Animated.View
              style={[
                StyleSheet.absoluteFillObject,
                { borderRadius: glassR, overflow: "hidden" },
                pressMaterialStyle,
              ]}
              pointerEvents="none"
            >
              <View
                style={[
                  StyleSheet.absoluteFill,
                  { borderRadius: glassR, overflow: "hidden" },
                ]}
              >
                {useNativeGlass ? (
                  <LiquidBlurView
                    intensity={
                      isDark
                        ? palette.liquidGlass.nodeFallback.dark
                        : palette.liquidGlass.nodeFallback.light
                    }
                    tint={nodeChromeBlurTint(isDark)}
                    style={StyleSheet.absoluteFillObject}
                  />
                ) : null}
                <LinearGradient
                  colors={[
                    palette.glass.tintBlue,
                    palette.glass.tintLavender,
                    palette.glass.tintPink,
                  ]}
                  style={[
                    StyleSheet.absoluteFill,
                    {
                      opacity: chromeLite
                        ? isDark
                          ? 0.34
                          : 0.3
                        : isDark
                          ? 0.26
                          : 0.22,
                    },
                  ]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                />
                {chromeLite ? null : (
                  <SkiaLiquidChrome
                    width={nodeDim}
                    height={nodeDim}
                    borderRadius={glassR}
                    variant="thumb"
                  />
                )}
              </View>
              {!isStep && node.tint ? (
                <View
                  style={[
                    StyleSheet.absoluteFill,
                    { backgroundColor: node.tint, opacity: 0.42 },
                  ]}
                />
              ) : null}
              {!isTyped ? (
                <View
                  style={[StyleSheet.absoluteFill, styles.nodeDraftVeil]}
                />
              ) : null}
              <Animated.View style={[styles.nodeSheen, sheenStyle]}>
                <LinearGradient
                  colors={[palette.glass.sheenTop, "transparent"]}
                  style={StyleSheet.absoluteFill}
                  start={{ x: 0.5, y: 0 }}
                  end={{ x: 0.5, y: 1 }}
                />
              </Animated.View>
              <View
                style={[
                  styles.nodeRim,
                  { borderColor: adaptiveChromeStroke, borderRadius: glassR },
                ]}
              />
            </Animated.View>
            <View style={styles.nodeFace} collapsable={false}>
              {faceContent}
            </View>
          </View>
        </Pressable>
      </Animated.View>
    </GestureDetector>
  );
}

export default memo(BoardNode, (prev, next) => {
  return (
    prev.isDark === next.isDark &&
    prev.dragging === next.dragging &&
    prev.reduceMotion === next.reduceMotion &&
    prev.chromeLite === next.chromeLite &&
    prev.focused === next.focused &&
    prev.linkBorderColor === next.linkBorderColor &&
    prev.maxX === next.maxX &&
    prev.maxY === next.maxY &&
    prev.node.id === next.node.id &&
    prev.node.x === next.node.x &&
    prev.node.y === next.node.y &&
    prev.node.tint === next.node.tint &&
    prev.node.iconType === next.node.iconType &&
    prev.node.stepNumber === next.node.stepNumber &&
    prev.node.stepColorCode === next.node.stepColorCode &&
    prev.node.timeOfDay === next.node.timeOfDay &&
    prev.node.timeFlexBand === next.node.timeFlexBand &&
    prev.node.coachIntent === next.node.coachIntent &&
    prev.node.pickedDate === next.node.pickedDate &&
    prev.node.mapLat === next.node.mapLat &&
    prev.node.mapLng === next.node.mapLng &&
    prev.node.hairPhase === next.node.hairPhase &&
    prev.node.caption === next.node.caption &&
    prev.node.socialPlatform === next.node.socialPlatform &&
    prev.node.dysphoriaRating === next.node.dysphoriaRating &&
    prev.node.boardTodayChecked === next.node.boardTodayChecked &&
    prev.node.nodeEmoji === next.node.nodeEmoji &&
    prev.node.hrtMedKind === next.node.hrtMedKind &&
    prev.node.linkedPharmacyMedId === next.node.linkedPharmacyMedId &&
    prev.node.medTimeHint === next.node.medTimeHint &&
    prev.onDragMove === next.onDragMove &&
    prev.onMoveEnd === next.onMoveEnd &&
    prev.onNodePointerLockChange === next.onNodePointerLockChange &&
    prev.onDragActiveChange === next.onDragActiveChange &&
    prev.onTap === next.onTap &&
    prev.onLongPress === next.onLongPress
  );
});

function createBoardNodeStyles(t: AppTheme, isDark: boolean) {
  return StyleSheet.create({
    nodeWrap: {
      position: "absolute",
    },
    nodeSlot: {
      width: BOARD_NODE_SIZE,
      height: BOARD_NODE_SIZE,
      justifyContent: "center",
      alignItems: "center",
    },
    node: {
      width: BOARD_NODE_SIZE,
      height: BOARD_NODE_SIZE,
      borderRadius: NODE_R,
      backgroundColor: "transparent",
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
      ...t.shadowMd,
    },
    nodeSheen: {
      position: "absolute",
      left: 0,
      right: 0,
      top: 0,
      height: 22,
      overflow: "hidden",
    },
    nodeRim: {
      ...StyleSheet.absoluteFillObject,
      borderWidth: StyleSheet.hairlineWidth,
    },
    nodeDraftVeil: {
      backgroundColor: isDark ? "rgba(40,38,54,0.38)" : "rgba(255,255,255,0.28)",
    },
    nodeFace: {
      ...StyleSheet.absoluteFillObject,
      alignItems: "center",
      justifyContent: "center",
      zIndex: 2,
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
    glyphCol: {
      alignItems: "center",
      justifyContent: "center",
      maxWidth: BOARD_NODE_SIZE + 4,
      paddingHorizontal: 2,
    },
    glyph: {
      alignItems: "center",
      justifyContent: "center",
    },
    glyphTyped: {
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.1,
      shadowRadius: 2,
      elevation: 2,
    },
    medHrtMini: {
      marginTop: -2,
      fontSize: 9,
      fontWeight: "900",
      letterSpacing: 0.2,
    },
    stepNodeFace: {
      alignItems: "center",
      justifyContent: "center",
      width: STEP_NODE_SIZE,
      height: STEP_NODE_SIZE,
      borderRadius: STEP_NODE_SIZE / 2,
      alignSelf: "center",
      borderWidth: 1,
      borderColor: "rgba(255,255,255,0.22)",
    },
    stepNodeNum: {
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
      paddingHorizontal: 3,
      paddingVertical: 4,
      marginHorizontal: 2,
      marginVertical: 2,
      maxWidth: BOARD_NODE_SIZE - 2,
      borderRadius: 12,
      backgroundColor: isDark
        ? "rgba(30, 58, 95, 0.28)"
        : "rgba(224, 242, 254, 0.55)",
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: isDark
        ? "rgba(56, 189, 248, 0.18)"
        : "rgba(3, 105, 161, 0.14)",
    },
    timeFaceTxt: {
      fontSize: 13,
      fontWeight: "900",
      color: t.ink,
      textAlign: "center",
      maxWidth: BOARD_NODE_SIZE - 10,
      letterSpacing: 0.35,
      ...(Platform.OS !== "web"
        ? { fontVariant: ["tabular-nums"] as const }
        : {}),
    },
    /** Same role as a numbered `step` face: shows the human-readable beat next to meds. */
    taskFace: {
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 3,
      paddingVertical: 3,
      marginHorizontal: 2,
      marginVertical: 2,
      maxWidth: BOARD_NODE_SIZE - 2,
      minHeight: 36,
      borderRadius: 12,
      backgroundColor: isDark
        ? "rgba(19, 78, 74, 0.38)"
        : "rgba(204, 251, 241, 0.62)",
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: isDark
        ? "rgba(45, 212, 191, 0.28)"
        : "rgba(13, 148, 136, 0.22)",
    },
    taskFaceTxt: {
      fontSize: 11,
      fontWeight: "900",
      color: t.ink,
      textAlign: "center",
      maxWidth: BOARD_NODE_SIZE - 8,
      letterSpacing: 0.15,
      lineHeight: 13,
    },
  });
}
