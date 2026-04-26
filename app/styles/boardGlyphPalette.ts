import type { QuickType } from "../../lib/quickBoardStore";

/**
 * Board / timeline icon colors — light = bright pastel (matches semantic light); dark = mist.
 */
const LIGHT: Record<NonNullable<QuickType> | "default", string> = {
  task: "#58D0B0",
  time: "#5CC8F0",
  med: "#F078B8",
  reminder: "#F09088",
  meal: "#E8B040",
  exercise: "#68D8B8",
  hydration: "#78E0F0",
  step: "#B898F0",
  break: "#E8A078",
  resource: "#88B8F0",
  sleep: "#B8A8E8",
  errand: "#F0B070",
  place: "#58C8A8",
  pickDate: "#C090E8",
  hair: "#D8A8F0",
  call: "#78C8E8",
  transit: "#A8B8C8",
  memo: "#E8C878",
  social: "#78B8F8",
  dysphoria: "#C898E8",
  emoji: "#F0C860",
  default: "#B898F0",
};

const DARK: Record<NonNullable<QuickType> | "default", string> = {
  task: "#7DD3C4",
  time: "#93C5F5",
  med: "#F0A8D0",
  reminder: "#FDBA8C",
  meal: "#FCD577",
  exercise: "#6EE7B7",
  hydration: "#7DD3FC",
  step: "#D8C8F8",
  break: "#FBC989",
  resource: "#A5C8FC",
  sleep: "#C4B5FD",
  errand: "#FDBA74",
  place: "#6EE7C8",
  pickDate: "#DDD6FE",
  hair: "#E9D5FF",
  call: "#93C5F5",
  transit: "#CBD5E1",
  memo: "#FCD577",
  social: "#93C5F5",
  dysphoria: "#D4B0F0",
  emoji: "#FCD577",
  default: "#C4B5FD",
};

export function boardGlyphHex(
  iconType: QuickType | undefined,
  isDark: boolean,
): string {
  const table = isDark ? DARK : LIGHT;
  if (!iconType) return table.default;
  return table[iconType] ?? table.default;
}
