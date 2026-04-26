/**
 * Optional hormone / care category for doses and Plan med bubbles.
 * On-device labels only — not medical advice.
 */
export type HrtMedKind =
  | "estrogen"
  | "testosterone"
  | "antiandrogen"
  | "progesterone"
  | "blocker"
  | "other";

export const HRT_MED_KIND_CHIPS: {
  id: HrtMedKind;
  label: string;
  short: string;
}[] = [
  { id: "estrogen", label: "Estrogen", short: "E" },
  { id: "testosterone", label: "Testosterone", short: "T" },
  { id: "antiandrogen", label: "Anti-androgen", short: "AA" },
  { id: "progesterone", label: "Progesterone", short: "P" },
  { id: "blocker", label: "Blocker (GnRH)", short: "Gn" },
  { id: "other", label: "Other / unsure", short: "?" },
];

export function hrtMedKindLabel(id: HrtMedKind | undefined): string | null {
  if (!id) return null;
  return HRT_MED_KIND_CHIPS.find((c) => c.id === id)?.label ?? null;
}

export function hrtMedKindShort(id: HrtMedKind | undefined): string | null {
  if (!id) return null;
  return HRT_MED_KIND_CHIPS.find((c) => c.id === id)?.short ?? null;
}
