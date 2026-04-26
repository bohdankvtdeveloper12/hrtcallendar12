/**
 * One-tap “ready” copy for specific node types (meal, hydration, break) and hair
 * row packs — used in each node’s detail sheet, not in the type picker.
 */
export const READY_HAIR: { id: "full" | "quick"; title: string; subtitle: string }[] = [
  {
    id: "full",
    title: "Full wash chain",
    subtitle: "When → dry · 6 hair bubbles in one row",
  },
  {
    id: "quick",
    title: "Quick strip",
    subtitle: "Wet → wash → treat",
  },
];

export const READY_MEALS: { id: string; title: string; caption: string }[] = [
  { id: "m1", title: "Light ~400 kcal", caption: "Meal · ~400 kcal · log calories" },
  { id: "m2", title: "Standard ~600 kcal", caption: "Meal · ~600 kcal · balanced plate" },
  { id: "m3", title: "Protein target", caption: "Meal · high protein · ~30g" },
  { id: "m4", title: "Macro log", caption: "Meal · count macros in app" },
];

export const READY_HYDRATION: { id: string; title: string; caption: string }[] = [
  { id: "h1", title: "500 ml", caption: "Hydration · 500 ml water" },
  { id: "h2", title: "1 L by evening", caption: "Hydration · 1 L water goal" },
  { id: "h3", title: "Electrolytes", caption: "Hydration · electrolyte drink" },
  { id: "h4", title: "Bottle fill", caption: "Hydration · refill bottle · track sips" },
];

export const READY_BREAKS: { id: string; title: string; caption: string }[] = [
  { id: "b1", title: "5 min off-screen", caption: "Break · 5 min away from screen" },
  { id: "b2", title: "Walk 10 min", caption: "Break · 10 min walk" },
  { id: "b3", title: "Coffee + stretch", caption: "Break · coffee + stretch" },
  { id: "b4", title: "Pomodoro pause", caption: "Break · 15 min full pause" },
];
