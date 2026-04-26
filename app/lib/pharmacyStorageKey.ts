/** v4 pharmacy payload (doses, regimens, logs, …) — signed-out bucket. */
export const PHARMACY_STORAGE_V4 = "@pharmacy_schedule_v4";

export const PHARMACY_STORAGE_V3 = "@pharmacy_schedule_v3";
export const PHARMACY_STORAGE_V2 = "@pharmacy_schedule_v2";

/**
 * AsyncStorage bucket for persisted pharmacy state.
 * Signed-out uses the legacy global key; each signed-in account has its own key
 * (same pattern as `quickBoardStorageKey`).
 */
export function pharmacyStorageKey(userId: string | null | undefined): string {
  if (!userId) return PHARMACY_STORAGE_V4;
  return `${PHARMACY_STORAGE_V4}:user:${userId}`;
}
