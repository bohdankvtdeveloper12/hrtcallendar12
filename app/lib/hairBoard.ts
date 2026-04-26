import type { HairPhase, QuickNode } from "../../lib/quickBoardStore";
import { HAIR_PHASE_CHIPS } from "../../lib/quickBoardStore";
import { timeFlexBandDisplayLabel } from "./boardTimeResolve";

export function hairPhaseLabel(phase: HairPhase | undefined): string {
  const id = phase ?? "wet";
  return HAIR_PHASE_CHIPS.find((c) => c.id === id)?.label ?? "Hair";
}

/**
 * Bubble face: one short label only — never a clock (use a Time node for HH:MM / bands).
 */
export function hairBubbleFaceLabel(
  node: Pick<QuickNode, "hairPhase">,
): string {
  if (node.hairPhase === "slot") return "When";
  const id = node.hairPhase ?? "wet";
  return HAIR_PHASE_CHIPS.find((c) => c.id === id)?.short ?? "Hair";
}

/** List / narrative: includes time on slot rows when set (journal & Smart schedule). */
export function hairNodeFacePrimary(
  node: Pick<QuickNode, "hairPhase" | "timeOfDay" | "timeFlexBand">,
): string {
  if (node.hairPhase === "slot") {
    if (node.timeOfDay?.trim()) return node.timeOfDay.trim();
    if (node.timeFlexBand) return `~${timeFlexBandDisplayLabel(node.timeFlexBand)}`;
    return "When";
  }
  const id = node.hairPhase ?? "wet";
  return HAIR_PHASE_CHIPS.find((c) => c.id === id)?.short ?? "Hair";
}

/** Journal / list row title for a hair node. */
export function hairEntryListTitle(
  node: Pick<QuickNode, "hairPhase" | "timeOfDay" | "timeFlexBand" | "caption">,
): string {
  const cap = node.caption?.trim();
  const phaseBit = hairNodeFacePrimary(node);
  if (node.hairPhase === "slot") {
    if (cap) return `${cap} · ${phaseBit}`;
    return `Hair · ${phaseBit}`;
  }
  if (cap) return `${cap} · ${hairPhaseLabel(node.hairPhase)}`;
  return `Hair · ${hairPhaseLabel(node.hairPhase)}`;
}
