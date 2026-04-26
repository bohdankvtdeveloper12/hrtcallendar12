import { useMemo } from "react";
import type { TextScalePreset } from "../store/pharmacyTypes";
import { usePharmacy } from "../store/PharmacyContext";

export function scaleFactor(preset: TextScalePreset): number {
  switch (preset) {
    case "comfortable":
      return 1.08;
    case "easy":
      return 1.18;
    default:
      return 1;
  }
}

/** Readable type sizes that respect comfort / older-user presets */
export function useAppTypography() {
  const { preferences } = usePharmacy();
  const preset = preferences.textScale ?? "standard";
  const s = useMemo(() => scaleFactor(preset), [preset]);

  return useMemo(
    () => ({
      preset,
      scale: s,
      hero: Math.round(28 * s),
      title: Math.round(26 * s),
      section: Math.round(15 * s),
      body: Math.round(14 * s),
      small: Math.round(12 * s),
      chip: Math.round(11 * s),
      tabLabel: Math.round(10 * s),
      minTouch: preset === "easy" ? 52 : 44,
    }),
    [preset, s]
  );
}
