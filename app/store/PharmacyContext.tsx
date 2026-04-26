import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Platform, View } from "react-native";
import {
  cloneMedicationForDayCopy,
  expandCopyTargetDates,
  type CopyDayScheduleOptions,
  type CopyDayScheduleResult,
} from "../lib/copyDaySchedule";
import {
  createMedication,
  datesForRepeat,
  isDuplicateSlot,
} from "../lib/scheduleHelpers";
import {
  mergeRegimenOccurrences,
  materializationWindow,
} from "../lib/regimenMaterialize";
import {
  cancelAllBoardPlanReminders,
  cancelAllRegimenReminders,
  syncRegimenNotifications,
} from "../lib/reminderNotifications";
import { buildPresetPayload } from "../lib/regimenPresets";
import type { RegimenPresetId } from "../lib/regimenPresets";
import type { HrtMedKind } from "../../lib/hrtMedKind";
import {
  Medication,
  MedicationTemplate,
  RepeatMode,
  SortBy,
  type TextScalePreset,
  type Regimen,
  type HealthLogEntry,
  type SupplyItem,
} from "./pharmacyTypes";
import OpeningSplashScreen from "../components/OpeningSplashScreen";
import {
  setBridgeDoseRemindersEnabled,
  setBridgeHapticsEnabled,
  setBridgePlanRemindersEnabled,
} from "../../lib/appPreferencesBridge";
import { useAuth } from "../context/AuthContext";
import {
  PHARMACY_STORAGE_V2,
  PHARMACY_STORAGE_V3,
  PHARMACY_STORAGE_V4,
  pharmacyStorageKey,
} from "../lib/pharmacyStorageKey";

export type ThemeMode = "light" | "dark";

export type WeekStartPreference = "sunday" | "monday";

type Preferences = {
  sortBy: SortBy;
  textScale?: TextScalePreset;
  reduceMotion?: boolean;
  themeMode?: ThemeMode;
  /** Default on — Settings can disable tap feedback app-wide. */
  hapticsEnabled?: boolean;
  /** Master switch for locally scheduled dose reminders (regimen reminders). */
  doseRemindersEnabled?: boolean;
  /** Plan board + Today rows that have a clock (linked cluster with a time anchor). */
  planRemindersEnabled?: boolean;
  /** Plan tab month calendar first column. */
  weekStartsOn?: WeekStartPreference;
};

type PersistedV3 = {
  v: 3;
  selectedDate: string;
  data: Record<string, Medication[]>;
  preferences: Preferences;
  templates: MedicationTemplate[];
};

type PersistedV4 = {
  v: 4;
  selectedDate: string;
  data: Record<string, Medication[]>;
  regimens: Regimen[];
  healthLogs: HealthLogEntry[];
  supplies: SupplyItem[];
  preferences: Preferences;
  templates: MedicationTemplate[];
};

function todayIso() {
  return new Date().toISOString().split("T")[0];
}

export function parseTimeMinutes(t: string): number {
  const m = t.trim().match(/^(\d{1,2}):(\d{2})/);
  if (!m) return 24 * 60;
  const h = Math.min(23, parseInt(m[1], 10));
  const min = Math.min(59, parseInt(m[2], 10));
  return h * 60 + min;
}

function sortMeds(list: Medication[], sortBy: SortBy): Medication[] {
  const copy = [...list];
  if (sortBy === "time") {
    copy.sort((a, b) => parseTimeMinutes(a.time) - parseTimeMinutes(b.time));
  } else {
    copy.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }
  return copy;
}

export type PharmacyContextValue = {
  hydrated: boolean;
  selectedDate: string;
  setSelectedDate: (d: string) => void;
  data: Record<string, Medication[]>;
  meds: Medication[];
  medicationDates: string[];
  templates: MedicationTemplate[];
  regimens: Regimen[];
  healthLogs: HealthLogEntry[];
  supplies: SupplyItem[];
  preferences: Preferences;
  setSortBy: (s: SortBy) => void;
  setTextScale: (t: TextScalePreset) => void;
  setReduceMotion: (v: boolean) => void;
  setThemeMode: (m: ThemeMode) => void;
  setHapticsEnabled: (v: boolean) => void;
  setDoseRemindersEnabled: (v: boolean) => void;
  setPlanRemindersEnabled: (v: boolean) => void;
  setWeekStartsOn: (w: WeekStartPreference) => void;
  addMed: (
    name: string,
    time: string,
    dosage?: string,
    opts?: { hrtMedKind?: HrtMedKind },
  ) => string[];
  addMedWithRepeat: (
    name: string,
    time: string,
    dosage: string | undefined,
    repeat: RepeatMode,
    opts?: { hrtMedKind?: HrtMedKind },
  ) => string[];
  addRegimen: (regimen: Omit<Regimen, "id" | "createdAt" | "excludedDates">) => void;
  updateRegimen: (id: string, patch: Partial<Omit<Regimen, "id">>) => void;
  deleteRegimen: (id: string) => void;
  addTemplate: (
    name: string,
    time: string,
    dosage?: string,
    hrtMedKind?: HrtMedKind,
  ) => void;
  removeTemplate: (id: string) => void;
  updateMed: (
    date: string,
    id: string,
    patch: Partial<
      Pick<
        Medication,
        "name" | "time" | "dosage" | "notes" | "taken" | "hrtMedKind"
      >
    >,
  ) => void;
  deleteMed: (date: string, id: string) => void;
  toggle: (id: string) => void;
  toggleMedOnDate: (date: string, id: string) => void;
  markAllForDay: (date: string, taken: boolean) => void;
  clearAllData: () => void;
  getAllMedicationsFlat: () => { med: Medication; date: string }[];
  addHealthLog: (entry: Omit<HealthLogEntry, "id" | "createdAt">) => void;
  removeHealthLog: (id: string) => void;
  updateSupply: (id: string, patch: Partial<Pick<SupplyItem, "unitsOnHand" | "name" | "reorderLeadDays">>) => void;
  applyRegimenPreset: (presetId: RegimenPresetId, anchorDate?: string) => void;
  copyDaySchedule: (
    fromDate: string,
    options: CopyDayScheduleOptions,
  ) => CopyDayScheduleResult;
};

const Ctx = createContext<PharmacyContextValue | null>(null);

function migrateV3ToV4(p: PersistedV3): PersistedV4 {
  return {
    v: 4,
    selectedDate: p.selectedDate,
    data: p.data ?? {},
    regimens: [],
    healthLogs: [],
    supplies: [],
    preferences: p.preferences,
    templates: p.templates ?? [],
  };
}

const defaultPreferences = (): Preferences => ({
  sortBy: "time",
  textScale: "standard",
  reduceMotion: true,
  themeMode: "light",
  hapticsEnabled: true,
  doseRemindersEnabled: true,
  planRemindersEnabled: true,
  weekStartsOn: "sunday",
});

export function PharmacyProvider({ children }: { children: React.ReactNode }) {
  const { ready: authReady, user } = useAuth();
  const userId = user?.id ?? null;

  const [hydrated, setHydrated] = useState(false);
  const [splashDismissed, setSplashDismissed] = useState(false);
  const onSplashDismiss = useCallback(() => setSplashDismissed(true), []);
  const [selectedDate, setSelectedDate] = useState(todayIso);
  const [data, setData] = useState<Record<string, Medication[]>>({});
  const [regimens, setRegimens] = useState<Regimen[]>([]);
  const [healthLogs, setHealthLogs] = useState<HealthLogEntry[]>([]);
  const [supplies, setSupplies] = useState<SupplyItem[]>([]);
  const [templates, setTemplates] = useState<MedicationTemplate[]>([]);
  const [preferences, setPreferences] = useState<Preferences>(defaultPreferences);

  const dataRef = useRef(data);
  dataRef.current = data;
  const regimensRef = useRef(regimens);
  regimensRef.current = regimens;

  useEffect(() => {
    if (!authReady) return;

    let cancelled = false;
    const storageKey = pharmacyStorageKey(userId);
    const skipLegacyPromotion = user?.isGuest === true;

    setHydrated(false);
    setSelectedDate(todayIso());
    setData({});
    setRegimens([]);
    setHealthLogs([]);
    setSupplies([]);
    setTemplates([]);
    setPreferences(defaultPreferences());

    (async () => {
      try {
        let raw = await AsyncStorage.getItem(storageKey);
        if (cancelled) return;
        if (!raw && userId && !skipLegacyPromotion) {
          const legacyGlobal = await AsyncStorage.getItem(PHARMACY_STORAGE_V4);
          if (cancelled) return;
          if (legacyGlobal) {
            raw = legacyGlobal;
            await AsyncStorage.setItem(storageKey, legacyGlobal);
            await AsyncStorage.removeItem(PHARMACY_STORAGE_V4);
          }
        }
        if (cancelled) return;
        if (!raw && !skipLegacyPromotion) {
          const v3raw = await AsyncStorage.getItem(PHARMACY_STORAGE_V3);
          if (cancelled) return;
          if (v3raw) {
            const p = JSON.parse(v3raw) as PersistedV3;
            const migrated = migrateV3ToV4(p);
            await AsyncStorage.setItem(storageKey, JSON.stringify(migrated));
            if (cancelled) return;
            raw = JSON.stringify(migrated);
          } else {
            const legacy = await AsyncStorage.getItem(PHARMACY_STORAGE_V2);
            if (cancelled) return;
            if (legacy) {
              const p = JSON.parse(legacy) as {
                selectedDate?: string;
                data?: Record<string, Medication[]>;
                preferences?: { sortBy: SortBy };
              };
              const migrated: PersistedV4 = {
                v: 4,
                selectedDate: p.selectedDate ?? todayIso(),
                data: p.data ?? {},
                regimens: [],
                healthLogs: [],
                supplies: [],
                preferences: {
                  sortBy: p.preferences?.sortBy ?? "time",
                  textScale: "standard",
                  reduceMotion: true,
                  themeMode: "light",
                },
                templates: [],
              };
              if (migrated.data) {
                for (const [day, list] of Object.entries(migrated.data)) {
                  migrated.data[day] = list.map((m) => ({
                    ...m,
                    createdAt:
                      m.createdAt ?? new Date(`${day}T12:00:00`).toISOString(),
                  }));
                }
              }
              await AsyncStorage.setItem(storageKey, JSON.stringify(migrated));
              if (cancelled) return;
              raw = JSON.stringify(migrated);
            }
          }
        }
        if (raw && !cancelled) {
          const p = JSON.parse(raw) as PersistedV4 & { v?: number };
          if (p.selectedDate) setSelectedDate(p.selectedDate);
          if (p.data) setData(p.data);
          if (Array.isArray(p.regimens)) setRegimens(p.regimens);
          if (Array.isArray(p.healthLogs)) setHealthLogs(p.healthLogs);
          if (Array.isArray(p.supplies)) setSupplies(p.supplies);
          if (p.preferences) {
            setPreferences({
              sortBy: p.preferences.sortBy ?? "time",
              textScale: p.preferences.textScale ?? "standard",
              /** Default on; only explicit `false` turns it off. */
              reduceMotion: p.preferences.reduceMotion !== false,
              themeMode:
                p.preferences.themeMode === "dark" ? "dark" : "light",
              hapticsEnabled: p.preferences.hapticsEnabled !== false,
              doseRemindersEnabled: p.preferences.doseRemindersEnabled !== false,
              planRemindersEnabled: p.preferences.planRemindersEnabled !== false,
              weekStartsOn:
                p.preferences.weekStartsOn === "monday" ? "monday" : "sunday",
            });
          }
          if ("templates" in p && Array.isArray(p.templates)) {
            setTemplates(p.templates);
          }
        }
      } catch {
        /* ignore */
      }
      if (!cancelled) setHydrated(true);
    })();

    return () => {
      cancelled = true;
    };
  }, [authReady, userId, user?.isGuest]);

  useEffect(() => {
    if (!hydrated) setSplashDismissed(false);
  }, [hydrated]);

  useEffect(() => {
    if (!authReady || !hydrated) return;
    if (!userId) return;
    const storageKey = pharmacyStorageKey(userId);
    const payload: PersistedV4 = {
      v: 4,
      selectedDate,
      data,
      regimens,
      healthLogs,
      supplies,
      preferences,
      templates,
    };
    AsyncStorage.setItem(storageKey, JSON.stringify(payload)).catch(() => {});
  }, [
    authReady,
    userId,
    hydrated,
    selectedDate,
    data,
    regimens,
    healthLogs,
    supplies,
    preferences,
    templates,
  ]);

  useEffect(() => {
    if (!hydrated) return;
    const { start, end } = materializationWindow(todayIso());
    setData((d) => mergeRegimenOccurrences(regimens, d, start, end));
  }, [hydrated, regimens]);

  useEffect(() => {
    if (!hydrated) return;
    setBridgeHapticsEnabled(preferences.hapticsEnabled !== false);
    setBridgeDoseRemindersEnabled(preferences.doseRemindersEnabled !== false);
    setBridgePlanRemindersEnabled(preferences.planRemindersEnabled !== false);
  }, [
    hydrated,
    preferences.hapticsEnabled,
    preferences.doseRemindersEnabled,
    preferences.planRemindersEnabled,
  ]);

  useEffect(() => {
    if (!hydrated || Platform.OS === "web") return;
    const t = setTimeout(() => {
      syncRegimenNotifications(regimensRef.current, dataRef.current).catch(
        () => {},
      );
    }, 400);
    return () => clearTimeout(t);
  }, [hydrated, regimens, data, preferences.doseRemindersEnabled]);

  const meds = useMemo(() => {
    const list = data[selectedDate] || [];
    return sortMeds(list, preferences.sortBy);
  }, [data, selectedDate, preferences.sortBy]);

  const medicationDates = useMemo(
    () => Object.keys(data).filter((d) => (data[d]?.length ?? 0) > 0),
    [data],
  );

  const addMedWithRepeat = useCallback(
    (
      name: string,
      time: string,
      dosage: string | undefined,
      repeat: RepeatMode,
      opts?: { hrtMedKind?: HrtMedKind },
    ): string[] => {
      const created: string[] = [];
      const dates = datesForRepeat(selectedDate, repeat);
      setData((prev) => {
        const next = { ...prev };
        for (const iso of dates) {
          const list = next[iso] || [];
          if (isDuplicateSlot(list, name, time)) continue;
          const med = createMedication(name, time, dosage, opts);
          created.push(med.id);
          next[iso] = [...list, med];
        }
        return next;
      });
      return created;
    },
    [selectedDate],
  );

  const addRegimen = useCallback(
    (input: Omit<Regimen, "id" | "createdAt" | "excludedDates">) => {
      const r: Regimen = {
        ...input,
        id: `reg-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        excludedDates: [],
        createdAt: new Date().toISOString(),
      };
      setRegimens((prev) => [...prev, r]);
    },
    [],
  );

  const updateRegimen = useCallback((id: string, patch: Partial<Omit<Regimen, "id">>) => {
    setRegimens((prev) =>
      prev.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    );
  }, []);

  const deleteRegimen = useCallback((id: string) => {
    setRegimens((prev) => prev.filter((r) => r.id !== id));
    setData((prev) => {
      const next: Record<string, Medication[]> = {};
      for (const [day, list] of Object.entries(prev)) {
        const filtered = list.filter((m) => m.regimenId !== id);
        if (filtered.length > 0) next[day] = filtered;
      }
      return next;
    });
    setSupplies((prev) => prev.filter((s) => s.linkedRegimenId !== id));
  }, []);

  const addMed = useCallback(
    (
      name: string,
      time: string,
      dosage?: string,
      opts?: { hrtMedKind?: HrtMedKind },
    ): string[] => {
      return addMedWithRepeat(name, time, dosage, "once", opts);
    },
    [addMedWithRepeat],
  );

  const addTemplate = useCallback(
    (name: string, time: string, dosage?: string, hrtMedKind?: HrtMedKind) => {
      const t: MedicationTemplate = {
        id: `tpl-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: name.trim(),
        time: time.trim(),
        dosage: dosage?.trim() || undefined,
        ...(hrtMedKind ? { hrtMedKind } : {}),
        createdAt: new Date().toISOString(),
      };
      setTemplates((prev) => {
        const dedup = prev.filter(
          (x) =>
            x.name.trim().toLowerCase() !== t.name.toLowerCase() ||
            x.time !== t.time,
        );
        return [t, ...dedup].slice(0, 24);
      });
    },
    [],
  );

  const removeTemplate = useCallback((id: string) => {
    setTemplates((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const updateMed = useCallback(
    (
      date: string,
      id: string,
      patch: Partial<
        Pick<
          Medication,
          "name" | "time" | "dosage" | "notes" | "taken" | "hrtMedKind"
        >
      >,
    ) => {
      setData((prev) => {
        const list = prev[date];
        if (!list) return prev;
        return {
          ...prev,
          [date]: list.map((m) => {
            if (m.id !== id) return m;
            const next: Medication = { ...m, ...patch };
            if (!("hrtMedKind" in patch)) return next;
            if (patch.hrtMedKind === undefined) delete next.hrtMedKind;
            return next;
          }),
        };
      });
    },
    [],
  );

  const deleteMed = useCallback((date: string, id: string) => {
    const med = dataRef.current[date]?.find((m) => m.id === id);
    if (med?.regimenId && med.occurrenceDate) {
      setRegimens((prev) =>
        prev.map((r) =>
          r.id === med.regimenId
            ? {
                ...r,
                excludedDates: r.excludedDates.includes(med.occurrenceDate!)
                  ? r.excludedDates
                  : [...r.excludedDates, med.occurrenceDate!],
              }
            : r,
        ),
      );
    }
    setData((prev) => {
      const list = prev[date];
      if (!list) return prev;
      const next = list.filter((m) => m.id !== id);
      const copy = { ...prev };
      if (next.length === 0) delete copy[date];
      else copy[date] = next;
      return copy;
    });
  }, []);

  const toggle = useCallback(
    (id: string) => {
      const list = dataRef.current[selectedDate];
      const med = list?.find((m) => m.id === id);
      const willTake = med ? !med.taken : false;
      const regimenId = med?.regimenId;

      setData((prev) => {
        const l = prev[selectedDate];
        if (!l) return prev;
        return {
          ...prev,
          [selectedDate]: l.map((m) =>
            m.id === id ? { ...m, taken: !m.taken } : m,
          ),
        };
      });

      if (willTake && regimenId) {
        setSupplies((prev) =>
          prev.map((s) =>
            s.linkedRegimenId === regimenId
              ? {
                  ...s,
                  unitsOnHand: Math.max(
                    0,
                    s.unitsOnHand - Math.max(1, s.unitsPerDose),
                  ),
                }
              : s,
          ),
        );
      } else if (!willTake && regimenId) {
        setSupplies((prev) =>
          prev.map((s) =>
            s.linkedRegimenId === regimenId
              ? {
                  ...s,
                  unitsOnHand: s.unitsOnHand + Math.max(1, s.unitsPerDose),
                }
              : s,
          ),
        );
      }
    },
    [selectedDate],
  );

  const toggleMedOnDate = useCallback((date: string, id: string) => {
    setData((prev) => {
      const list = prev[date];
      if (!list) return prev;
      return {
        ...prev,
        [date]: list.map((m) =>
          m.id === id ? { ...m, taken: !m.taken } : m,
        ),
      };
    });
  }, []);

  const markAllForDay = useCallback((date: string, taken: boolean) => {
    setData((prev) => {
      const list = prev[date];
      if (!list?.length) return prev;
      return {
        ...prev,
        [date]: list.map((m) => ({ ...m, taken })),
      };
    });
  }, []);

  const clearAllData = useCallback(() => {
    setData({});
    setTemplates([]);
    setRegimens([]);
    setHealthLogs([]);
    setSupplies([]);
    setSelectedDate(todayIso());
    if (Platform.OS !== "web") {
      cancelAllRegimenReminders().catch(() => {});
    }
  }, []);

  const setSortBy = useCallback((sortBy: SortBy) => {
    setPreferences((p) => ({ ...p, sortBy }));
  }, []);

  const setTextScale = useCallback((textScale: TextScalePreset) => {
    setPreferences((p) => ({ ...p, textScale }));
  }, []);

  const setReduceMotion = useCallback((reduceMotion: boolean) => {
    setPreferences((p) => ({ ...p, reduceMotion }));
  }, []);

  const setThemeMode = useCallback((themeMode: ThemeMode) => {
    setPreferences((p) => ({ ...p, themeMode }));
  }, []);

  const setHapticsEnabled = useCallback((hapticsEnabled: boolean) => {
    setPreferences((p) => ({ ...p, hapticsEnabled }));
  }, []);

  const setDoseRemindersEnabled = useCallback((doseRemindersEnabled: boolean) => {
    setPreferences((p) => ({ ...p, doseRemindersEnabled }));
    if (!doseRemindersEnabled && Platform.OS !== "web") {
      cancelAllRegimenReminders().catch(() => {});
    }
  }, []);

  const setPlanRemindersEnabled = useCallback((planRemindersEnabled: boolean) => {
    setPreferences((p) => ({ ...p, planRemindersEnabled }));
    if (!planRemindersEnabled && Platform.OS !== "web") {
      cancelAllBoardPlanReminders().catch(() => {});
    }
  }, []);

  const setWeekStartsOn = useCallback((weekStartsOn: WeekStartPreference) => {
    setPreferences((p) => ({ ...p, weekStartsOn }));
  }, []);

  const getAllMedicationsFlat = useCallback(() => {
    const out: { med: Medication; date: string }[] = [];
    const dates = Object.keys(data).sort();
    for (const date of dates) {
      for (const med of data[date] || []) {
        out.push({ med, date });
      }
    }
    return out.reverse();
  }, [data]);

  const addHealthLog = useCallback(
    (entry: Omit<HealthLogEntry, "id" | "createdAt">) => {
      const row: HealthLogEntry = {
        ...entry,
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        createdAt: new Date().toISOString(),
      };
      setHealthLogs((prev) => [row, ...prev].slice(0, 500));
    },
    [],
  );

  const removeHealthLog = useCallback((id: string) => {
    setHealthLogs((prev) => prev.filter((x) => x.id !== id));
  }, []);

  const updateSupply = useCallback(
    (
      id: string,
      patch: Partial<
        Pick<SupplyItem, "unitsOnHand" | "name" | "reorderLeadDays">
      >,
    ) => {
      setSupplies((prev) =>
        prev.map((s) => (s.id === id ? { ...s, ...patch } : s)),
      );
    },
    [],
  );

  const applyRegimenPreset = useCallback(
    (presetId: RegimenPresetId, anchorDate?: string) => {
      const anchor = anchorDate ?? selectedDate;
      const { regimens: newRegs, supplies: newSup } = buildPresetPayload(
        presetId,
        anchor,
      );
      setRegimens((prev) => [...prev, ...newRegs]);
      if (newSup.length) setSupplies((prev) => [...prev, ...newSup]);
    },
    [selectedDate],
  );

  const copyDaySchedule = useCallback(
    (fromDate: string, options: CopyDayScheduleOptions): CopyDayScheduleResult => {
      const targetDatesList = expandCopyTargetDates(fromDate, options);
      if (targetDatesList.length === 0) {
        return { targetDates: 0, dosesAdded: 0, dosesSkipped: 0 };
      }

      let out: CopyDayScheduleResult = {
        targetDates: targetDatesList.length,
        dosesAdded: 0,
        dosesSkipped: 0,
      };

      setData((prev) => {
        const sourceList = prev[fromDate] || [];
        if (sourceList.length === 0) {
          out = { targetDates: 0, dosesAdded: 0, dosesSkipped: 0 };
          return prev;
        }

        const replace = options.replaceTargetDay === true;
        let dosesAdded = 0;
        let dosesSkipped = 0;
        const next: Record<string, Medication[]> = { ...prev };

        for (const targetDate of targetDatesList) {
          let list = [...(next[targetDate] || [])];
          if (replace) {
            list = list.filter((m) => m.regimenId);
          }
          const newList = [...list];
          sourceList.forEach((m, i) => {
            const clone = cloneMedicationForDayCopy(m, `${targetDate}-${i}`);
            if (isDuplicateSlot(newList, clone.name, clone.time)) {
              dosesSkipped += 1;
            } else {
              newList.push(clone);
              dosesAdded += 1;
            }
          });
          if (newList.length > 0) next[targetDate] = newList;
          else delete next[targetDate];
        }

        out = {
          targetDates: targetDatesList.length,
          dosesAdded,
          dosesSkipped,
        };
        return next;
      });

      return out;
    },
    [],
  );

  const value = useMemo<PharmacyContextValue>(
    () => ({
      hydrated,
      selectedDate,
      setSelectedDate,
      data,
      meds,
      medicationDates,
      templates,
      regimens,
      healthLogs,
      supplies,
      preferences,
      setSortBy,
      setTextScale,
      setReduceMotion,
      setThemeMode,
      setHapticsEnabled,
      setDoseRemindersEnabled,
      setPlanRemindersEnabled,
      setWeekStartsOn,
      addMed,
      addMedWithRepeat,
      addRegimen,
      updateRegimen,
      deleteRegimen,
      addTemplate,
      removeTemplate,
      updateMed,
      deleteMed,
      toggle,
      toggleMedOnDate,
      markAllForDay,
      clearAllData,
      getAllMedicationsFlat,
      addHealthLog,
      removeHealthLog,
      updateSupply,
      applyRegimenPreset,
      copyDaySchedule,
    }),
    [
      hydrated,
      selectedDate,
      data,
      meds,
      medicationDates,
      templates,
      regimens,
      healthLogs,
      supplies,
      preferences,
      setSortBy,
      setTextScale,
      setReduceMotion,
      setThemeMode,
      setHapticsEnabled,
      setDoseRemindersEnabled,
      setPlanRemindersEnabled,
      setWeekStartsOn,
      addMed,
      addMedWithRepeat,
      addRegimen,
      updateRegimen,
      deleteRegimen,
      addTemplate,
      removeTemplate,
      updateMed,
      deleteMed,
      toggle,
      toggleMedOnDate,
      markAllForDay,
      clearAllData,
      getAllMedicationsFlat,
      addHealthLog,
      removeHealthLog,
      updateSupply,
      applyRegimenPreset,
      copyDaySchedule,
    ],
  );

  return (
    <Ctx.Provider value={value}>
      <View style={{ flex: 1 }}>
        {hydrated && splashDismissed ? children : null}
        {!(hydrated && splashDismissed) ? (
          <OpeningSplashScreen
            appReady={hydrated}
            themeMode={
              hydrated
                ? preferences.themeMode === "dark"
                  ? "dark"
                  : "light"
                : null
            }
            reduceMotion={preferences.reduceMotion !== false}
            onDismiss={onSplashDismiss}
          />
        ) : null}
      </View>
    </Ctx.Provider>
  );
}

export function usePharmacy() {
  const v = useContext(Ctx);
  if (!v) {
    throw new Error("usePharmacy must be used within PharmacyProvider");
  }
  return v;
}

export default function PharmacyContextRouteStub() {
  return null;
}
