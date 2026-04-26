import { hrtMedKindLabel, type HrtMedKind } from "../../lib/hrtMedKind";
import {
  COACH_INTENT_CHIPS,
  QUICK_TYPE_LABELS,
  type CoachIntentTag,
  type QuickEntry,
  type QuickLink,
  type QuickNode,
  type QuickType,
} from "../../lib/quickBoardStore";
import {
  resolveBoardTimeSortMinute,
  timeFlexBandDisplayLabel,
} from "./boardTimeResolve";
import type {
  HealthLogEntry,
  Medication,
  Regimen,
  SupplyItem,
} from "../store/pharmacyTypes";
import {
  compareBoardClustersBySchedule,
  filterLinksForCluster,
  orderClusterNodesForNarrative,
} from "./boardChainOrder";
import { linkCanonicalByNodeId, sanitizeNodes } from "./boardLinks";
import { resourceHostnameLabel } from "./resourceUrl";
import { hairPhaseLabel } from "./hairBoard";
import { socialPlatformLabel } from "./socialPlatforms";

export type TodayScheduleCategory =
  | "dose"
  | "anchor"
  | "routine"
  | "care"
  | "note"
  | "health"
  | "supply";

/** Where the row came from — drives chips and helper text in the Today timeline. */
export type ScheduleRowOrigin =
  | "pharmacy"
  | "board"
  | "journal"
  | "health"
  | "supply";

/** Fine-grained type for icons and grouping */
export type ScheduleSlotKind =
  | "med"
  | "time"
  | "step"
  | "meal"
  | "hydration"
  | "exercise"
  | "break"
  | "task"
  | "reminder"
  | "resource"
  | "sleep"
  | "errand"
  | "place"
  | "pickDate"
  | "hair"
  | "call"
  | "transit"
  | "memo"
  | "social"
  | "dysphoria"
  | "emoji"
  | "journal"
  | "health_log"
  | "supply_alert"
  | "other";

export type TodayScheduleSlot = {
  id: string;
  sortMinutes: number | null;
  orderKey?: number;
  timeLabel: string;
  category: TodayScheduleCategory;
  slotKind: ScheduleSlotKind;
  title: string;
  subtitle?: string;
  done?: boolean;
  source: "med" | "board" | "journal" | "health" | "supply";
  /** Provenance for clearer timeline rows */
  rowOrigin: ScheduleRowOrigin;
  /** Board cluster: how many bubbles merged into this row */
  boardClusterSize?: number;
  /** Journal row created from a board node */
  journalFromBoard?: boolean;
  /** True when this is a timed dose before "now" and still not taken */
  overdue?: boolean;
  /** Board cluster row absorbed these pharmacy doses (clock + compact labels) */
  linkedMedIds?: string[];
  /** Hormone / care category when set on the pharmacy dose or board med bubble */
  hrtMedKind?: HrtMedKind;
  /** Cluster includes a `task` bubble — Today icon aligns with Plan “Task” labels. */
  boardRoutineHasStepLabel?: boolean;
  /** Board row: `social` bubble’s app id for brand icon + tint. */
  socialPlatform?: string;
  /**
   * Plan node ids for this row's Today check — one bubble, or the whole link cluster
   * toggled together (see `boardTodayChecked` on each node; `index` flips the group in sync).
   */
  boardCheckMemberNodeIds?: string[];
  /** When the row is a `dysphoria` check-in, optional 1–5 for icon stars on Today. */
  boardDysphoriaStars?: 1 | 2 | 3 | 4 | 5;
  /**
   * `support` = row is mostly generic type labels (Medication / step label with no concrete caption);
   * timeline can render it a bit quieter than primary (doses, named actions, anchors).
   */
  scheduleEmphasis?: "primary" | "support";
};

function timeToMinutes(raw: string): number | null {
  const m = raw.trim().match(/^(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const h = Math.min(23, Math.max(0, parseInt(m[1], 10)));
  const min = Math.min(59, Math.max(0, parseInt(m[2], 10)));
  return h * 60 + min;
}

function coachIntentSubtitleFromMembers(members: QuickNode[]): string | null {
  const tags = [
    ...new Set(
      members.map((m) => m.coachIntent).filter(Boolean),
    ),
  ] as CoachIntentTag[];
  if (!tags.length) return null;
  const labels = tags
    .map((id) => COACH_INTENT_CHIPS.find((c) => c.id === id)?.label ?? String(id))
    .slice(0, 5);
  return `Tags: ${labels.join(" · ")}`;
}

/** Time column: exact clock, or “~Afternoon” for flex-only anchors at that sort key. */
function boardClusterTimeColumn(times: QuickNode[], sortMinutes: number | null): string {
  if (sortMinutes == null || !times.length) return "·";
  const atSort = times.filter((n) => resolveBoardTimeSortMinute(n) === sortMinutes);
  const withClock = atSort.find((n) => {
    const m = n.timeOfDay?.trim() ? timeToMinutes(n.timeOfDay) : null;
    return m === sortMinutes;
  });
  if (withClock) return formatMinutesLabel(sortMinutes);
  const flexOnly = atSort.find((n) => n.timeFlexBand);
  if (flexOnly?.timeFlexBand) {
    return `~${timeFlexBandDisplayLabel(flexOnly.timeFlexBand)}`;
  }
  return formatMinutesLabel(sortMinutes);
}

export function formatMinutesLabel(total: number): string {
  const h = Math.floor(total / 60) % 24;
  const min = total % 60;
  const d = new Date();
  d.setHours(h, min, 0, 0);
  return d.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}

function categoryOrder(c: TodayScheduleCategory): number {
  switch (c) {
    case "dose":
      return 0;
    case "anchor":
      return 1;
    case "routine":
      return 2;
    case "care":
      return 3;
    case "health":
      return 4;
    case "supply":
      return 5;
    case "note":
      return 6;
    default:
      return 7;
  }
}

function dosesRemaining(s: SupplyItem): number {
  const per = Math.max(1, s.unitsPerDose);
  return Math.floor(Math.max(0, s.unitsOnHand) / per);
}

function buildSupplementSlots(input: {
  dayIso: string;
  meds: Medication[];
  regimens?: Regimen[];
  healthLogs?: HealthLogEntry[];
  supplies?: SupplyItem[];
}): TodayScheduleSlot[] {
  const extra: TodayScheduleSlot[] = [];
  const logs = input.healthLogs ?? [];
  const dayLogs = logs.filter((l) => l.date === input.dayIso);

  for (const log of dayLogs) {
    if (log.kind === "mood") continue;
    const title =
      log.kind === "energy"
          ? "Energy"
          : log.kind === "side_effect"
            ? "Side effect"
            : log.kind === "measurement"
              ? log.measurementKey ?? "Measurement"
              : "Note";
    const sub =
      log.value != null
        ? `${log.value}/5`
        : log.text?.trim() || log.measurementValue || undefined;
    extra.push({
      id: `hlog-${log.id}`,
      sortMinutes: 24 * 60 + 200,
      timeLabel: "·",
      category: "health",
      slotKind: "health_log",
      title,
      subtitle: sub,
      source: "health",
      rowOrigin: "health",
    });
  }

  for (const reg of input.regimens ?? []) {
    if (!reg.promptLogAfterDose) continue;
    const took = input.meds.some(
      (m) => m.regimenId === reg.id && m.taken === true,
    );
    if (!took) continue;
    const logged = dayLogs.some(
      (l) =>
        l.regimenId === reg.id &&
        (l.kind === "mood" || l.kind === "energy" || l.kind === "note"),
    );
    if (logged) continue;
    extra.push({
      id: `log-prompt-${reg.id}-${input.dayIso}`,
      sortMinutes: 24 * 60 + 180,
      timeLabel: "·",
      category: "health",
      slotKind: "health_log",
      title: "Check in after dose",
      subtitle: reg.name.trim(),
      source: "health",
      rowOrigin: "health",
    });
  }

  for (const s of input.supplies ?? []) {
    const left = dosesRemaining(s);
    if (left > s.reorderLeadDays) continue;
    extra.push({
      id: `supply-${s.id}`,
      sortMinutes: 24 * 60 + 220,
      timeLabel: "·",
      category: "supply",
      slotKind: "supply_alert",
      title: `Refill: ${s.name.trim()}`,
      subtitle: `${left} dose${left === 1 ? "" : "s"} left (approx.)`,
      source: "supply",
      rowOrigin: "supply",
    });
  }

  return extra;
}

/**
 * Collapses duplicate `QuickEntry` rows for the same `boardNodeId` + `kind` (same day list).
 * Prepended newest-first order is preserved by keeping the first of each `boardNodeId`
 * (one list echo per Plan bubble, including after `kind` changes).
 */
function dedupeDayBoardTiedEntries(entries: QuickEntry[]): QuickEntry[] {
  const seen = new Set<string>();
  const out: QuickEntry[] = [];
  for (const e of entries) {
    if (e.boardNodeId) {
      const k = String(e.boardNodeId);
      if (seen.has(k)) {
        continue;
      }
      seen.add(k);
    }
    out.push(e);
  }
  return out;
}

function shouldSkipJournalEntry(e: QuickEntry, nodes: QuickNode[]): boolean {
  /** Doses are owned by pharmacy `meds` — board med nodes are visual only */
  if (e.kind === "med") {
    return true;
  }
  /**
   * Saving a board bubble also creates a day-list `QuickEntry` with `boardNodeId`.
   * `mergeLinkedBoardCluster` already materializes that bubble on Today; keeping the
   * journal row duplicates untimed items (e.g. Movement) because
   * `dropJournalWhenBoardRowAlreadyShowsSameLine` only dedupes when `sortMinutes` is set.
   * Use `String(…)` on ids so persisted keys never miss strict `===` against `QuickNode.id`.
   */
  if (e.boardNodeId) {
    const bid = String(e.boardNodeId);
    const linked = nodes.find((n) => String(n.id) === bid);
    if (linked?.iconType != null && linked.iconType === e.kind) {
      return true;
    }
  }
  /** List row was tied to a board bubble that no longer exists */
  if (
    e.boardNodeId &&
    !nodes.some((n) => String(n.id) === String(e.boardNodeId))
  ) {
    return true;
  }
  if (e.kind === "step" && nodes.some((n) => n.iconType === "step")) {
    return true;
  }
  if (
    e.kind === "time" &&
    nodes.some(
      (n) => n.iconType === "time" && (Boolean(n.timeOfDay?.trim()) || Boolean(n.timeFlexBand)),
    )
  ) {
    return true;
  }
  if (e.kind === "hair" && nodes.some((n) => n.iconType === "hair")) {
    return true;
  }
  if (e.kind === "call" && nodes.some((n) => n.iconType === "call")) {
    return true;
  }
  if (e.kind === "transit" && nodes.some((n) => n.iconType === "transit")) {
    return true;
  }
  if (e.kind === "memo" && nodes.some((n) => n.iconType === "memo")) {
    return true;
  }
  if (e.kind === "social" && nodes.some((n) => n.iconType === "social")) {
    return true;
  }
  return false;
}

function mapQuickTypeToSlotKind(t: QuickType): ScheduleSlotKind {
  if (t === "med") return "med";
  if (t === "time") return "time";
  if (t === "step") return "step";
  if (t === "meal") return "meal";
  if (t === "hydration") return "hydration";
  if (t === "exercise") return "exercise";
  if (t === "break") return "break";
  if (t === "task") return "task";
  if (t === "reminder") return "reminder";
  if (t === "resource") return "resource";
  if (t === "sleep") return "sleep";
  if (t === "errand") return "errand";
  if (t === "place") return "place";
  if (t === "pickDate") return "pickDate";
  if (t === "hair") return "hair";
  if (t === "call") return "call";
  if (t === "transit") return "transit";
  if (t === "memo") return "memo";
  if (t === "social") return "social";
  if (t === "dysphoria") return "dysphoria";
  if (t === "emoji") return "emoji";
  return "other";
}

function decorateMedSlot(
  slot: Omit<TodayScheduleSlot, "overdue">,
  nowMinutes: number | null,
  isViewingToday: boolean,
): TodayScheduleSlot {
  const overdue =
    isViewingToday &&
    nowMinutes != null &&
    slot.source === "med" &&
    slot.sortMinutes != null &&
    slot.sortMinutes < nowMinutes &&
    !slot.done;
  return { ...slot, ...(overdue ? { overdue: true } : {}) };
}

function normalizeMedMatchKey(s: string): string {
  return s.trim().toLowerCase().replace(/[\s\-_]+/g, " ").replace(/\s+/g, " ");
}

export function medMatchesBoardCaption(med: Medication, caption: string): boolean {
  const a = normalizeMedMatchKey(med.name);
  const b = normalizeMedMatchKey(caption);
  if (!a || !b) return false;
  return a === b || a.startsWith(b) || b.startsWith(a);
}

/** Merged board-cluster rows: allow long captions (Plan → Today) without mid-word cuts. */
const BOARD_CLUSTER_SNIPPET_MAX = 2000;

/** Board context lines: keep readable — truncate on word boundaries so labels are not mangled. */
function readableBoardSnippet(raw: string, maxChars = 36): string {
  const t = raw.trim().replace(/\s+/g, " ");
  if (!t) return "";
  if (t.length <= maxChars) return t;
  let cut = t.slice(0, Math.max(1, maxChars - 1));
  const lastSpace = cut.lastIndexOf(" ");
  if (lastSpace > maxChars * 0.45) cut = cut.slice(0, lastSpace);
  return `${cut.trimEnd()}…`;
}

function normalizeBoardCaptionKey(s: string): string {
  return s
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[.…]+$/g, "");
}

/**
 * Placeholder / empty UI copy from the board — never surface as “real” schedule data.
 */
function isLowValueBoardText(s: string): boolean {
  const k = normalizeBoardCaptionKey(s);
  /** Many emoji are a single UTF-16 code unit or one BMP glyph — still valid content, not a placeholder. */
  const hasPictograph = /\p{Extended_Pictographic}/u.test(s);
  if (!k) return true;
  if (k.length < 2 && !hasPictograph) return true;
  const junk = new Set([
    "optional label",
    "optional detail",
    "short title",
    "what do you need to do?",
    "what do you need to do",
    "what should we remind you about?",
    "what should we remind you about",
    "dosage (optional)",
    "task details (optional)",
    "meal or snack notes (optional)",
    "activity, duration, place (optional)",
    "glasses, bottles, or goal (optional)",
    "remind me about… (time optional)",
    "breakfast, lunch, snack…",
    "walk, stretch, workout…",
    "water goal or check-in",
    "rest or pause",
    "screens off, stretch, tea…",
    "pharmacy, post office…",
    "deep work, study block…",
    "address or place name",
    "address, salon, or landmark…",
    "address, salon, or landmark",
  ]);
  if (junk.has(k)) return true;
  if (k.startsWith("optional")) return true;
  if (k === "—" || k === "-" || k === "–") return true;
  return false;
}

/** True when a time-bubble caption is only repeating the same clock as the row. */
function timeCaptionEchoesRowClock(
  caption: string,
  sortMinutes: number | null,
): boolean {
  if (sortMinutes == null) return false;
  const m = timeToMinutes(caption);
  if (m == null) return false;
  return m === sortMinutes;
}

/** Readable multi-dose title: full names, middle dot — no cryptic initials on Today. */
function formatLinkedMedDisplayNames(meds: Medication[]): string {
  const names = meds.map((m) => m.name.trim()).filter(Boolean);
  if (!names.length) return "";
  return names.join(" · ");
}

/** Human step label — never use "S1" style; matches "1) …" numbering. */
function formatHumanStepLabel(
  stepNumber: number | null | undefined,
  caption?: string,
): string {
  const rawCap = caption?.trim();
  const cap = rawCap && !isLowValueBoardText(rawCap) ? rawCap : undefined;
  const n =
    stepNumber != null && Number.isFinite(stepNumber)
      ? Math.max(1, Math.round(stepNumber))
      : null;
  if (n != null && cap) return `${n}) ${cap}`;
  if (n != null) return `${n}) ${QUICK_TYPE_LABELS.step}`;
  if (cap) return cap;
  return QUICK_TYPE_LABELS.step;
}

/** When the step line already names every linked med (“1) Omega 3”), skip duplicating “Omega 3”. */
function medHeadlineRedundantWithStepLine(
  medHeadline: string,
  loneStepLine: string,
): boolean {
  const lone = loneStepLine.trim().toLowerCase();
  if (!lone || !medHeadline.trim()) return false;
  const parts = medHeadline
    .split(/\s*(?:\+|·)\s*/)
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean);
  return parts.length > 0 && parts.every((p) => lone.includes(p));
}

/**
 * Today row title for linked **step + pharmacy med** clusters must stay one line
 * (`1) Step · Drug`) regardless of link draw direction or fallback assembly order.
 * When the title already carries unrelated chips (only those cores), leave it alone.
 */
function normalizeStepMedClusterTitle(
  slotTitle: string,
  steps: QuickNode[],
  loneSingleStep: string,
  orderedStepsJoined: string,
  medHeadline: string,
): string {
  const medH = medHeadline.trim();
  if (!medH || steps.length === 0) return slotTitle;

  const stepPart =
    steps.length === 1
      ? loneSingleStep.trim()
      : orderedStepsJoined.trim() || loneSingleStep.trim();
  if (!stepPart) return slotTitle;

  if (
    steps.length === 1 &&
    medHeadlineRedundantWithStepLine(medH, loneSingleStep)
  ) {
    return loneSingleStep.trim() || slotTitle;
  }

  const merged = `${stepPart} · ${medH}`;
  const cur = slotTitle.trim();
  if (!cur || cur === "\u2013") return merged;

  const medCore = scheduleSemanticCoreKey(medH);
  const stepCore = scheduleSemanticCoreKey(stepPart);
  const cores = collectSemanticCores(cur);
  const hasMed = Boolean(medCore && cores.has(medCore));
  const hasStep = Boolean(stepCore && cores.has(stepCore));
  const relevant = new Set([stepCore, medCore].filter(Boolean));
  const extras = [...cores].filter((c) => c && !relevant.has(c));

  if (!hasStep || !hasMed) {
    if (extras.length) return cur;
    return merged;
  }

  if (extras.length) return cur;
  if (!cur.startsWith(stepPart)) return merged;
  return cur;
}

/** Plan→Today merged titles — high cap so chains are not cut off with an ellipsis. */
const BOARD_CLUSTER_TITLE_MAX = 2000;

/**
 * Folds time-bubble captions (not the row clock) + deferred care chips into the main
 * title so “2) Step / Hydration” does not spill into a second subtitle line by default.
 */
function mergeRoutineSecondaryIntoTitle(
  slotTitle: string,
  careForRow: string[],
  timeCaptionParts: string[],
  sortMinutes: number | null,
): string {
  const seen = new Set<string>();
  const remember = (s: string) => {
    const k = scheduleSemanticCoreKey(s) || normDedupeTitle(s);
    if (!k) return false;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  };

  const parts: string[] = [];
  const base = slotTitle.trim();
  if (base && base !== "\u2013") {
    parts.push(base);
    for (const piece of base.split(/\s*·\s*/)) {
      const p = piece.trim();
      if (p) remember(p);
    }
  }

  for (const raw of timeCaptionParts) {
    const c = raw.trim();
    if (!c || timeCaptionEchoesRowClock(c, sortMinutes)) continue;
    if (!remember(c)) continue;
    parts.push(c);
  }
  for (const raw of careForRow) {
    const c = raw.trim();
    if (!c) continue;
    if (!remember(c)) continue;
    parts.push(c);
  }

  const out = parts.join(" · ").trim();
  if (!out) return "\u2013";
  if (out.length <= BOARD_CLUSTER_TITLE_MAX) return out;
  return `${out.slice(0, BOARD_CLUSTER_TITLE_MAX - 1).trimEnd()}…`;
}

function normDedupeTitle(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, " ");
}

/** Strip “1) …” / “12) …” step prefix so numbered steps dedupe cleanly with titles. */
function stripStepIndexPrefix(s: string): string {
  return s.replace(/^\d+\)\s*/, "").trim();
}

/** Stable key for deduping node captions vs steps vs generic type labels. */
function scheduleSemanticCoreKey(s: string): string {
  return normDedupeTitle(stripStepIndexPrefix(s.trim()));
}

/**
 * Cores for every phrase segment in scheduling copy (· and + joined).
 * Used to drop a generic step-label title when the same caption already appears elsewhere.
 */
function collectSemanticCores(
  ...blobs: (string | null | undefined)[]
): Set<string> {
  const out = new Set<string>();
  for (const blob of blobs) {
    if (!blob?.trim()) continue;
    for (const piece of blob.split(/\s*(?:·|\+)\s*/)) {
      const k = scheduleSemanticCoreKey(piece);
      if (k) out.add(k);
    }
  }
  return out;
}

function dedupeTitleTokensSemantic(tokens: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of tokens) {
    const t = raw.trim();
    if (!t) continue;
    const k = scheduleSemanticCoreKey(t) || normDedupeTitle(t);
    if (!k) continue;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(t);
  }
  return out;
}

function filterCareLabelsAgainstStepLines(
  careLabels: string[],
  stepLines: string[],
): string[] {
  if (!stepLines.length) return careLabels;
  const stepCores = collectSemanticCores(...stepLines);
  return careLabels.filter((c) => {
    const ck = scheduleSemanticCoreKey(c);
    if (ck && stepCores.has(ck)) return false;
    for (const sl of stepLines) {
      if (scheduleDetailAbsorbedByRowTitle(sl, c)) return false;
    }
    return true;
  });
}

function filterDotJoinedPhrasesAgainstPool(
  joined: string,
  corePool: Set<string>,
  slotTitle: string,
  loneSingleStep: string,
  orderedStepsJoined: string,
): string {
  if (!joined.trim()) return joined;
  const parts = joined.split(/\s*·\s*/).map((p) => p.trim()).filter(Boolean);
  const kept = parts.filter((p) => {
    const k = scheduleSemanticCoreKey(p);
    if (k && corePool.has(k)) return false;
    if (scheduleDetailAbsorbedByRowTitle(slotTitle, p)) return false;
    if (loneSingleStep && scheduleDetailAbsorbedByRowTitle(loneSingleStep, p)) {
      return false;
    }
    if (
      orderedStepsJoined &&
      scheduleDetailAbsorbedByRowTitle(orderedStepsJoined, p)
    ) {
      return false;
    }
    return true;
  });
  return kept.join(" · ");
}

/** True when a subtitle line repeats text already shown in the row title (step/task + med combos). */
function scheduleDetailAbsorbedByRowTitle(rowTitle: string, detail: string): boolean {
  const rawD = detail.trim();
  const rawT = rowTitle.trim();
  const aFull = normDedupeTitle(rawD);
  const bFull = normDedupeTitle(rawT);
  const aCore = scheduleSemanticCoreKey(rawD);
  const b = bFull;
  if (!aCore || !b) return false;
  /** Title segments like “Medication · Task” — drop repeating subtitle if already a segment. */
  for (const part of rawT.split(/\s*·\s*/)) {
    const p = scheduleSemanticCoreKey(part.trim());
    if (p && p === aCore) return true;
  }
  if (b.includes(aFull) || aFull.includes(b)) return true;
  const ca = aCore;
  const cb = scheduleSemanticCoreKey(rawT);
  if (ca.length >= 3 && b.includes(ca)) return true;
  if (cb.length >= 3 && aFull.includes(cb)) return true;
  if (ca.length > 0 && cb.length > 0 && ca === cb) return true;
  const words = aFull.split(/\s+/).filter((w) => w.length > 3);
  return words.length > 0 && words.every((w) => b.includes(w));
}

/**
 * Tie-break sort key: explicit step sequence on board rows; large value when not applicable.
 */
function scheduleOrderTieKey(slot: TodayScheduleSlot): number {
  if (slot.orderKey != null && Number.isFinite(slot.orderKey)) {
    return slot.orderKey;
  }
  return 500_000;
}

/** Default board bubble labels with no user caption — low information on their own. */
const GENERIC_QUICK_PLACEHOLDERS = new Set(
  Object.values(QUICK_TYPE_LABELS).map((x) => normDedupeTitle(x)),
);

function isGenericPlaceholderLabel(s: string): boolean {
  const k = normDedupeTitle(s);
  return k.length > 0 && GENERIC_QUICK_PLACEHOLDERS.has(k);
}

/** Prefer real Plan names; drop trailing generic “Medication” when pharmacy already lists doses. */
function mergePharmacyAndBoardMedHeadline(
  pharmacyHeadline: string,
  boardOnlyHeadline: string,
): string {
  const ph = pharmacyHeadline.trim();
  const bo = boardOnlyHeadline.trim();
  if (!bo) return ph;
  if (!ph) return bo;
  if (
    isGenericPlaceholderLabel(bo) &&
    normDedupeTitle(bo) === normDedupeTitle(QUICK_TYPE_LABELS.med)
  ) {
    return ph;
  }
  return `${ph} · ${bo}`;
}

function dedupeCareLabelsOrdered(labels: string[]): string[] {
  const out: string[] = [];
  const seen = new Map<string, string>();
  for (const raw of labels) {
    const t = raw.trim();
    if (!t) continue;
    const k = scheduleSemanticCoreKey(t);
    if (!k) continue;
    const prev = seen.get(k);
    if (prev) {
      if (t.length > prev.length) {
        const idx = out.findIndex((x) => scheduleSemanticCoreKey(x) === k);
        if (idx >= 0) out[idx] = t;
        seen.set(k, t);
      }
      continue;
    }
    seen.set(k, t);
    out.push(t);
  }
  return out;
}

/**
 * Drops subtitle lines / phrase segments already expressed in the title or earlier lines.
 * `absorbPool` grows as we accept chunks so later lines don’t repeat earlier subtitle text.
 */
function dedupeSubtitleChunks(
  rowTitle: string,
  chunks: (string | null | undefined)[],
  absorbPool: Set<string>,
): string[] {
  const pool = new Set(absorbPool);
  const out: string[] = [];
  for (const raw of chunks) {
    if (raw == null) continue;
    const c = raw.trim();
    if (!c) continue;
    const parts = c.split(/\s*·\s*/).map((p) => p.trim()).filter(Boolean);
    const keptParts = parts.filter((p) => {
      const pk = scheduleSemanticCoreKey(p);
      if (pk && pool.has(pk)) return false;
      if (scheduleDetailAbsorbedByRowTitle(rowTitle, p)) return false;
      return true;
    });
    if (!keptParts.length) continue;
    const merged = keptParts.join(" · ");
    const mk = scheduleSemanticCoreKey(merged);
    if (mk && out.some((prev) => scheduleSemanticCoreKey(prev) === mk)) continue;
    if (out.some((prev) => scheduleDetailAbsorbedByRowTitle(prev, merged))) continue;
    out.push(merged);
    for (const kp of keptParts) {
      const k = scheduleSemanticCoreKey(kp);
      if (k) pool.add(k);
    }
  }
  return out;
}

/** Last segment of board chain titles — aligns with Plan medication names. */
function lastArrowSegment(title: string): string {
  const parts = title.split(/\s*→\s*/).map((x) => x.trim()).filter(Boolean);
  return parts.length > 0 ? parts[parts.length - 1]! : title;
}

/**
 * True when a board row at the same clock is already describing this pharmacy dose
 * (e.g. chain "… → birth control pill" while Plan still has a separate med row).
 */
function boardTitleCoversMedTitle(boardTitle: string, medTitle: string): boolean {
  const nm = normDedupeTitle(medTitle);
  const nb = normDedupeTitle(boardTitle);
  const seg = normDedupeTitle(lastArrowSegment(boardTitle));
  if (nm.length >= 3 && (nb.includes(nm) || seg.includes(nm))) return true;
  if (nm.length >= 3 && (nm.includes(seg) || nm.includes(nb))) return true;
  const wm = new Set(nm.split(/\s+/).filter((w) => w.length > 2));
  for (const w of seg.split(/\s+/)) {
    if (w.length > 2 && wm.has(w)) return true;
  }
  for (const w of nb.split(/\s+/)) {
    if (w.length > 2 && wm.has(w)) return true;
  }
  return false;
}

/**
 * Removes standalone `med` slots when a `board` row at the same sort minute already
 * carries the same dose (absorption missed when link id / caption match failed).
 */
function dropPharmacyMedWhenBoardRowEchoesSameDose(
  slots: TodayScheduleSlot[],
): TodayScheduleSlot[] {
  const boardsByMinute = new Map<number, TodayScheduleSlot[]>();
  for (const s of slots) {
    if (s.source !== "board" || s.sortMinutes == null) continue;
    const list = boardsByMinute.get(s.sortMinutes) ?? [];
    list.push(s);
    boardsByMinute.set(s.sortMinutes, list);
  }
  return slots.filter((s) => {
    if (s.source !== "med" || s.sortMinutes == null) return true;
    const boards = boardsByMinute.get(s.sortMinutes);
    if (!boards?.length) return true;
    for (const b of boards) {
      if (boardTitleCoversMedTitle(b.title, s.title)) return false;
    }
    return true;
  });
}

/** List/journal line at the same clock as a board row (task + med) often repeats the same words. */
function dropJournalWhenBoardRowAlreadyShowsSameLine(
  slots: TodayScheduleSlot[],
): TodayScheduleSlot[] {
  const boards = slots.filter((s) => s.source === "board" && s.sortMinutes != null);
  const taskCore = scheduleSemanticCoreKey(QUICK_TYPE_LABELS.task);
  return slots.filter((s) => {
    if (s.source !== "journal" || s.sortMinutes == null) return true;
    for (const b of boards) {
      if (b.sortMinutes !== s.sortMinutes) continue;
      if (boardTitleCoversMedTitle(b.title, s.title)) return false;
      const jCore = scheduleSemanticCoreKey(s.title);
      if (
        jCore === taskCore &&
        collectSemanticCores(b.title, b.subtitle ?? "").has(taskCore)
      ) {
        return false;
      }
    }
    return true;
  });
}

/**
 * One timeline row for a link cluster (or a single node) on the Plan board.
 * Time + linked board med markers attach matching pharmacy doses (`linkedMedIds`).
 */
function mergeLinkedBoardCluster(
  members: QuickNode[],
  clusterCanonId: string,
  meds: Medication[],
  nowM: number | null,
  isToday: boolean,
  claimedMedIds: Set<string>,
  allLinks: QuickLink[],
): TodayScheduleSlot | null {
  const clusterLinks = filterLinksForCluster(
    new Set(members.map((m) => m.id)),
    allLinks,
  );
  const { ordered: orderedMembers } = orderClusterNodesForNarrative(
    members,
    clusterLinks,
  );

  const allMedMembers = members.filter((n) => n.iconType === "med");
  const medBoardNodes = allMedMembers.filter(
    (n) => n.caption?.trim() || n.linkedPharmacyMedId?.trim(),
  );
  const matchedFromBoard: Medication[] = [];
  /**
   * Match board med bubbles to Plan pharmacy rows **per cluster** — the same
   * `Medication` can appear in multiple unlinked board clusters, so we must not
   * use a global "claimed" set here (it hid duplicate med nodes on Today).
   * Dedupe within one cluster with `matchedFromBoard`.
   */
  for (const bn of medBoardNodes) {
    const linkId = bn.linkedPharmacyMedId?.trim();
    let hit: Medication | undefined;
    if (linkId) {
      hit = meds.find((m) => m.id === linkId);
    }
    if (!hit && bn.caption?.trim()) {
      const cap = bn.caption!.trim();
      hit = meds.find((m) => medMatchesBoardCaption(m, cap));
    }
    if (hit && !matchedFromBoard.some((x) => x.id === hit.id)) {
      matchedFromBoard.push(hit);
    }
  }

  const sched = orderedMembers.filter((n) => n.iconType && n.iconType !== "med");
  if (!sched.length && !matchedFromBoard.length && !allMedMembers.length) {
    return null;
  }

  const isAnchorWithClockOrFlex = (n: QuickNode) =>
    n.iconType === "time" &&
    (Boolean(n.timeOfDay?.trim()) || Boolean(n.timeFlexBand));

  const times = sched.filter(isAnchorWithClockOrFlex);
  const steps = sched.filter((n) => n.iconType === "step");
  const cares = sched.filter(
    (n) =>
      n.iconType &&
      n.iconType !== "time" &&
      n.iconType !== "step" &&
      !isAnchorWithClockOrFlex(n),
  );
  const hasTaskCare = cares.some((n) => n.iconType === "task");

  let sortMinutes: number | null = null;
  let timeLabel = "·";
  if (times.length) {
    const minuteList = times
      .map((t) => resolveBoardTimeSortMinute(t))
      .filter((m): m is number => m != null);
    if (minuteList.length) {
      sortMinutes = Math.min(...minuteList);
      timeLabel = boardClusterTimeColumn(times, sortMinutes);
    }
  }

  const onlyTimeNodes =
    sched.length > 0 &&
    times.length === sched.length &&
    cares.length === 0 &&
    steps.length === 0;

  const linkedMedIds: string[] = [...matchedFromBoard.map((m) => m.id)];
  /**
   * Time-only cluster: attach **at most one** pharmacy dose at that clock (unambiguous).
   * If several doses share the same time, leave them as separate med rows on Today.
   * If the user placed a med bubble, we never auto-attach by clock here.
   */
  if (onlyTimeNodes && sortMinutes != null && medBoardNodes.length === 0) {
    const atMinute = meds.filter((m) => {
      const mm = m.time?.trim() ? timeToMinutes(m.time) : null;
      return (
        mm === sortMinutes &&
        !linkedMedIds.includes(m.id) &&
        !claimedMedIds.has(m.id)
      );
    });
    if (atMinute.length === 1) {
      linkedMedIds.push(atMinute[0].id);
    }
  }

  const linkedMedsOrdered = linkedMedIds
    .map((id) => meds.find((m) => m.id === id))
    .filter((m): m is Medication => Boolean(m));

  const boardOnlyMedCaptions: string[] = [];
  for (const bn of allMedMembers) {
    const linkedOk =
      Boolean(bn.linkedPharmacyMedId?.trim()) &&
      matchedFromBoard.some((m) => m.id === bn.linkedPharmacyMedId!.trim());
    if (linkedOk) continue;
    const cap = bn.caption?.trim();
    if (cap && !isLowValueBoardText(cap)) {
      const hadMatch = matchedFromBoard.some((m) =>
        medMatchesBoardCaption(m, cap),
      );
      if (!hadMatch) {
        const snippet = readableBoardSnippet(cap, BOARD_CLUSTER_SNIPPET_MAX);
        if (
          snippet &&
          !isLowValueBoardText(snippet) &&
          !boardOnlyMedCaptions.some(
            (x) => x.toLowerCase() === snippet.toLowerCase(),
          )
        ) {
          boardOnlyMedCaptions.push(snippet);
        }
      }
    } else if (!matchedFromBoard.length) {
      const label = readableBoardSnippet(
        QUICK_TYPE_LABELS.med,
        BOARD_CLUSTER_SNIPPET_MAX,
      );
      if (!boardOnlyMedCaptions.some((x) => x === label)) {
        boardOnlyMedCaptions.push(label);
      }
    }
  }

  const pharmacyHeadline = formatLinkedMedDisplayNames(linkedMedsOrdered);
  const boardOnlyHeadline = boardOnlyMedCaptions.join(" · ");
  const medHeadline = mergePharmacyAndBoardMedHeadline(
    pharmacyHeadline,
    boardOnlyHeadline,
  );

  const timeCaptionParts: string[] = [];
  for (const t of times) {
    const c = t.caption?.trim();
    if (
      c &&
      !isLowValueBoardText(c) &&
      !timeCaptionEchoesRowClock(c, sortMinutes)
    ) {
      timeCaptionParts.push(readableBoardSnippet(c, BOARD_CLUSTER_SNIPPET_MAX));
    }
  }

  const careLabels: string[] = [];
  for (const n of cares) {
    const typ = n.iconType!;
    const cap = n.caption?.trim();
    if (typ === "resource") {
      const bit = cap ? resourceHostnameLabel(cap) : QUICK_TYPE_LABELS.resource;
      const raw = readableBoardSnippet(bit, BOARD_CLUSTER_SNIPPET_MAX);
      if (!isLowValueBoardText(raw)) {
        careLabels.push(raw);
      }
      continue;
    }
    if (typ === "hair") {
      const raw = readableBoardSnippet(
        hairPhaseLabel(n.hairPhase),
        BOARD_CLUSTER_SNIPPET_MAX,
      );
      if (!isLowValueBoardText(raw)) {
        careLabels.push(raw);
      }
      continue;
    }
    if (typ === "social") {
      const base = socialPlatformLabel(n.socialPlatform);
      /** Bubble caption defaults to the platform name from the picker — avoid "Instagram · Instagram". */
      const capAdds =
        cap &&
        !isLowValueBoardText(cap) &&
        scheduleSemanticCoreKey(cap) !== scheduleSemanticCoreKey(base);
      const raw = readableBoardSnippet(
        capAdds ? `${base} · ${cap}` : base,
        BOARD_CLUSTER_SNIPPET_MAX,
      );
      if (!isLowValueBoardText(raw)) {
        careLabels.push(raw);
      }
      continue;
    }
    if (typ === "dysphoria") {
      const r = n.dysphoriaRating;
      const line =
        r != null && r >= 1 && r <= 5
          ? `Dysphoria · ${"★".repeat(r)}${"☆".repeat(5 - r)}`
          : cap?.trim() || QUICK_TYPE_LABELS.dysphoria;
      const raw = readableBoardSnippet(
        r != null && cap?.trim() && !isLowValueBoardText(cap)
          ? `${line} · ${cap.trim()}`
          : line,
        BOARD_CLUSTER_SNIPPET_MAX,
      );
      if (!isLowValueBoardText(raw)) {
        careLabels.push(raw);
      }
      continue;
    }
    if (typ === "emoji") {
      const face = n.nodeEmoji?.trim();
      const raw = readableBoardSnippet(
        face
          ? cap && cap !== face
            ? `${face} · ${cap}`
            : face
          : cap?.trim() || QUICK_TYPE_LABELS.emoji,
        BOARD_CLUSTER_SNIPPET_MAX,
      );
      if (!isLowValueBoardText(raw)) {
        careLabels.push(raw);
      }
      continue;
    }
    const raw = cap
      ? readableBoardSnippet(cap, BOARD_CLUSTER_SNIPPET_MAX)
      : readableBoardSnippet(
          QUICK_TYPE_LABELS[typ] ?? String(typ),
          BOARD_CLUSTER_SNIPPET_MAX,
        );
    if (!isLowValueBoardText(raw)) {
      careLabels.push(raw);
    }
  }

  const careLabelsDeduped = dedupeCareLabelsOrdered(careLabels);

  const stepLines = steps.map((s) =>
    formatHumanStepLabel(s.stepNumber, s.caption),
  );
  const orderedStepsJoined = stepLines.join(" + ");

  const careForRow = filterCareLabelsAgainstStepLines(
    careLabelsDeduped,
    stepLines,
  );

  const minStepForSort = (() => {
    const nums = steps
      .map((s) => s.stepNumber)
      .filter((x): x is number => x != null && Number.isFinite(x));
    if (!nums.length) return undefined;
    return Math.min(...nums);
  })();

  const seenTitle = new Set<string>();
  const titleTokens: string[] = [];
  const addTitle = (s: string) => {
    const t = s.trim();
    if (!t) return;
    const k = scheduleSemanticCoreKey(t) || normDedupeTitle(t);
    if (!k || seenTitle.has(k)) return;
    seenTitle.add(k);
    titleTokens.push(t);
  };

  const loneSingleStep =
    steps.length === 1
      ? formatHumanStepLabel(steps[0].stepNumber, steps[0].caption)
      : "";

  /** Step numbering first so Today reads like “1) Omega 3” with 12:00 in the time column */
  if (steps.length === 1) {
    addTitle(loneSingleStep);
  } else if (steps.length > 1) {
    const nums = steps
      .map((s) => s.stepNumber)
      .filter((x): x is number => x != null && Number.isFinite(x));
    if (nums.length >= 2) {
      const spanLo = Math.min(...nums);
      const spanHi = Math.max(...nums);
      if (spanLo !== spanHi) {
        addTitle(`Steps ${spanLo}–${spanHi}`);
      } else {
        addTitle(`${steps.length} steps`);
      }
    } else {
      addTitle(`${steps.length} steps`);
    }
  }

  if (
    medHeadline &&
    !(steps.length === 1 && medHeadlineRedundantWithStepLine(medHeadline, loneSingleStep))
  ) {
    addTitle(medHeadline);
  }

  /** Meal / task / etc. under the main line when meds or steps already carry the headline */
  const deferCaresToSubtitle =
    Boolean(medHeadline.trim()) || steps.length > 0;
  if (!deferCaresToSubtitle) {
    for (const c of careForRow) addTitle(c);
  }

  let slotTitle =
    titleTokens.length > 0
      ? dedupeTitleTokensSemantic(titleTokens).join(" · ")
      : "\u2013";
  let slotTimeLabel = timeLabel;

  /**
   * Keep the time column for clock and the title for what to do — avoids “2:00 PM + 2:00 PM + …”.
   */
  if (slotTitle === "\u2013" || !slotTitle.trim()) {
    const fb: string[] = [];
    /** Same order as primary path: step beat(s) first, then med — keeps one readable line. */
    if (steps.length === 1 && loneSingleStep) fb.push(loneSingleStep);
    if (medHeadline.trim()) fb.push(medHeadline);
    if (steps.length > 1 && orderedStepsJoined) fb.push(orderedStepsJoined);
    for (const c of careForRow) {
      const t = c.trim();
      if (
        t &&
        !fb.some((x) => scheduleSemanticCoreKey(x) === scheduleSemanticCoreKey(t))
      ) {
        fb.push(t);
      }
    }
    for (const c of timeCaptionParts) {
      const t = c.trim();
      if (
        t &&
        !fb.some((x) => scheduleSemanticCoreKey(x) === scheduleSemanticCoreKey(t))
      ) {
        fb.push(t);
      }
    }
    slotTitle =
      dedupeTitleTokensSemantic(fb).join(" · ") ||
      (sortMinutes != null ? QUICK_TYPE_LABELS.time : "\u2013");
  }

  slotTitle = normalizeStepMedClusterTitle(
    slotTitle,
    steps,
    loneSingleStep,
    orderedStepsJoined,
    medHeadline,
  );

  slotTitle = mergeRoutineSecondaryIntoTitle(
    slotTitle,
    careForRow,
    timeCaptionParts,
    sortMinutes,
  );

  if (sortMinutes != null) {
    slotTimeLabel = timeLabel;
  }

  const titleCoresMerged = collectSemanticCores(slotTitle);

  const doseLine = linkedMedsOrdered
    .map((m) => {
      const bits = [m.dosage?.trim(), hrtMedKindLabel(m.hrtMedKind)].filter(Boolean) as string[];
      return bits.length ? bits.join(" · ") : "";
    })
    .filter(Boolean)
    .join(" · ");

  const boardContextNotes: string[] = [];
  for (const c of timeCaptionParts) {
    const t = c.trim();
    if (!t || timeCaptionEchoesRowClock(t, sortMinutes)) continue;
    const ck = scheduleSemanticCoreKey(t) || normDedupeTitle(t);
    if (ck && titleCoresMerged.has(ck)) continue;
    if (!boardContextNotes.some((x) => x.toLowerCase() === t.toLowerCase())) {
      boardContextNotes.push(t);
    }
  }
  if (deferCaresToSubtitle) {
    for (const c of careForRow) {
      const t = c.trim();
      if (!t) continue;
      const ck = scheduleSemanticCoreKey(t) || normDedupeTitle(t);
      if (ck && titleCoresMerged.has(ck)) continue;
      if (
        !boardContextNotes.some(
          (x) => scheduleSemanticCoreKey(x) === scheduleSemanticCoreKey(t),
        )
      ) {
        boardContextNotes.push(t);
      }
    }
  }

  const schedulingCorePool = collectSemanticCores(
    slotTitle,
    medHeadline,
    loneSingleStep,
    orderedStepsJoined,
  );

  let boardContextLine = boardContextNotes
    .filter((c) => {
      const ck = scheduleSemanticCoreKey(c);
      if (ck && schedulingCorePool.has(ck)) return false;
      if (scheduleDetailAbsorbedByRowTitle(slotTitle, c)) return false;
      if (loneSingleStep && scheduleDetailAbsorbedByRowTitle(loneSingleStep, c)) {
        return false;
      }
      if (
        steps.length > 1 &&
        orderedStepsJoined &&
        scheduleDetailAbsorbedByRowTitle(orderedStepsJoined, c)
      ) {
        return false;
      }
      return true;
    })
    .join(" · ");

  boardContextLine = filterDotJoinedPhrasesAgainstPool(
    boardContextLine,
    schedulingCorePool,
    slotTitle,
    loneSingleStep,
    orderedStepsJoined,
  );

  const coachLine = coachIntentSubtitleFromMembers(members);

  let category: TodayScheduleCategory = "care";
  let slotKind: ScheduleSlotKind = "task";
  if (linkedMedIds.length || allMedMembers.length) {
    if (steps.length || hasTaskCare) {
      slotKind = "step";
    } else {
      slotKind = "med";
    }
    category = sortMinutes != null ? "anchor" : "dose";
  } else if (steps.length) {
    category = "routine";
    slotKind = "step";
  } else if (onlyTimeNodes && sortMinutes != null) {
    /** Pure time anchor row(s) — clock icon. */
    category = "anchor";
    slotKind = "time";
  } else if (cares[0]?.iconType) {
    /**
     * Timed or untimed chain with meal, movement, etc. — left icon matches the
     * first care bubble (e.g. `exercise`), not the clock, when a time bubble
     * is only anchoring the row.
     */
    category = sortMinutes != null ? "anchor" : "care";
    slotKind = mapQuickTypeToSlotKind(cares[0].iconType);
  } else if (sortMinutes != null) {
    category = "anchor";
    slotKind = "time";
  }

  const distinctClockMins = [
    ...new Set(
      times
        .map((t) => resolveBoardTimeSortMinute(t))
        .filter((m): m is number => m != null),
    ),
  ].sort((a, b) => a - b);
  let extraClocksLine: string | null = null;
  if (distinctClockMins.length > 1 && sortMinutes != null) {
    const labels = distinctClockMins
      .filter((m) => m !== sortMinutes)
      .slice(0, 4)
      .map((m) => formatMinutesLabel(m));
    if (labels.length) {
      extraClocksLine = `Also ${labels.join(" · ")}`;
    }
  }

  const durationMins = [
    ...new Set(
      members
        .map((m) => m.durationMinutes)
        .filter((d): d is number =>
          d != null && Number.isFinite(d) && d > 0,
        )
        .map((d) => Math.min(24 * 60, Math.round(d))),
    ),
  ].sort((a, b) => a - b);
  const durationLine =
    durationMins.length > 0
      ? durationMins.map((d) => `~${d} min`).join(" · ")
      : null;

  const subtitleChunksRaw: string[] = [];
  if (doseLine) subtitleChunksRaw.push(doseLine);
  if (boardContextLine) {
    subtitleChunksRaw.push(boardContextLine);
  }
  if (coachLine && !scheduleDetailAbsorbedByRowTitle(slotTitle, coachLine)) {
    subtitleChunksRaw.push(coachLine);
  }
  if (extraClocksLine) {
    subtitleChunksRaw.push(extraClocksLine);
  }
  if (durationLine) {
    subtitleChunksRaw.push(durationLine);
  }
  const stepAlreadyInTitle =
    loneSingleStep.length > 0 &&
    scheduleDetailAbsorbedByRowTitle(slotTitle, loneSingleStep);

  if (
    steps.length > 1 &&
    orderedStepsJoined &&
    !scheduleDetailAbsorbedByRowTitle(slotTitle, orderedStepsJoined)
  ) {
    subtitleChunksRaw.push(orderedStepsJoined);
  } else if (
    steps.length === 1 &&
    loneSingleStep &&
    !stepAlreadyInTitle &&
    !medHeadline.trim() &&
    linkedMedIds.length === 0
  ) {
    /** Step-only row: echo under the line when the title did not already carry the step text */
    subtitleChunksRaw.push(loneSingleStep);
  }

  const subtitleAbsorbPool = collectSemanticCores(
    slotTitle,
    medHeadline,
    loneSingleStep,
    orderedStepsJoined,
    boardContextLine,
  );
  const subtitleChunks = dedupeSubtitleChunks(
    slotTitle,
    subtitleChunksRaw,
    subtitleAbsorbPool,
  );
  /** Middle-dot join: newline chunks read as “broken” multi-line routine rows on Today. */
  const subtitle =
    subtitleChunks.length > 0 ? subtitleChunks.join(" · ") : undefined;

  const medAllTaken =
    linkedMedIds.length > 0 &&
    linkedMedsOrdered.length === linkedMedIds.length &&
    linkedMedsOrdered.every((m) => m.taken);
  /** No pharmacy doses on this row — whole cluster (1+ linked bubbles) shares one Today check. */
  const boardCheckMemberNodeIds =
    linkedMedIds.length === 0 ? members.map((m) => m.id) : undefined;
  const groupBoardAllChecked = boardCheckMemberNodeIds
    ? members.every((m) => m.boardTodayChecked === true)
    : undefined;
  const done =
    linkedMedIds.length > 0
      ? medAllTaken
      : boardCheckMemberNodeIds
        ? groupBoardAllChecked
        : undefined;

  const overdue =
    linkedMedIds.length > 0 &&
    isToday &&
    nowM != null &&
    sortMinutes != null &&
    sortMinutes < nowM &&
    linkedMedsOrdered.some((m) => !m.taken);

  const mergedHrtKind =
    linkedMedsOrdered.find((m) => m.hrtMedKind)?.hrtMedKind ??
    allMedMembers.find((n) => n.hrtMedKind)?.hrtMedKind;

  const dyphNode = members.find((m) => m.iconType === "dysphoria");
  const boardDysphoriaStars = dyphNode?.dysphoriaRating;
  const titlePieces = slotTitle
    .split(/\s*·\s*/)
    .map((x) => x.trim())
    .filter(Boolean);
  const titleAllGeneric =
    titlePieces.length > 0 &&
    titlePieces.every((p) => isGenericPlaceholderLabel(p));
  const scheduleEmphasis: "primary" | "support" | undefined =
    linkedMedIds.length === 0 && titleAllGeneric ? "support" : undefined;

  const base: TodayScheduleSlot = {
    id: `board-link-${clusterCanonId}`,
    sortMinutes,
    orderKey: minStepForSort,
    timeLabel: slotTimeLabel,
    category,
    slotKind,
    title: slotTitle,
    subtitle: subtitle || undefined,
    source: "board",
    rowOrigin: "board",
    boardClusterSize: members.length,
    ...(linkedMedIds.length
      ? { linkedMedIds, done, overdue }
      : boardCheckMemberNodeIds?.length
        ? { boardCheckMemberNodeIds, done }
        : {}),
    ...(mergedHrtKind ? { hrtMedKind: mergedHrtKind } : {}),
    ...(scheduleEmphasis ? { scheduleEmphasis } : {}),
    ...(hasTaskCare ? { boardRoutineHasStepLabel: true as const } : {}),
    ...(slotKind === "social" &&
    cares[0]?.iconType === "social" &&
    cares[0]?.socialPlatform
      ? { socialPlatform: cares[0].socialPlatform }
      : {}),
    ...(boardDysphoriaStars != null &&
    boardDysphoriaStars >= 1 &&
    boardDysphoriaStars <= 5
      ? { boardDysphoriaStars }
      : {}),
  };

  // So later `onlyTime` clusters at the same clock do not auto-attach a dose
  // already shown on a board row from a previous cluster.
  for (const id of linkedMedIds) {
    claimedMedIds.add(id);
  }

  return base;
}

/**
 * Merges pharmacy doses, Plan board nodes, and journal entries into one sortable day timeline.
 */
export function buildTodaySchedule(input: {
  nodes: QuickNode[] | undefined;
  entries: QuickEntry[];
  meds: Medication[];
  /** Saved Plan links for this day — linked nodes become one schedule row */
  links?: QuickLink[];
  /** When set with isViewingToday, marks overdue doses */
  nowMinutes?: number | null;
  isViewingToday?: boolean;
  /** Calendar day (YYYY-MM-DD) for logs and supplements */
  dayIso: string;
  regimens?: Regimen[];
  healthLogs?: HealthLogEntry[];
  supplies?: SupplyItem[];
}): TodayScheduleSlot[] {
  const nodes = sanitizeNodes(input.nodes);
  const slots: TodayScheduleSlot[] = [];
  const nowM = input.nowMinutes ?? null;
  const isToday = input.isViewingToday === true;

  for (const med of input.meds) {
    const mins = med.time?.trim() ? timeToMinutes(med.time) : null;
    /** Clock lives in `timeLabel` — subtitle is dosage / notes only to avoid "18:00 + 18:00" */
    const doseBits = [med.dosage?.trim(), hrtMedKindLabel(med.hrtMedKind)].filter(
      Boolean,
    ) as string[];
    const doseSubtitle = doseBits.length ? doseBits.join(" · ") : undefined;
    const base: Omit<TodayScheduleSlot, "overdue"> = {
      id: `med-${med.id}`,
      sortMinutes: mins,
      timeLabel: mins != null ? formatMinutesLabel(mins) : "·",
      category: "dose",
      slotKind: "med",
      title: med.name.trim() || "Medication",
      subtitle: doseSubtitle || undefined,
      done: med.taken,
      source: "med",
      rowOrigin: "pharmacy",
      ...(med.hrtMedKind ? { hrtMedKind: med.hrtMedKind } : {}),
    };
    slots.push(decorateMedSlot(base, nowM, isToday));
  }

  const nodeIds = nodes.map((n) => n.id);
  const canonMap = linkCanonicalByNodeId(input.links, nodeIds);
  const clusters = new Map<string, QuickNode[]>();
  for (const n of nodes) {
    const c = canonMap.get(n.id) ?? n.id;
    if (!clusters.has(c)) clusters.set(c, []);
    clusters.get(c)!.push(n);
  }
  const claimedMedIds = new Set<string>();
  const clusterEntries = [...clusters.entries()].sort((x, y) => {
    const cmp = compareBoardClustersBySchedule(x[1], y[1]);
    if (cmp !== 0) return cmp;
    return x[0].localeCompare(y[0]);
  });
  for (const [canon, members] of clusterEntries) {
    const merged = mergeLinkedBoardCluster(
      members,
      canon,
      input.meds,
      nowM,
      isToday,
      claimedMedIds,
      input.links ?? [],
    );
    if (merged) slots.push(merged);
  }

  const dayJournalEntries = dedupeDayBoardTiedEntries(
    input.entries.filter((e) => e.date === input.dayIso),
  );

  for (const e of dayJournalEntries) {
    if (shouldSkipJournalEntry(e, nodes)) continue;
    let mins: number | null = null;
    let entryTitle = e.title.trim() || QUICK_TYPE_LABELS[e.kind];
    if (e.kind === "time") {
      mins = timeToMinutes(e.title);
      /** Clock is in the time column; title stays a neutral anchor (no second “label” field). */
      entryTitle = QUICK_TYPE_LABELS.time;
    } else if (isLowValueBoardText(entryTitle)) {
      entryTitle = QUICK_TYPE_LABELS[e.kind];
    }
    const sk = mapQuickTypeToSlotKind(e.kind);
    const skResolved = e.kind === "meal" ? "meal" : sk;
    slots.push({
      id: `entry-${e.id}`,
      sortMinutes: mins,
      timeLabel: mins != null ? formatMinutesLabel(mins) : "·",
      category: "note",
      slotKind: skResolved,
      title: entryTitle,
      source: "journal",
      rowOrigin: "journal",
      journalFromBoard: Boolean(e.boardNodeId),
    });
  }

  const absorbedIds = new Set<string>();
  for (const s of slots) {
    if (s.linkedMedIds?.length) {
      for (const id of s.linkedMedIds) absorbedIds.add(id);
    }
  }
  const pruned = slots.filter(
    (s) =>
      !(
        s.source === "med" &&
        absorbedIds.has(s.id.replace(/^med-/, ""))
      ),
  );

  const prunedDeduped = dropPharmacyMedWhenBoardRowEchoesSameDose(pruned);
  const prunedNoEcho = dropJournalWhenBoardRowAlreadyShowsSameLine(prunedDeduped);

  const supplements = buildSupplementSlots({
    dayIso: input.dayIso,
    meds: input.meds,
    regimens: input.regimens,
    healthLogs: input.healthLogs,
    supplies: input.supplies,
  });
  const merged = [...prunedNoEcho, ...supplements];

  merged.sort((a, b) => {
    const pa = a.sortMinutes ?? 24 * 60 + 360;
    const pb = b.sortMinutes ?? 24 * 60 + 360;
    if (pa !== pb) return pa - pb;
    const ca = categoryOrder(a.category);
    const cb = categoryOrder(b.category);
    if (ca !== cb) return ca - cb;
    const oa = scheduleOrderTieKey(a);
    const ob = scheduleOrderTieKey(b);
    if (oa !== ob) return oa - ob;
    return a.id.localeCompare(b.id);
  });

  return merged;
}

export type ScheduleSectionId =
  | "earlier"
  | "upcoming"
  | "anytime"
  | "morning"
  | "afternoon"
  | "evening"
  | "night"
  | "full_day";

export type ScheduleSection = {
  id: ScheduleSectionId;
  title: string;
  hint?: string;
  /** Smaller section header (e.g. untimed items) */
  compact?: boolean;
  slots: TodayScheduleSlot[];
};

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Groups slots for clearer UI: earlier vs later when viewing **today**;
 * time-of-day buckets for **past/future** dates.
 */
export function buildScheduleSections(
  slots: TodayScheduleSlot[],
  selectedDate: string,
  nowMinutes: number,
): ScheduleSection[] {
  const today = todayIso();
  const timed = slots.filter((s) => s.sortMinutes != null);
  const anytime = slots.filter((s) => s.sortMinutes == null);

  if (selectedDate === today) {
    const earlier = timed.filter((s) => (s.sortMinutes ?? 0) < nowMinutes);
    const upcoming = timed.filter((s) => (s.sortMinutes ?? 0) >= nowMinutes);
    const out: ScheduleSection[] = [];
    if (earlier.length) {
      out.push({
        id: "earlier",
        title: "Past",
        slots: earlier,
      });
    }
    if (upcoming.length) {
      out.push({
        id: "upcoming",
        title: "Next",
        slots: upcoming,
      });
    }
    if (anytime.length) {
      out.push({
        id: "anytime",
        title: "Anytime",
        compact: true,
        slots: anytime,
      });
    }
    return out;
  }

  if (selectedDate < today) {
    const byPeriod = (min: number, max: number) =>
      timed.filter((s) => {
        const m = s.sortMinutes ?? 0;
        return m >= min && m < max;
      });

    const out: ScheduleSection[] = [];
    const morn = byPeriod(5 * 60, 12 * 60);
    const aft = byPeriod(12 * 60, 17 * 60);
    const eve = byPeriod(17 * 60, 22 * 60);
    const night = [...byPeriod(22 * 60, 24 * 60), ...byPeriod(0, 5 * 60)].sort(
      (a, b) => (a.sortMinutes ?? 0) - (b.sortMinutes ?? 0),
    );

    const push = (id: ScheduleSectionId, title: string, list: TodayScheduleSlot[]) => {
      if (list.length) out.push({ id, title, slots: list });
    };

    push("morning", "Early", morn);
    push("afternoon", "Mid", aft);
    push("evening", "Late", eve);
    if (night.length) {
      out.push({ id: "night", title: "Night", slots: night });
    }
    if (anytime.length) {
      out.push({
        id: "anytime",
        title: "Anytime",
        compact: true,
        slots: anytime,
      });
    }
    if (!out.length && slots.length) {
      out.push({ id: "full_day", title: "Day", slots });
    }
    return out;
  }

  /* Future date */
  const out: ScheduleSection[] = [];
  if (timed.length) {
    out.push({
      id: "upcoming",
      title: "By time",
      slots: timed,
    });
  }
  if (anytime.length) {
    out.push({
      id: "anytime",
      title: "Anytime",
      compact: true,
      slots: anytime,
    });
  }
  if (!out.length && slots.length) {
    out.push({ id: "full_day", title: "Day", slots });
  }
  return out;
}

function sortInsightBucket(a: TodayScheduleSlot, b: TodayScheduleSlot): number {
  const rank = (s: TodayScheduleSlot) => {
    if (s.source === "med") return 0;
    if (s.source === "board" && s.linkedMedIds?.length) return 0;
    if (s.source === "board" && s.slotKind === "time") return 1;
    if (s.source === "board") return 2;
    return 3;
  };
  const d = rank(a) - rank(b);
  if (d !== 0) return d;
  return a.id.localeCompare(b.id);
}

/** One meaningful fragment for hero / merged "next" lines (clock is added once separately). */
function insightFragmentForSlot(s: TodayScheduleSlot): string | null {
  if (s.source === "med" && s.done) return null;
  if (s.source === "med") return s.title.trim() || null;
  if (s.source === "board" && s.linkedMedIds?.length) {
    return s.title.trim() && s.title.trim() !== "\u2013" ? s.title.trim() : null;
  }
  if (s.slotKind === "time") {
    const t = (s.title || "").trim();
    if (!t || t === QUICK_TYPE_LABELS.time) return s.subtitle?.trim() || null;
    return t;
  }
  if (s.source === "journal") {
    /** Journal rows with `slotKind === "time"` are handled in the branch above */
    return s.title.trim() || null;
  }
  if (s.source === "board") return s.title.trim() || null;
  return s.title.trim() || null;
}

function bucketSameMinute(
  sortedTimed: TodayScheduleSlot[],
  minute: number,
): TodayScheduleSlot[] {
  return sortedTimed.filter((s) => s.sortMinutes === minute);
}

/** Combines meds, time anchors, and other timed rows at the same minute for one readable line. */
function formatMergedNextLabel(
  bucket: TodayScheduleSlot[],
  minute: number,
  suffix?: string,
): string {
  const clock = formatMinutesLabel(minute);
  const sorted = [...bucket].sort(sortInsightBucket);
  const suf = suffix?.trim() ? ` ${suffix.trim()}` : "";
  /**
   * A single **board** row already has the full chain in the timeline — the strip
   * should show the time only, not echo the long title.
   */
  if (
    sorted.length === 1 &&
    sorted[0]?.source === "board" &&
    (sorted[0]!.title?.trim().length ?? 0) > 0
  ) {
    return `${clock}${suf}`.trim();
  }
  const parts: string[] = [];
  for (const s of sorted) {
    const f = insightFragmentForSlot(s);
    if (f) parts.push(f);
  }
  const uniq = [...new Set(parts.map((p) => p.trim()).filter(Boolean))];
  const head = uniq.join(" · ");
  /** Time first — reads as a real schedule line, not “pill A + pill B + 22:00”. */
  if (!head) return `${clock}${suf}`.trim();
  return `${clock} — ${head}${suf}`.trim();
}

export type TodayScheduleInsight = {
  doseTotal: number;
  doseDone: number;
  timedCount: number;
  boardCount: number;
  nextMinutes: number | null;
  nextLabel: string | null;
};

function slotCountsForInsight(s: TodayScheduleSlot): boolean {
  return s.source !== "health" && s.source !== "supply";
}

export function buildScheduleInsight(
  slots: TodayScheduleSlot[],
  nowMinutes: number,
  selectedDate: string,
  /** When passed, dose progress matches pharmacy (includes doses merged into board rows). */
  medications?: Medication[],
): TodayScheduleInsight {
  const doseTotal =
    medications?.length ??
    slots.filter((s) => s.source === "med").length;
  const doseDone =
    medications != null
      ? medications.filter((m) => m.taken).length
      : slots.filter((s) => s.source === "med" && s.done).length;
  const timedCount = slots.filter(
    (s) => s.sortMinutes != null && slotCountsForInsight(s),
  ).length;
  const boardCount = slots.filter((s) => s.source === "board").length;

  const today = todayIso();
  let nextMinutes: number | null = null;
  let nextLabel: string | null = null;

  if (selectedDate < today) {
    const timed = slots
      .filter((s) => s.sortMinutes != null && slotCountsForInsight(s))
      .sort((a, b) => (a.sortMinutes ?? 0) - (b.sortMinutes ?? 0));
    if (timed.length) {
      const m0 = timed[0].sortMinutes ?? 0;
      nextMinutes = m0;
      nextLabel = formatMergedNextLabel(bucketSameMinute(timed, m0), m0);
    }
  } else if (selectedDate > today) {
    const upcoming = slots
      .filter((s) => s.sortMinutes != null && slotCountsForInsight(s))
      .sort((a, b) => (a.sortMinutes ?? 0) - (b.sortMinutes ?? 0));
    if (upcoming.length) {
      const m0 = upcoming[0].sortMinutes ?? 0;
      nextMinutes = m0;
      nextLabel = formatMergedNextLabel(bucketSameMinute(upcoming, m0), m0);
    }
  } else {
    const overdue = slots.filter((s) => s.overdue === true);
    const upcoming = slots
      .filter((s) => {
        if (!slotCountsForInsight(s)) return false;
        if (s.sortMinutes == null) return false;
        if (s.sortMinutes <= nowMinutes) return false;
        if (s.source === "med" && s.done) return false;
        return true;
      })
      .sort((a, b) => (a.sortMinutes ?? 0) - (b.sortMinutes ?? 0));

    if (overdue.length) {
      const sortedOd = [...overdue].sort(
        (a, b) => (a.sortMinutes ?? 0) - (b.sortMinutes ?? 0),
      );
      const m0 = sortedOd[0].sortMinutes ?? 0;
      nextMinutes = m0;
      nextLabel = formatMergedNextLabel(bucketSameMinute(sortedOd, m0), m0, "+ due");
    } else if (upcoming.length) {
      const m0 = upcoming[0].sortMinutes ?? 0;
      nextMinutes = m0;
      nextLabel = formatMergedNextLabel(bucketSameMinute(upcoming, m0), m0);
    }
  }

  return {
    doseTotal,
    doseDone,
    timedCount,
    boardCount,
    nextMinutes,
    nextLabel,
  };
}

/**
 * Single line above the Today timeline — next / overdue focus only.
 * Dose counts live in the hero + Doses card to avoid repeating the same numbers.
 */
export function formatScheduleSummaryLine(
  insight: TodayScheduleInsight,
): string | null {
  return insight.nextLabel?.trim() || null;
}

/**
 * Hides the smart strip headline when it only repeats the first list row’s time
 * (and optional title) — the time column of that row is the source of truth.
 */
export function shouldSuppressScheduleStripHeadline(
  headline: string,
  headlineAnchorMinutes: number | null,
  firstListSlot: TodayScheduleSlot | null,
  allSlots: TodayScheduleSlot[],
): boolean {
  if (headlineAnchorMinutes == null || !firstListSlot) return false;
  if (firstListSlot.sortMinutes == null) return false;
  if (firstListSlot.sortMinutes !== headlineAnchorMinutes) return false;

  const hRaw = headline.replace(/\s+/g, " ").trim();
  if (!hRaw) return false;
  if (/^overdue:/i.test(hRaw)) return false;
  if (/\bitem(s)?\s+on your schedule/i.test(hRaw)) return false;
  if (/^nothing scheduled/i.test(hRaw)) return false;
  if (/^\d+\/\d+\s+dose(s)?/i.test(hRaw)) return false;

  const atMin = allSlots.filter(
    (s) => s.sortMinutes === headlineAnchorMinutes,
  );
  if (atMin.length > 1) return false;

  const anchor = atMin[0] ?? firstListSlot;
  const t = (anchor.timeLabel ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
  if (!t) return false;
  const h = hRaw.toLowerCase();
  if (h === t) return true;
  if (h === `${t} + due` || h === `${t}  + due`) return true;
  if (h.includes(t) && h.includes("+ due") && h.replace(/\s*\+\s*due$/, "").trim() === t)
    return true;

  const m = hRaw.match(/^(.+?)\s+[—–-]\s+(.+)$/s);
  if (m) {
    const timePart = m[1]!.replace(/\s+/g, " ").trim().toLowerCase();
    if (timePart === t) {
      const rest = m[2]!
        .replace(/\s*\+\s*due$/i, "")
        .replace(/\s+/g, " ")
        .trim()
        .toLowerCase();
      const title = (anchor.title ?? "")
        .replace(/\s+/g, " ")
        .trim()
        .toLowerCase();
      if (
        title &&
        (rest === title || title.startsWith(rest) || rest.startsWith(title))
      )
        return true;
    }
  }
  return false;
}

/** Today schedule: no lead icon column for board/journal dysphoria or emoji (title + check only). */
export function scheduleRowOmitsLeadIcon(slot: TodayScheduleSlot): boolean {
  if (slot.source !== "board" && slot.source !== "journal") return false;
  return slot.slotKind === "dysphoria" || slot.slotKind === "emoji";
}
