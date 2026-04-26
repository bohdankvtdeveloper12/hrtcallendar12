import DateTimePicker from "@react-native-community/datetimepicker";
import { useCallback, useMemo } from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { usePalette } from "../hooks/usePalette";

type Props = {
  /** `HH:MM` 24h, shown and updated from the picker */
  value: string;
  onChange: (hhmm: string) => void;
};

export function parseTimeStringToDate(hhmm: string): Date {
  const d = new Date();
  d.setSeconds(0, 0);
  const m = hhmm.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (m) {
    let h = parseInt(m[1], 10);
    const min = parseInt(m[2], 10);
    h = Math.min(23, Math.max(0, h));
    d.setHours(h, Math.min(59, Math.max(0, min)), 0, 0);
  } else {
    d.setHours(12, 0, 0, 0);
  }
  return d;
}

export function dateToHHMM(d: Date): string {
  const h = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${h}:${min}`;
}

const PRESETS = [
  "07:00",
  "08:00",
  "09:00",
  "12:00",
  "13:00",
  "15:00",
  "18:00",
  "20:00",
  "21:00",
];

function PresetChips({
  onSelect,
}: {
  onSelect: (t: string) => void;
}) {
  const { palette } = usePalette();
  return (
    <View style={styles.chipRow}>
      {PRESETS.map((t) => (
        <Pressable
          key={t}
          style={[
            styles.chip,
            {
              backgroundColor: palette.surface.white,
              borderColor: palette.outline.soft,
            },
          ]}
          onPress={() => onSelect(t)}
        >
          <Text style={[styles.chipTxt, { color: palette.ink }]}>{t}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/**
 * Time control for board “time” nodes: native **spinner** wheels (iOS / Android) via
 * `@react-native-community/datetimepicker`; web falls back to numeric input + presets.
 */
export default function BoardTimePicker({ value, onChange }: Props) {
  const { palette, isDark } = usePalette();
  const dateValue = useMemo(() => parseTimeStringToDate(value), [value]);

  const onNativeChange = useCallback(
    (event: { type?: string } | unknown, selected?: Date) => {
      const ev = event as { type?: string };
      if (ev?.type === "dismissed") return;
      if (!selected) return;
      onChange(dateToHHMM(selected));
    },
    [onChange],
  );

  if (Platform.OS === "web") {
    return (
      <View style={styles.block}>
        <TextInput
          value={value}
          onChangeText={onChange}
          placeholder="HH:MM"
          placeholderTextColor={palette.inkFaint}
          style={[
            styles.input,
            {
              borderColor: palette.outline.soft,
              color: palette.ink,
              backgroundColor: palette.surface.white,
            },
          ]}
          keyboardType="numbers-and-punctuation"
        />
        <PresetChips onSelect={onChange} />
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
          mode="time"
          display="spinner"
          minuteInterval={1}
          themeVariant={isDark ? "dark" : "light"}
          onChange={onNativeChange}
          style={styles.picker}
        />
      </View>
      <PresetChips onSelect={onChange} />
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
    marginBottom: 10,
  },
  picker: {
    width: "100%",
    height: Platform.OS === "ios" ? 196 : 210,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 4,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipTxt: { fontSize: 12, fontWeight: "800" },
});
