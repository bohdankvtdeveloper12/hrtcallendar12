import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import {
  DeviceEventEmitter,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AppButton from "../components/AppButton";
import EditMedicationModal from "../components/EditMedicationModal";
import LiquidScreenBackground from "../components/LiquidScreenBackground";
import TabSceneSlide from "../components/TabSceneSlide";
import AppShellTabHeader from "../components/AppShellTabHeader";
import TodayPageHeader from "../components/TodayPageHeader";
import TodayScheduleTimeline from "../components/TodayScheduleTimeline";
import UnifiedTodayOverview from "../components/UnifiedTodayOverview";
import {
  type QuickBoardPayload,
  loadQuickBoard,
  quickBoardStorageKey,
  QUICK_BOARD_PERSISTED_EVENT,
  saveQuickBoard,
} from "../../lib/quickBoardStore";
import {
  boardsByDateFromFlatNodes,
  flattenNodesByDateFromBoards,
  mapNodeInAnySubById,
} from "../../lib/planSubBoards";
import {
  buildScheduleInsight,
  buildScheduleSections,
  buildTodaySchedule,
} from "../lib/todaySchedule";
import { completionStreak, weeklyAdherence } from "../lib/insights";
import { buildSmartScheduleBlock } from "../lib/smartScheduleAi";
import {
  computeBoardLinks,
  linkCanvasSizeForNodes,
  mergeScheduleBoardLinks,
} from "../lib/boardLinks";
import { BOARD_NODE_SIZE } from "../components/BoardNode";
import { usePalette } from "../hooks/usePalette";
import type { Medication } from "../store/pharmacyTypes";
import { usePharmacyStore } from "../store/usePharmacyStore";
import { useAuth } from "@/app/context/AuthContext";

/** Updates every minute when viewing today so “Earlier / Coming up” stays accurate. */
function useLiveMinutesForSchedule(selectedDate: string) {
  const [m, setM] = useState(() => freshMinutesForDate(selectedDate));
  useEffect(() => {
    setM(freshMinutesForDate(selectedDate));
    const id = setInterval(() => setM(freshMinutesForDate(selectedDate)), 60000);
    return () => clearInterval(id);
  }, [selectedDate]);
  return m;
}

function freshMinutesForDate(selectedDate: string): number {
  const today = new Date().toISOString().slice(0, 10);
  if (selectedDate !== today) {
    return 12 * 60;
  }
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
}

export default function SummaryTab() {
  const insets = useSafeAreaInsets();
  const { palette, isDark } = usePalette();
  const [editing, setEditing] = useState<{ date: string; med: Medication } | null>(
    null
  );
  const [quickPayload, setQuickPayload] = useState<QuickBoardPayload | null>(null);
  const {
    selectedDate,
    data,
    meds,
    toggle,
    updateMed,
    deleteMed,
    markAllForDay,
    preferences,
    regimens,
    healthLogs,
    supplies,
  } = usePharmacyStore();

  const { user } = useAuth();
  const boardStorageKey = useMemo(
    () => quickBoardStorageKey(user?.id ?? null),
    [user?.id],
  );

  useLayoutEffect(() => {
    setQuickPayload(null);
  }, [user?.id]);

  const dateLabel = useMemo(() => {
    const d = new Date(`${selectedDate}T12:00:00`);
    return d.toLocaleDateString(undefined, {
      weekday: "long",
      month: "long",
      day: "numeric",
    });
  }, [selectedDate]);

  const takenCount = meds.filter((m) => m.taken).length;

  const listForDay = useMemo(() => {
    if (!quickPayload) return [];
    return quickPayload.entries.filter((e) => e.date === selectedDate);
  }, [quickPayload, selectedDate]);

  const boardNodesForDate = useMemo(() => {
    if (!quickPayload?.nodesByDate) return [];
    return quickPayload.nodesByDate[selectedDate] ?? [];
  }, [quickPayload, selectedDate]);

  /** Same graph as Plan: inferred hull merged with last Plan viewport for this day */
  const boardLinksForDate = useMemo(() => {
    if (!boardNodesForDate.length) return [];
    const vp = quickPayload?.boardViewportByDate?.[selectedDate];
    const { w, h } = linkCanvasSizeForNodes(
      boardNodesForDate,
      BOARD_NODE_SIZE,
      vp ?? null,
    );
    const computed = computeBoardLinks(boardNodesForDate, BOARD_NODE_SIZE, w, h);
    const stored = quickPayload?.linksByDate?.[selectedDate] ?? [];
    return mergeScheduleBoardLinks(computed, stored);
  }, [
    boardNodesForDate,
    quickPayload?.boardViewportByDate,
    quickPayload?.linksByDate,
    selectedDate,
  ]);

  const liveNowMinutes = useLiveMinutesForSchedule(selectedDate);
  const isViewingToday = useMemo(
    () => selectedDate === new Date().toISOString().slice(0, 10),
    [selectedDate],
  );

  /** Short headline for the top chrome — full date lives in the hero below. */
  const screenHeaderTitle = useMemo(() => {
    if (isViewingToday) return "Today";
    try {
      return new Date(`${selectedDate}T12:00:00`).toLocaleDateString(undefined, {
        weekday: "short",
        month: "short",
        day: "numeric",
      });
    } catch {
      return "Plan";
    }
  }, [isViewingToday, selectedDate]);

  const userDisplayLine = useMemo(() => {
    if (!user) return undefined;
    const parts = [user.firstName?.trim(), user.lastName?.trim()].filter(Boolean);
    return parts.length ? parts.join(" ") : undefined;
  }, [user]);

  const scheduleSlots = useMemo(
    () =>
      buildTodaySchedule({
        nodes: boardNodesForDate,
        entries: listForDay,
        meds,
        links: boardLinksForDate,
        nowMinutes: liveNowMinutes,
        isViewingToday,
        dayIso: selectedDate,
        regimens,
        healthLogs,
        supplies,
      }),
    [
      boardNodesForDate,
      boardLinksForDate,
      listForDay,
      meds,
      liveNowMinutes,
      isViewingToday,
      selectedDate,
      regimens,
      healthLogs,
      supplies,
    ],
  );

  const scheduleSections = useMemo(
    () => buildScheduleSections(scheduleSlots, selectedDate, liveNowMinutes),
    [scheduleSlots, selectedDate, liveNowMinutes],
  );

  const scheduleInsight = useMemo(() => {
    return buildScheduleInsight(
      scheduleSlots,
      liveNowMinutes,
      selectedDate,
      meds,
    );
  }, [scheduleSlots, liveNowMinutes, selectedDate, meds]);

  const weekAdherence = useMemo(() => weeklyAdherence(data), [data]);
  const streakDays = useMemo(() => completionStreak(data), [data]);

  const dayHealthLogs = useMemo(
    () => healthLogs.filter((h) => h.date === selectedDate),
    [healthLogs, selectedDate],
  );

  const latestEnergy = useMemo(() => {
    const row = dayHealthLogs.find((h) => h.kind === "energy" && h.value != null);
    return row?.value;
  }, [dayHealthLogs]);

  const smartSchedule = useMemo(
    () =>
      buildSmartScheduleBlock({
        slots: scheduleSlots,
        insight: scheduleInsight,
        nodes: boardNodesForDate,
        links: boardLinksForDate,
        entries: listForDay,
        dayIso: selectedDate,
        isViewingToday,
        latestEnergy: latestEnergy ?? undefined,
        medTotal: meds.length,
        medTaken: takenCount,
        streakDays,
        meds,
      }),
    [
      scheduleSlots,
      scheduleInsight,
      boardNodesForDate,
      boardLinksForDate,
      listForDay,
      selectedDate,
      isViewingToday,
      latestEnergy,
      takenCount,
      streakDays,
      meds,
    ],
  );

  const handleToggleMed = useCallback(
    (id: string) => {
      toggle(id);
    },
    [toggle],
  );

  const handleToggleBoardNodeCheck = useCallback(
    (nodeIds: string[]) => {
      if (!quickPayload || nodeIds.length === 0) {
        return;
      }
      const b =
        quickPayload.boardsByDate &&
        Object.keys(quickPayload.boardsByDate).length > 0
          ? quickPayload.boardsByDate
          : boardsByDateFromFlatNodes(quickPayload.nodesByDate ?? {});
      const flat = quickPayload.nodesByDate[selectedDate] ?? [];
      const allOn = nodeIds.every(
        (id) =>
          flat.find((n) => String(n.id) === id)?.boardTodayChecked === true,
      );
      const nextVal = !allOn;
      let nextB = b;
      for (const nodeId of nodeIds) {
        nextB = mapNodeInAnySubById(
          nextB,
          selectedDate,
          nodeId,
          (n) => ({ ...n, boardTodayChecked: nextVal }),
        );
      }
      const nextPayload: QuickBoardPayload = {
        ...quickPayload,
        boardsByDate: nextB,
        nodesByDate: flattenNodesByDateFromBoards(nextB),
      };
      setQuickPayload(nextPayload);
      void saveQuickBoard(nextPayload, boardStorageKey).then(() => {
        DeviceEventEmitter.emit(QUICK_BOARD_PERSISTED_EVENT, {
          storageKey: boardStorageKey,
        });
      });
    },
    [quickPayload, selectedDate, boardStorageKey],
  );

  // Single load path: re-fetch when the calendar day or user scope changes (no double effect).
  useFocusEffect(
    useCallback(() => {
      void selectedDate;
      let cancelled = false;
      loadQuickBoard(boardStorageKey).then((p) => {
        if (!cancelled) setQuickPayload(p);
      });
      return () => {
        cancelled = true;
      };
    }, [boardStorageKey, selectedDate]),
  );

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener(
      QUICK_BOARD_PERSISTED_EVENT,
      (e: { storageKey?: string }) => {
        if (e?.storageKey !== boardStorageKey) return;
        void loadQuickBoard(boardStorageKey).then((p) => setQuickPayload(p));
      },
    );
    return () => sub.remove();
  }, [boardStorageKey]);

  return (
    <LiquidScreenBackground>
      <TabSceneSlide>
      <View style={styles.root}>
        <ScrollView
          contentContainerStyle={[
            styles.content,
            {
              paddingHorizontal: palette.layout.tabScreenPadH,
              paddingTop: insets.top + palette.layout.tabScreenPadTopExtra,
              paddingBottom: insets.bottom + 100,
              gap: 2,
            },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          removeClippedSubviews={Platform.OS === "android"}
        >
          <AppShellTabHeader
            paddingTop={0}
            subtitle="Doses, timeline, and your rhythm for this day"
          />
          <TodayPageHeader
            headline={screenHeaderTitle}
            calendarLine={dateLabel}
            userLine={userDisplayLine}
            isViewingToday={isViewingToday}
          />

          <UnifiedTodayOverview
            medTotal={meds.length}
            medTaken={takenCount}
            completionStreakDays={streakDays}
            weekAdherencePct={weekAdherence.pct}
            weekScheduled={weekAdherence.scheduled}
            reduceMotion={preferences.reduceMotion === true}
          />

          <TodayScheduleTimeline
            sections={scheduleSections}
            allScheduleSlots={scheduleSlots}
            totalSlots={scheduleSlots.length}
            selectedDate={selectedDate}
            smartSchedule={smartSchedule}
            showSmartIntro={false}
            onToggleBoardNodeCheck={handleToggleBoardNodeCheck}
            reduceMotion={preferences.reduceMotion === true}
            medications={meds}
            onToggleMed={handleToggleMed}
            onEditMed={(id) => {
              const med = meds.find((m) => m.id === id);
              if (med) setEditing({ date: selectedDate, med });
            }}
          />

          {meds.length > 0 ? (
            <View
              style={[
                styles.bulkCard,
                {
                  borderColor: palette.outline.soft,
                  backgroundColor: isDark ? "rgba(255,255,255,0.04)" : "rgba(255,250,252,0.95)",
                },
              ]}
            >
              <View style={styles.bulkRow}>
                <AppButton
                  title="Mark all done"
                  variant="secondary"
                  onPress={() => markAllForDay(selectedDate, true)}
                  style={styles.bulkFlex}
                />
                <AppButton
                  title="Reset all"
                  variant="ghost"
                  onPress={() => markAllForDay(selectedDate, false)}
                  style={styles.bulkFlex}
                />
              </View>
            </View>
          ) : null}
        </ScrollView>

        <EditMedicationModal
          visible={editing != null}
          med={editing?.med ?? null}
          date={editing?.date ?? ""}
          onClose={() => setEditing(null)}
          onSave={(id, patch) => {
            if (!editing) return;
            updateMed(editing.date, id, patch);
          }}
          onDelete={(id) => {
            if (!editing) return;
            deleteMed(editing.date, id);
          }}
        />
      </View>
      </TabSceneSlide>
    </LiquidScreenBackground>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: {},
  bulkCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    marginTop: 4,
    marginBottom: 6,
  },
  bulkRow: { flexDirection: "row", gap: 10 },
  bulkFlex: { flex: 1 },
});
