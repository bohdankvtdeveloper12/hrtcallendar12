import { useCallback, useRef } from "react";
import {
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { ScrollView } from "react-native-gesture-handler";

import { usePalette } from "../hooks/usePalette";
import { STEP_COLOR_PALETTE } from "../../lib/stepNodePalette";
import { withAlpha } from "../styles/designTokens";

/** Match StepNumberPicker wheel geometry */
const ROW_H = 40;
const VISIBLE_ROWS = 5;
const PAD_ROWS = 2;
const COLUMN_H = VISIBLE_ROWS * ROW_H;
const SWATCH = 28;

type PaletteItem = (typeof STEP_COLOR_PALETTE)[number];

type Props = {
  value: string;
  onChange: (code: string) => void;
};

export default function StepColorCodePicker({ value, onChange }: Props) {
  const { palette, isDark } = usePalette();
  const scrollRef = useRef<ScrollView>(null);
  const didInitialScroll = useRef(false);

  const idx = Math.max(
    0,
    STEP_COLOR_PALETTE.findIndex((p) => p.code === value),
  );
  const safeIdx = idx >= 0 ? idx : 0;

  const scrollToIndex = useCallback((i: number, animated: boolean) => {
    const y = i * ROW_H;
    scrollRef.current?.scrollTo({ y, x: 0, animated });
  }, []);

  const applyScrollEnd = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const y = e.nativeEvent.contentOffset.y;
      let i = Math.round(y / ROW_H);
      i = Math.min(STEP_COLOR_PALETTE.length - 1, Math.max(0, i));
      onChange(STEP_COLOR_PALETTE[i].code);
      scrollToIndex(i, true);
    },
    [onChange, scrollToIndex],
  );

  const onScrollLayout = useCallback(() => {
    if (didInitialScroll.current) return;
    didInitialScroll.current = true;
    requestAnimationFrame(() => scrollToIndex(safeIdx, false));
  }, [safeIdx, scrollToIndex]);

  const railBg = withAlpha(palette.accent.lilac, isDark ? 0.16 : 0.12);
  const railBorder = withAlpha(palette.accent.lilac, isDark ? 0.38 : 0.28);
  const swatchOutline = isDark
    ? withAlpha(palette.semantic.ring, 0.35)
    : withAlpha(palette.outline.color, 0.35);
  const selectedRing = palette.hrt.rhythm.doseAccent;
  const selectedHalo = withAlpha(palette.hrt.rhythm.doseAccent, isDark ? 0.2 : 0.14);

  return (
    <View style={styles.wrap}>
      <View
        style={[
          styles.rail,
          {
            backgroundColor: railBg,
            borderColor: railBorder,
            borderRadius: palette.radius.input,
          },
        ]}
        pointerEvents="none"
      />
      <ScrollView
        ref={scrollRef}
        onLayout={onScrollLayout}
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
        removeClippedSubviews={false}
        snapToInterval={ROW_H}
        snapToAlignment="start"
        decelerationRate="fast"
        bounces
        keyboardShouldPersistTaps="handled"
        onMomentumScrollEnd={applyScrollEnd}
        contentContainerStyle={styles.listContent}
        style={styles.list}
      >
        {STEP_COLOR_PALETTE.map((item: PaletteItem, index: number) => {
          const selected = index === safeIdx;
          return (
            <View key={item.code} style={styles.row}>
              <Pressable
                onPress={() => {
                  onChange(item.code);
                  scrollToIndex(index, true);
                }}
                style={({ pressed }) => [
                  styles.swatchOuter,
                  selected && {
                    borderColor: selectedRing,
                    backgroundColor: selectedHalo,
                  },
                  pressed && styles.swatchPressed,
                ]}
              >
                <View
                  style={[
                    styles.swatch,
                    { backgroundColor: item.hex, borderColor: swatchOutline },
                  ]}
                />
              </Pressable>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: "100%",
    height: COLUMN_H,
    position: "relative",
  },
  rail: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 2 * ROW_H,
    height: ROW_H,
    borderWidth: StyleSheet.hairlineWidth + 1,
    zIndex: 0,
  },
  list: {
    height: COLUMN_H,
    width: "100%",
  },
  listContent: {
    paddingTop: PAD_ROWS * ROW_H,
    paddingBottom: PAD_ROWS * ROW_H,
  },
  row: {
    height: ROW_H,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1,
  },
  swatchOuter: {
    width: SWATCH + 8,
    height: SWATCH + 8,
    borderRadius: (SWATCH + 8) / 2,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "transparent",
    backgroundColor: "transparent",
  },
  swatchPressed: {
    opacity: 0.88,
  },
  swatch: {
    width: SWATCH,
    height: SWATCH,
    borderRadius: SWATCH / 2,
    borderWidth: 2,
  },
});
