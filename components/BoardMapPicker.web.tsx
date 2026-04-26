import { useCallback, useEffect, useState } from "react";
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";

import { usePalette } from "@/app/hooks/usePalette";

import type { BoardMapPickerProps } from "./BoardMapPicker.types";

export default function BoardMapPicker({
  latitude,
  longitude,
  onChange,
}: BoardMapPickerProps) {
  const { palette } = usePalette();
  const [latText, setLatText] = useState(
    latitude != null ? String(latitude) : "",
  );
  const [lngText, setLngText] = useState(
    longitude != null ? String(longitude) : "",
  );

  useEffect(() => {
    setLatText(latitude != null ? String(latitude) : "");
    setLngText(longitude != null ? String(longitude) : "");
  }, [latitude, longitude]);

  const apply = useCallback(() => {
    const la = Number.parseFloat(latText.replace(",", "."));
    const lo = Number.parseFloat(lngText.replace(",", "."));
    if (!Number.isFinite(la) || !Number.isFinite(lo)) return;
    if (la < -90 || la > 90 || lo < -180 || lo > 180) return;
    onChange(la, lo);
  }, [latText, lngText, onChange]);

  const inputStyle = (extra?: TextInputProps["style"]) => [
    styles.input,
    {
      borderColor: palette.outline.soft,
      backgroundColor: palette.surface.cream,
      color: palette.ink,
    },
    extra,
  ];

  return (
    <View style={styles.block}>
      <Text style={[styles.hint, { color: palette.inkMuted }]}>
        Interactive maps run on iOS and Android. Enter latitude and longitude
        here, then Save.
      </Text>
      <TextInput
        value={latText}
        onChangeText={setLatText}
        onBlur={apply}
        placeholder="Latitude (e.g. 50.06)"
        placeholderTextColor={palette.inkFaint}
        keyboardType="numbers-and-punctuation"
        style={inputStyle()}
      />
      <TextInput
        value={lngText}
        onChangeText={setLngText}
        onBlur={apply}
        placeholder="Longitude (e.g. 19.94)"
        placeholderTextColor={palette.inkFaint}
        keyboardType="numbers-and-punctuation"
        style={inputStyle({ marginTop: 8 })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  block: { marginTop: 4 },
  hint: {
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 17,
    marginBottom: 10,
  },
  input: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    fontWeight: "700",
  },
});
