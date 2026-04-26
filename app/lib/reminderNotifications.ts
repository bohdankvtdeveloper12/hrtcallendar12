import { Platform } from "react-native";
import {
  SchedulableTriggerInputTypes,
  type NotificationTriggerInput,
} from "expo-notifications";
import type { QuickEntry, QuickNode } from "../../lib/quickBoardStore";
import {
  getBridgeDoseRemindersEnabled,
  getBridgePlanRemindersEnabled,
} from "../../lib/appPreferencesBridge";
import type { HealthLogEntry, Medication, Regimen, SupplyItem } from "../store/pharmacyTypes";
import { buildLinksByDate, LINK_SLOT_PX } from "./boardLinks";
import { addCalendarDays } from "./boardScheduling";
import { buildTodaySchedule } from "./todaySchedule";
import { listOccurrenceDates } from "./recurrence";
import { materializationWindow } from "./regimenMaterialize";

const PREFIX = "regimen-dose-";
const BOARD_PLAN_PREFIX = "board-plan-";

let notificationsMod: typeof import("expo-notifications") | null = null;
let androidChannelReady = false;

async function getNotifications() {
  if (Platform.OS === "web") return null;
  if (!notificationsMod) {
    notificationsMod = await import("expo-notifications");
    notificationsMod.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
  }
  if (Platform.OS === "android" && !androidChannelReady) {
    try {
      await notificationsMod.setNotificationChannelAsync("reminders", {
        name: "Reminders",
        importance: notificationsMod.AndroidImportance.HIGH,
      });
    } catch {
      /* best-effort */
    }
    androidChannelReady = true;
  }
  return notificationsMod;
}

export async function requestReminderPermissions(): Promise<boolean> {
  const n = await getNotifications();
  if (!n) return false;
  const { status: existing } = await n.getPermissionsAsync();
  if (existing === "granted") return true;
  const { status } = await n.requestPermissionsAsync();
  return status === "granted";
}

function parseTimeToDate(isoDate: string, timeStr: string): Date | null {
  const m = timeStr.trim().match(/^(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const h = Math.min(23, Math.max(0, parseInt(m[1], 10)));
  const min = Math.min(59, Math.max(0, parseInt(m[2], 10)));
  const d = new Date(`${isoDate}T12:00:00`);
  d.setHours(h, min, 0, 0);
  return d;
}

function isOccurrenceTaken(
  data: Record<string, Medication[]>,
  regimenId: string,
  occurrenceDate: string,
): boolean {
  const list = data[occurrenceDate] ?? [];
  const med = list.find(
    (x) => x.regimenId === regimenId && x.occurrenceDate === occurrenceDate,
  );
  return Boolean(med?.taken);
}

function dateTriggerForPlatform(at: Date): NotificationTriggerInput {
  return {
    type: SchedulableTriggerInputTypes.DATE,
    date: at,
    ...(Platform.OS === "android" ? { channelId: "reminders" } : {}),
  } as NotificationTriggerInput;
}

/** Local wall time for YYYY-MM-DD at minutes from local midnight. */
function localDateAtDayMinutes(ymd: string, minutesFromMidnight: number): Date {
  const [ys, ms, ds] = ymd.split("-");
  const y = parseInt(ys ?? "0", 10);
  const mo = parseInt(ms ?? "0", 10);
  const d = parseInt(ds ?? "0", 10);
  const dt = new Date(y, mo - 1, d, 0, 0, 0, 0);
  const h = Math.floor(minutesFromMidnight / 60);
  const min = minutesFromMidnight % 60;
  dt.setHours(h, min, 0, 0);
  return dt;
}

function isUsablePlanNotifyTitle(t: string): boolean {
  const s = t.trim();
  if (!s || s === "–" || s === "\u2013") return false;
  return true;
}

/**
 * Reschedules local notifications for enabled regimens (next few upcoming doses).
 */
export async function syncRegimenNotifications(
  regimens: Regimen[],
  data: Record<string, Medication[]>,
): Promise<void> {
  const n = await getNotifications();
  if (!n) return;

  if (!getBridgeDoseRemindersEnabled()) {
    await cancelAllRegimenReminders();
    return;
  }

  const all = await n.getAllScheduledNotificationsAsync();
  for (const item of all) {
    const id = item.identifier;
    if (typeof id === "string" && id.startsWith(PREFIX)) {
      await n.cancelScheduledNotificationAsync(id);
    }
  }

  const today = new Date().toISOString().split("T")[0];
  const { start, end } = materializationWindow(today);

  for (const reg of regimens) {
    if (!reg.reminder.enabled) continue;
    const dates = listOccurrenceDates(
      reg.recurrence,
      reg.anchorDate,
      start,
      end,
    ).filter((d) => !reg.excludedDates.includes(d));

    const upcoming = dates
      .filter((d) => {
        if (d < today) return false;
        if (isOccurrenceTaken(data, reg.id, d)) return false;
        return true;
      })
      .sort((a, b) => a.localeCompare(b))
      .slice(0, 8);

    for (const d of upcoming) {
      const at = parseTimeToDate(d, reg.time);
      if (!at || at.getTime() <= Date.now()) continue;
      const id = `${PREFIX}${reg.id}-${d}`;
      try {
        await n.scheduleNotificationAsync({
          identifier: id,
          content: {
            title: reg.name.trim() || "Scheduled dose",
            body: `${d} · ${reg.time.trim() || "time"}`,
            data: { regimenId: reg.id, occurrenceDate: d },
          },
          trigger: dateTriggerForPlatform(at),
        });
        const sm = Math.max(0, reg.reminder.snoozeMinutes);
        const mx = Math.max(0, reg.reminder.maxSnoozes);
        if (sm > 0 && mx > 0) {
          for (let snIdx = 1; snIdx <= mx; snIdx += 1) {
            const snTime = new Date(at.getTime() + snIdx * sm * 60 * 1000);
            if (snTime.getTime() <= Date.now()) continue;
            await n.scheduleNotificationAsync({
              identifier: `${id}-sn${snIdx}`,
              content: {
                title: `Still due: ${reg.name.trim() || "Dose"}`,
                body: `Follow-up ${snIdx}/${mx} · ${d}`,
                data: { regimenId: reg.id, occurrenceDate: d, snooze: snIdx },
              },
              trigger: dateTriggerForPlatform(snTime),
            });
          }
        }
      } catch {
        /* ignore quota / parse errors */
      }
    }
  }
}

export async function cancelAllRegimenReminders(): Promise<void> {
  const n = await getNotifications();
  if (!n) return;
  const all = await n.getAllScheduledNotificationsAsync();
  for (const item of all) {
    const id = item.identifier;
    if (typeof id === "string" && id.startsWith(PREFIX)) {
      await n.cancelScheduledNotificationAsync(id);
    }
  }
}

export async function cancelAllBoardPlanReminders(): Promise<void> {
  const n = await getNotifications();
  if (!n) return;
  const all = await n.getAllScheduledNotificationsAsync();
  for (const item of all) {
    const id = item.identifier;
    if (typeof id === "string" && id.startsWith(BOARD_PLAN_PREFIX)) {
      await n.cancelScheduledNotificationAsync(id);
    }
  }
}

const BOARD_PLAN_MAX_DAYS = 14;
const BOARD_PLAN_MAX_REQUESTS = 32;

/**
 * Local alerts for Plan board rows that have a time (Today schedule from linked board clusters).
 * Requires a time anchor in the cluster — untimed rows are not scheduled.
 */
export async function syncBoardPlanNotifications(input: {
  nodesByDate: Record<string, QuickNode[]>;
  entries: QuickEntry[];
  boardViewportByDate: Record<string, { w: number; h: number }>;
  data: Record<string, Medication[]>;
  regimens: Regimen[];
  healthLogs: HealthLogEntry[];
  supplies: SupplyItem[];
}): Promise<void> {
  const n = await getNotifications();
  if (!n) return;

  if (!getBridgePlanRemindersEnabled()) {
    await cancelAllBoardPlanReminders();
    return;
  }

  const all = await n.getAllScheduledNotificationsAsync();
  for (const item of all) {
    const id = item.identifier;
    if (typeof id === "string" && id.startsWith(BOARD_PLAN_PREFIX)) {
      await n.cancelScheduledNotificationAsync(id);
    }
  }

  const today = new Date().toISOString().split("T")[0];
  const linksByDate = buildLinksByDate(
    input.nodesByDate,
    LINK_SLOT_PX,
    input.boardViewportByDate,
  );

  type Cand = { at: Date; title: string; body: string; key: string };
  const cands: Cand[] = [];

  for (let i = 0; i < BOARD_PLAN_MAX_DAYS; i += 1) {
    const dayIso = addCalendarDays(today, i);
    const nodes = input.nodesByDate[dayIso] ?? [];
    if (nodes.length === 0) continue;
    const dayEntries = input.entries.filter((e) => e.date === dayIso);
    const slots = buildTodaySchedule({
      nodes,
      entries: dayEntries,
      meds: input.data[dayIso] ?? [],
      links: linksByDate[dayIso] ?? [],
      nowMinutes: null,
      isViewingToday: false,
      dayIso,
      regimens: input.regimens,
      healthLogs: input.healthLogs,
      supplies: input.supplies,
    });

    for (const s of slots) {
      if (s.source !== "board" || s.sortMinutes == null) continue;
      if (!isUsablePlanNotifyTitle(s.title)) continue;
      const at = localDateAtDayMinutes(dayIso, s.sortMinutes);
      if (at.getTime() <= Date.now()) continue;
      const safe = `${dayIso}-${s.id}`.replace(/[^a-zA-Z0-9._-]+/g, "_");
      const key = `${BOARD_PLAN_PREFIX}${safe}`;
      cands.push({
        at,
        title: s.title.trim().slice(0, 80),
        body: [s.timeLabel, dayIso].filter(Boolean).join(" · ").slice(0, 200),
        key: key.slice(0, 120),
      });
    }
  }

  cands.sort((a, b) => a.at.getTime() - b.at.getTime());
  const take = cands.slice(0, BOARD_PLAN_MAX_REQUESTS);
  for (const c of take) {
    try {
      await n.scheduleNotificationAsync({
        identifier: c.key,
        content: {
          title: c.title,
          body: c.body,
          data: { kind: "board_plan" },
        },
        trigger: dateTriggerForPlatform(c.at),
      });
    } catch {
      /* iOS 64 cap, bad id, etc. */
    }
  }
}
