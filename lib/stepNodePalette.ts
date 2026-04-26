/**
 * Step node swatches — hues aligned to Pharmacy Y2K chart accents (rose, sky, lilac,
 * mint) so rings read clearly on the board without neon harshness.
 */
export const STEP_COLOR_PALETTE: { code: string; hex: string }[] = [
  { code: "S01", hex: "#E868A8" },
  { code: "S02", hex: "#52B4E8" },
  { code: "S03", hex: "#42C090" },
  { code: "S04", hex: "#E0A838" },
  { code: "S05", hex: "#E05890" },
  { code: "S06", hex: "#A888E8" },
  { code: "S07", hex: "#4890DC" },
  { code: "S08", hex: "#E8B048" },
  { code: "S09", hex: "#38B090" },
  { code: "S10", hex: "#7890E8" },
  { code: "S11", hex: "#E87860" },
  { code: "S12", hex: "#40C4A8" },
  { code: "S13", hex: "#D86098" },
  { code: "S14", hex: "#E89840" },
  { code: "S15", hex: "#3888D8" },
  { code: "S16", hex: "#9078E0" },
  { code: "S17", hex: "#E07080" },
  { code: "S18", hex: "#30B8A0" },
  { code: "S19", hex: "#90B848" },
  { code: "S20", hex: "#E070B8" },
  { code: "S21", hex: "#4888E8" },
  { code: "S22", hex: "#E0C040" },
  { code: "S23", hex: "#9888E8" },
  { code: "S24", hex: "#F078B0" },
];

export function hexForStepCode(code: string): string {
  const key = code.trim().toUpperCase();
  const hit = STEP_COLOR_PALETTE.find((p) => p.code === key);
  return hit?.hex ?? STEP_COLOR_PALETTE[0].hex;
}
