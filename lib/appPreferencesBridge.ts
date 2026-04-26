/**
 * Module-level prefs read by non-React code (haptics, notification sync).
 * Kept in sync from `PharmacyProvider` when preferences hydrate / change.
 */
let hapticsEnabled = true;
let doseRemindersEnabled = true;
let planRemindersEnabled = true;

export function setBridgeHapticsEnabled(v: boolean) {
  hapticsEnabled = v;
}

export function getBridgeHapticsEnabled() {
  return hapticsEnabled;
}

export function setBridgeDoseRemindersEnabled(v: boolean) {
  doseRemindersEnabled = v;
}

export function getBridgeDoseRemindersEnabled() {
  return doseRemindersEnabled;
}

export function setBridgePlanRemindersEnabled(v: boolean) {
  planRemindersEnabled = v;
}

export function getBridgePlanRemindersEnabled() {
  return planRemindersEnabled;
}
