import type { QuickType } from "../../lib/quickBoardStore";
import {
  HAIR_PHASE_CHIPS,
  QUICK_TYPE_LABELS,
  type HairPhase,
} from "../../lib/quickBoardStore";
import {
  SOCIAL_PLATFORM_IDS,
  SOCIAL_PLATFORM_META,
} from "./socialPlatforms";

export type BubblePickerGroupId =
  | "essentials"
  | "body"
  | "meals"
  | "rhythm"
  | "people"
  | "mood"
  | "social"
  | "structure"
  | "hair";

export type BubblePickerItem = {
  type: QuickType;
  /** User-visible label (matches QUICK_TYPE_LABELS when applicable) */
  label: string;
  /** Lowercased search tokens (label words + extras) */
  searchText: string;
  /** When set, this row adds a `hair` bubble with the given phase preset. */
  hairPhase?: HairPhase;
  /** When set with `type: "social"`, stored on the board node. */
  socialPlatform?: string;
};

export const BUBBLE_PICKER_GROUPS: {
  id: BubblePickerGroupId;
  title: string;
  items: BubblePickerItem[];
}[] = [
  {
    id: "essentials",
    title: "Core",
    items: [
      { type: "step", label: "Step", searchText: "step one sequence first routine order" },
      { type: "time", label: "Time", searchText: "time clock hour schedule anchor" },
      { type: "med", label: "Medication", searchText: "med pill dose pharmacy drug" },
      {
        type: "dysphoria",
        label: QUICK_TYPE_LABELS.dysphoria,
        searchText: "dysphoria mood feeling star rate check in",
      },
      { type: "task", label: QUICK_TYPE_LABELS.task, searchText: "task todo checklist list label" },
      { type: "reminder", label: "Reminder", searchText: "reminder bell alert" },
    ],
  },
  {
    id: "body",
    title: "Body",
    items: [
      { type: "exercise", label: "Movement", searchText: "exercise move workout walk run" },
      { type: "hydration", label: "Hydration", searchText: "hydration water drink" },
      { type: "break", label: "Break", searchText: "break pause rest coffee" },
    ],
  },
  {
    id: "meals",
    title: "Meals",
    items: [
      { type: "meal", label: "Meal", searchText: "meal food eat lunch dinner" },
    ],
  },
  {
    id: "rhythm",
    title: "Places",
    items: [
      { type: "place", label: QUICK_TYPE_LABELS.place, searchText: "place location map outing" },
    ],
  },
  {
    id: "people",
    title: "People & notes",
    items: [
      { type: "call", label: QUICK_TYPE_LABELS.call, searchText: "call phone" },
      { type: "memo", label: QUICK_TYPE_LABELS.memo, searchText: "memo note text sticky" },
    ],
  },
  {
    id: "mood",
    title: "Mood",
    items: [
      {
        type: "dysphoria",
        label: QUICK_TYPE_LABELS.dysphoria,
        searchText: "dysphoria mood feeling star rate check in",
      },
      {
        type: "emoji",
        label: QUICK_TYPE_LABELS.emoji,
        searchText: "emoji face symbol mood",
      },
    ],
  },
  {
    id: "social",
    title: "Social media",
    items: SOCIAL_PLATFORM_IDS.map((id) => ({
      type: "social" as const,
      label: SOCIAL_PLATFORM_META[id].label,
      searchText: `social media app ${id} ${SOCIAL_PLATFORM_META[id].searchText}`,
      socialPlatform: id,
    })),
  },
  {
    id: "structure",
    title: "Structure",
    items: [
      { type: "pickDate", label: QUICK_TYPE_LABELS.pickDate, searchText: "date calendar pick deadline" },
      { type: "resource", label: QUICK_TYPE_LABELS.resource, searchText: "resource link url web" },
    ],
  },
  {
    id: "hair",
    title: "Hair schedule",
    items: HAIR_PHASE_CHIPS.map((h) => ({
      type: "hair" as const,
      label: h.label,
      searchText: `hair ${h.id} ${h.label} ${h.short} schedule wash care`.toLowerCase(),
      hairPhase: h.id,
    })),
  },
];

/**
 * Top row: primary Plan nodes (matches Core order — step, time, med, dysphoria).
 */
export const BUBBLE_PICKER_QUICK: { type: QuickType; label: string }[] = [
  { type: "step", label: "Step" },
  { type: "time", label: "Time" },
  { type: "med", label: "Medication" },
  { type: "dysphoria", label: QUICK_TYPE_LABELS.dysphoria },
];

/**
 * When showing “All”, the same `QuickType` can appear in Core and again in Mood; keep first only.
 */
export function dedupeBubblePickerGroups(
  groups: (typeof BUBBLE_PICKER_GROUPS)[number][],
): (typeof BUBBLE_PICKER_GROUPS)[number][] {
  const seen = new Set<string>();
  return groups
    .map((g) => ({
      ...g,
      items: g.items.filter((it) => {
        const k =
          it.hairPhase != null
            ? `hair:${it.hairPhase}`
            : it.socialPlatform != null
              ? `soc:${it.socialPlatform}`
              : `type:${it.type}`;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      }),
    }))
    .filter((g) => g.items.length > 0);
}
