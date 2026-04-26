import { useCallback, useMemo, useRef } from "react";
import {
  ListRenderItem,
  NativeScrollEvent,
  NativeSyntheticEvent,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { FlatList } from "react-native-gesture-handler";

import { usePalette } from "../hooks/usePalette";
import { withAlpha } from "../styles/designTokens";

const ROW_H = 40;
const VISIBLE_ROWS = 5;
const PAD_ROWS = 2;
export const STEP_NUM_MIN = 1;
export const STEP_NUM_MAX = 999;

type Props = {
  value: number;
  onChange: (n: number) => void;
};

const DATA = Array.from(
  { length: STEP_NUM_MAX - STEP_NUM_MIN + 1 },
  (_, i) => STEP_NUM_MIN + i,
);

export default function StepNumberPicker({ value, onChange }: Props) {
  const { palette, isDark } = usePalette();
  const listRef = useRef<FlatList<number>>(null);
  const didInitialScroll = useRef(false);

  const highlightStyle = useMemo(
    () => ({
      backgroundColor: withAlpha(palette.accent.lilac, isDark ? 0.14 : 0.1),
      borderColor: withAlpha(palette.accent.lilac, isDark ? 0.36 : 0.26),
      borderRadius: palette.radius.input,
    }),
    [isDark, palette.accent.lilac, palette.radius.input],
  );

  const clamped = Math.min(
    STEP_NUM_MAX,
    Math.max(STEP_NUM_MIN, Math.round(value)),
  );

  const scrollToValue = useCallback((n: number, animated: boolean) => {
    const idx = n - STEP_NUM_MIN;
    const y = idx * ROW_H;
    listRef.current?.scrollToOffset({ offset: y, animated });
  }, []);

  const applyScrollEnd = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const y = e.nativeEvent.contentOffset.y;
      let n = Math.round(y / ROW_H) + STEP_NUM_MIN;
      n = Math.min(STEP_NUM_MAX, Math.max(STEP_NUM_MIN, n));
      onChange(n);
      scrollToValue(n, true);
    },
    [onChange, scrollToValue],
  );

  const onListLayout = useCallback(() => {
    if (didInitialScroll.current) return;
    didInitialScroll.current = true;
    requestAnimationFrame(() => {
      scrollToValue(clamped, false);
    });
  }, [clamped, scrollToValue]);

  const getItemLayout = useCallback(
    (_: unknown, index: number) => ({
      length: ROW_H,
      offset: ROW_H * index,
      index,
    }),
    [],
  );

  const renderItem: ListRenderItem<number> = useCallback(
    ({ item }) => {
      const active = item === clamped;
      return (
        <View style={styles.row}>
          <Text
            style={[
              styles.num,
              { color: active ? palette.ink : palette.inkFaint },
              active && styles.numActive,
            ]}
          >
            {item}
          </Text>
        </View>
      );
    },
    [clamped, palette.ink, palette.inkFaint],
  );

  const keyExtractor = useCallback((n: number) => String(n), []);

  return (
    <View style={styles.wrap}>
      <View style={[styles.highlight, highlightStyle]} pointerEvents="none" />
      <FlatList
        ref={listRef}
        data={DATA}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        getItemLayout={getItemLayout}
        onLayout={onListLayout}
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled
        removeClippedSubviews={false}
        snapToInterval={ROW_H}
        snapToAlignment="start"
        decelerationRate="fast"
        bounces
        keyboardShouldPersistTaps="handled"
        onMomentumScrollEnd={applyScrollEnd}
        scrollEventThrottle={16}
        contentContainerStyle={{
          paddingTop: PAD_ROWS * ROW_H,
          paddingBottom: PAD_ROWS * ROW_H,
        }}
        style={styles.list}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignSelf: "stretch",
    position: "relative",
  },
  list: {
    height: VISIBLE_ROWS * ROW_H,
    width: "100%",
  },
  highlight: {
    position: "absolute",
    left: 12,
    right: 12,
    top: 2 * ROW_H,
    height: ROW_H,
    borderWidth: StyleSheet.hairlineWidth + 1,
    zIndex: 0,
  },
  row: {
    height: ROW_H,
    justifyContent: "center",
    alignItems: "center",
    zIndex: 1,
  },
  num: {
    fontSize: 20,
    fontWeight: "600",
  },
  numActive: {
    fontSize: 24,
    fontWeight: "800",
  },
});
