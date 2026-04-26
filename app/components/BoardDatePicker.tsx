import DateTimePicker from "@react-native-community/datetimepicker";
import { useCallback, useMemo } from "react";
import { Platform, StyleSheet, TextInput, View } from "react-native";

import { formatYmdLocal, parseYmdToLocalNoon } from "../lib/boardDateYmd";
import { usePalette } from "../hooks/usePalette";

type Props = {
  valueYmd: string;
  onChangeYmd: (ymd: string) => void;
};

/**
 * Date-only picker for board “date pin” nodes — native spinner on iOS/Android, `type="date"` on web.
 */
export default function BoardDatePicker({ valueYmd, onChangeYmd }: Props) {
  const { palette, isDark } = usePalette();
  const dateValue = useMemo(
    () => parseYmdToLocalNoon(valueYmd),
    [valueYmd],
  );

  const onNativeChange = useCallback(
    (event: { type?: string } | unknown, selected?: Date) => {
      const ev = event as { type?: string };
      if (ev?.type === "dismissed") return;
      if (!selected) return;
      onChangeYmd(formatYmdLocal(selected));
    },
    [onChangeYmd],
  );

  if (Platform.OS === "web") {
    return (
      <View style={styles.block}>
        <TextInput
          value={valueYmd}
          onChangeText={(t) => {
            const s = t.trim();
            if (/^\d{4}-\d{2}-\d{2}$/.test(s)) onChangeYmd(s);
          }}
          placeholder="yyyy-mm-dd"
          placeholderTextColor={palette.inkFaint}
          autoCapitalize="none"
          autoCorrect={false}
          style={[
            styles.input,
            {
              borderColor: palette.outline.soft,
              color: palette.ink,
              backgroundColor: palette.surface.white,
            },
          ]}
        />
      </View>
    );
  }

  return (
    <View style={styles.block}>
      <View
        style={[
          styles.pickerShell,
          {
            borderColor: palette.outline.soft,
            backgroundColor: palette.surface.white,
          },
        ]}
      >
        <DateTimePicker
          value={dateValue}
          mode="date"
          display="spinner"
          themeVariant={isDark ? "dark" : "light"}
          onChange={onNativeChange}
          style={styles.picker}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { marginTop: 4 },
  input: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 17,
    fontWeight: "700",
  },
  pickerShell: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: "hidden",
    marginBottom: 4,
  },
  picker: {
    width: "100%",
    height: Platform.OS === "ios" ? 196 : 210,
  },
});
