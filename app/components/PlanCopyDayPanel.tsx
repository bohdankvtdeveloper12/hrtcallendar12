import { MaterialIcons } from "@expo/vector-icons";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import BoardDatePicker from "./BoardDatePicker";
import AppButton from "./AppButton";
import { addDaysIso, isDuplicateSlot } from "../lib/scheduleHelpers";
import { withAlpha } from "../styles/designTokens";
import type { CopyDayStrategy } from "../lib/copyDaySchedule";
import { validateCopyPlan } from "../lib/copyDaySchedule";
import { formatBoardDateReadable } from "../lib/boardDateYmd";
import { usePalette } from "../hooks/usePalette";
import { useAuth } from "../context/AuthContext";
import { persistBoardDayCopyThroughStorage } from "../lib/boardDayCopy";
import { runBoardPlanCopy } from "../lib/boardPlanBridge";
import { parseTimeMinutes, usePharmacy } from "../store/PharmacyContext";
import type { Medication } from "../store/pharmacyTypes";
import { quickBoardStorageKey } from "../../lib/quickBoardStore";

type StrategyTab = "single" | "daily" | "weekdays" | "interval";

const WD_LABELS = ["S", "M", "T", "W", "T", "F", "S"];

function defaultWeekdayMask(): boolean[] {
  return [false, true, true, true, true, true, false];
}

function sortMedsByTime(list: Medication[]): Medication[] {
  return [...list].sort(
    (a, b) => parseTimeMinutes(a.time) - parseTimeMinutes(b.time),
  );
}

function estimateCopyImpact(
  sourceList: Medication[],
  targetDates: string[],
  data: Record<string, Medication[]>,
  replace: boolean,
): { add: number; skip: number } {
  let add = 0;
  let skip = 0;
  for (const td of targetDates) {
    let list = [...(data[td] || [])];
    if (replace) list = list.filter((m) => m.regimenId);
    const working = [...list];
    for (const m of sourceList) {
      if (isDuplicateSlot(working, m.name, m.time)) {
        skip += 1;
      } else {
        add += 1;
        working.push({ ...m, id: `preview-${td}-${add}` });
      }
    }
  }
  return { add, skip };
}

export default function PlanCopyDayPanel({ sourceDate }: { sourceDate: string }) {
  const insets = useSafeAreaInsets();
  const { palette } = usePalette();
  const { token, user, signOut } = useAuth();
  const { copyDaySchedule, data } = usePharmacy();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<StrategyTab>("single");
  const [singleTarget, setSingleTarget] = useState(() =>
    addDaysIso(sourceDate, 1),
  );
  const [endDate, setEndDate] = useState(() => addDaysIso(sourceDate, 7));
  const [weekdayOn, setWeekdayOn] = useState(defaultWeekdayMask);
  const [intervalWeeks, setIntervalWeeks] = useState("1");
  const [replaceTargetDay, setReplaceTargetDay] = useState(false);
  /** Duplicate Plan Board nodes, positions, viewports, and journal rows for this date */
  const [includeBoard, setIncludeBoard] = useState(true);
  const [doneBanner, setDoneBanner] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setSingleTarget(addDaysIso(sourceDate, 1));
    setEndDate(addDaysIso(sourceDate, 14));
    setDoneBanner(null);
  }, [sourceDate, open]);

  const sourceList = data[sourceDate] || [];
  const sourceSorted = useMemo(() => sortMedsByTime(sourceList), [sourceList]);
  const sourceCount = sourceSorted.length;

  const weekdayNums = useMemo(
    () => weekdayOn.map((on, i) => (on ? i : -1)).filter((x) => x >= 0),
    [weekdayOn],
  );

  const buildStrategy = useCallback((): CopyDayStrategy => {
    if (tab === "single") {
      return { type: "single", targetDate: singleTarget.trim() };
    }
    if (tab === "daily") {
      return { type: "daily_through", endDate: endDate.trim() };
    }
    if (tab === "weekdays") {
      return {
        type: "weekdays_through",
        endDate: endDate.trim(),
        weekdays: weekdayNums,
      };
    }
    const n = Math.max(1, Math.min(52, parseInt(intervalWeeks, 10) || 1));
    return {
      type: "every_n_weeks",
      intervalWeeks: n,
      weekdays: weekdayNums,
      endDate: endDate.trim(),
    };
  }, [tab, singleTarget, endDate, weekdayNums, intervalWeeks]);

  const copyOptions = useMemo(
    () => ({
      strategy: buildStrategy(),
      excludeSource: true as const,
      replaceTargetDay,
    }),
    [buildStrategy, replaceTargetDay],
  );

  const validation = useMemo(
    () => validateCopyPlan(sourceDate, copyOptions),
    [sourceDate, copyOptions],
  );

  const impact = useMemo(() => {
    if (!validation.ok || sourceCount === 0) {
      return { add: 0, skip: 0 };
    }
    return estimateCopyImpact(
      sourceSorted,
      validation.targetDates,
      data,
      replaceTargetDay,
    );
  }, [
    validation,
    sourceCount,
    sourceSorted,
    data,
    replaceTargetDay,
  ]);

  const previewDates = validation.ok ? validation.targetDates : [];
  const previewShown = previewDates.slice(0, 6);
  const previewRest = Math.max(0, previewDates.length - previewShown.length);

  const applyPreset = useCallback(
    (kind: "tomorrow" | "week" | "month") => {
      if (kind === "tomorrow") {
        setTab("single");
        setSingleTarget(addDaysIso(sourceDate, 1));
      } else if (kind === "week") {
        setTab("daily");
        setEndDate(addDaysIso(sourceDate, 7));
      } else {
        setTab("daily");
        setEndDate(addDaysIso(sourceDate, 30));
      }
    },
    [sourceDate],
  );

  const onApply = useCallback(async () => {
    setDoneBanner(null);
    if (!validation.ok) {
      Alert.alert("Check dates", validation.message);
      return;
    }
    if (sourceCount === 0 && !includeBoard) {
      Alert.alert(
        "Nothing to copy",
        "Add doses on this day, or turn on “Include Plan board” to copy your Board (nodes, links, pins).",
      );
      return;
    }

    const parts: string[] = [];

    if (sourceCount > 0) {
      const r = copyDaySchedule(sourceDate, copyOptions);
      if (r.dosesAdded === 0 && r.dosesSkipped > 0 && !includeBoard) {
        const msg = `All ${r.dosesSkipped} dose slots already existed on the target days. Try “Replace one-off doses”, pick different days, or include the Plan board.`;
        setDoneBanner(msg);
        if (Platform.OS !== "web") {
          Alert.alert("Nothing new added", msg);
        }
        return;
      }
      if (r.dosesAdded === 0 && r.dosesSkipped > 0) {
        parts.push(
          `Doses: ${r.dosesSkipped} skipped (duplicate name + time).`,
        );
      } else {
        parts.push(
          `Doses: added ${r.dosesAdded} across ${r.targetDates} day${r.targetDates === 1 ? "" : "s"}${r.dosesSkipped ? ` (${r.dosesSkipped} skipped)` : ""}.`,
        );
      }
    }

    if (includeBoard) {
      const storageKey = quickBoardStorageKey(user?.id ?? null);
      const br = runBoardPlanCopy({
        fromDate: sourceDate,
        targetDates: validation.targetDates,
        replaceTarget: replaceTargetDay,
      });
      try {
        if (br.ok) {
          if (br.stats.nodesAdded > 0 || br.stats.entriesAdded > 0) {
            parts.push(
              `Board: ${br.stats.nodesAdded} node${br.stats.nodesAdded === 1 ? "" : "s"}, ${br.stats.entriesAdded} journal row${br.stats.entriesAdded === 1 ? "" : "s"} (positions & links preserved per day).`,
            );
          } else {
            parts.push(
              "Board: no nodes or rows for this date — nothing to copy.",
            );
          }
        } else {
          const st = await persistBoardDayCopyThroughStorage(
            storageKey,
            token ?? null,
            sourceDate,
            validation.targetDates,
            replaceTargetDay,
            signOut,
          );
          if (st.nodesAdded > 0 || st.entriesAdded > 0) {
            parts.push(
              `Board: ${st.nodesAdded} nodes, ${st.entriesAdded} journal rows saved. Open the Board tab to load the latest canvas.`,
            );
          } else {
            parts.push(
              "Board: no nodes or rows for this date — nothing to copy.",
            );
          }
        }
      } catch {
        parts.push("Board: save failed — try again from the Board tab.");
      }
    }

    const line = parts.join(" ");
    setDoneBanner(line);
    if (Platform.OS !== "web") {
      Alert.alert("Copy complete", line);
    }
  }, [
    sourceCount,
    validation,
    copyDaySchedule,
    sourceDate,
    copyOptions,
    includeBoard,
    token,
    user?.id,
    signOut,
  ]);

  const toggleWd = useCallback((i: number) => {
    setWeekdayOn((prev) => {
      const next = [...prev];
      next[i] = !next[i];
      return next;
    });
  }, []);

  const sourceReadable = formatBoardDateReadable(sourceDate);
  const dayAfter = addDaysIso(sourceDate, 1);

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel="Copy this day to other days or a date range"
        style={({ pressed }) => [
          styles.triggerCta,
          {
            backgroundColor: palette.accent.pink,
            opacity: pressed ? 0.9 : 1,
          },
          palette.shadowSoft,
        ]}
      >
        <View
          style={[
            styles.triggerCtaIconCircle,
            { backgroundColor: withAlpha("#FFFFFF", 0.2) },
          ]}
        >
          <MaterialIcons name="copy-all" size={24} color="#FFFFFF" />
        </View>
        <View style={styles.triggerTextCol}>
          <Text style={styles.triggerCtaTitle}>Copy to other days</Text>
          <Text style={styles.triggerCtaSub} numberOfLines={2}>
            Reuse this day on more dates or a week/month
          </Text>
        </View>
        <MaterialIcons name="chevron-right" size={22} color="#FFFFFF" />
      </Pressable>

      <Modal
        visible={open}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setOpen(false)}
      >
        <KeyboardAvoidingView
          style={[styles.modalRoot, { backgroundColor: palette.bg.screen }]}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View
            style={[
              styles.modalHeader,
              {
                paddingTop: Math.max(insets.top, 12),
                borderBottomColor: palette.outline.soft,
              },
            ]}
          >
            <Pressable
              onPress={() => setOpen(false)}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Close"
            >
              <Text style={[styles.headerBtn, { color: palette.accent.pink }]}>
                Close
              </Text>
            </Pressable>
            <Text style={[styles.headerTitle, { color: palette.ink }]}>
              Copy schedule
            </Text>
            <View style={{ width: 56 }} />
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={{
              paddingHorizontal: palette.layout.boardStackH,
              paddingBottom: insets.bottom + 28,
            }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Text style={[styles.lead, { color: palette.inkMuted }]}>
              Paste this day to one date or a range. Optional Plan board
              copy is below.
            </Text>

            <View
              style={[
                styles.sourceCard,
                {
                  backgroundColor: palette.surface.white,
                  borderColor: palette.outline.soft,
                },
                palette.shadowSoft,
              ]}
            >
              <Text style={[styles.sourceLabel, { color: palette.inkMuted }]}>
                From
              </Text>
              <Text style={[styles.sourceDate, { color: palette.ink }]}>
                {sourceReadable}
              </Text>
              <Text style={[styles.sourceSummary, { color: palette.inkMuted }]}>
                {sourceCount === 0
                  ? "No med times — use “Include board” to copy the canvas, or add doses for this day."
                  : `${sourceCount} med time${sourceCount === 1 ? "" : "s"} to repeat`}
              </Text>
            </View>

            <Text style={[styles.sectionTitle, { color: palette.ink }]}>
              Start from
            </Text>
            <View style={styles.presetRow}>
              {(
                [
                  ["tomorrow", "Tomorrow", "today"] as const,
                  ["week", "7 days", "date-range"] as const,
                  ["month", "30 days", "calendar-month"] as const,
                ]
              ).map(([key, label, icon]) => (
                <Pressable
                  key={key}
                  onPress={() => applyPreset(key)}
                  style={({ pressed }) => [
                    styles.presetChip,
                    {
                      borderColor: palette.outline.soft,
                      backgroundColor: palette.surface.white,
                      opacity: pressed ? 0.9 : 1,
                    },
                  ]}
                >
                  <MaterialIcons
                    name={icon}
                    size={16}
                    color={palette.accent.pinkDark}
                  />
                  <Text
                    style={[styles.presetChipTxt, { color: palette.ink }]}
                    numberOfLines={2}
                  >
                    {label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={[styles.sectionTitle, { color: palette.ink }]}>
              How to repeat
            </Text>
            <View style={styles.modeList}>
              {(
                [
                  ["single", "One other day", "event"] as const,
                  ["daily", "Each day in range", "date-range"] as const,
                  ["weekdays", "Chosen weekdays", "today"] as const,
                  ["interval", "Every N weeks", "repeat"] as const,
                ]
              ).map(([id, label, icon]) => (
                <Pressable
                  key={id}
                  onPress={() => setTab(id)}
                  style={[
                    styles.modeRow,
                    {
                      borderColor:
                        tab === id ? palette.accent.pink : palette.outline.soft,
                      backgroundColor:
                        tab === id ? palette.surface.pinkSoft : palette.surface.white,
                    },
                  ]}
                >
                  <MaterialIcons
                    name={icon}
                    size={20}
                    color={tab === id ? palette.accent.pinkDark : palette.inkMuted}
                  />
                  <Text
                    style={[
                      styles.modeRowTxt,
                      {
                        color: tab === id ? palette.accent.pinkDark : palette.ink,
                      },
                    ]}
                  >
                    {label}
                  </Text>
                  {tab === id ? (
                    <MaterialIcons
                      name="check-circle"
                      size={20}
                      color={palette.accent.pinkDark}
                    />
                  ) : null}
                </Pressable>
              ))}
            </View>

            {tab === "single" ? (
              <View style={styles.block}>
                <Text style={[styles.fieldLbl, { color: palette.inkMuted }]}>
                  Date
                </Text>
                <BoardDatePicker
                  valueYmd={singleTarget}
                  onChangeYmd={setSingleTarget}
                />
              </View>
            ) : null}

            {(tab === "daily" || tab === "weekdays" || tab === "interval") && (
              <View style={styles.block}>
                <Text style={[styles.fieldLbl, { color: palette.inkMuted }]}>
                  {tab === "daily"
                    ? `Through (from ${formatBoardDateReadable(dayAfter)})`
                    : "Through last day"}
                </Text>
                <BoardDatePicker valueYmd={endDate} onChangeYmd={setEndDate} />
              </View>
            )}

            {(tab === "weekdays" || tab === "interval") && (
              <View style={styles.block}>
                <Text style={[styles.fieldLbl, { color: palette.inkMuted }]}>
                  Weekdays
                </Text>
                <View style={styles.wdRow}>
                  {WD_LABELS.map((label, i) => (
                    <Pressable
                      key={String(i)}
                      onPress={() => toggleWd(i)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: weekdayOn[i] }}
                      style={[
                        styles.wdChip,
                        {
                          borderColor: palette.outline.soft,
                          backgroundColor: weekdayOn[i]
                            ? palette.surface.pinkSoft
                            : palette.surface.white,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.wdChipTxt,
                          {
                            color: weekdayOn[i]
                              ? palette.accent.pinkDark
                              : palette.inkMuted,
                            fontWeight: weekdayOn[i] ? "900" : "700",
                          },
                        ]}
                      >
                        {label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            )}

            {tab === "interval" && (
              <View style={styles.block}>
                <Text style={[styles.fieldLbl, { color: palette.inkMuted }]}>
                  Every how many weeks (1 = weekly)
                </Text>
                <TextInput
                  value={intervalWeeks}
                  onChangeText={(t) => setIntervalWeeks(t.replace(/[^\d]/g, ""))}
                  keyboardType="number-pad"
                  placeholder="1"
                  placeholderTextColor={palette.inkFaint}
                  style={[
                    styles.numInput,
                    {
                      borderColor: palette.outline.soft,
                      color: palette.ink,
                      backgroundColor: palette.surface.white,
                    },
                  ]}
                />
              </View>
            )}

            <View style={styles.switchBlock}>
              <View style={styles.switchRow}>
                <Text style={[styles.switchLbl, { color: palette.ink }]}>
                  Copy Plan board too
                </Text>
                <Switch
                  value={includeBoard}
                  onValueChange={setIncludeBoard}
                  trackColor={{
                    false: palette.outline.soft,
                    true: palette.accent.pink,
                  }}
                />
              </View>
              <Text style={[styles.switchHint, { color: palette.inkMuted }]}>
                Bubbles and layout for each target day. Off = meds only.
              </Text>
            </View>

            <View style={styles.switchBlock}>
              <View style={styles.switchRow}>
                <Text style={[styles.switchLbl, { color: palette.ink }]}>
                  Clear targets first
                </Text>
                <Switch
                  value={replaceTargetDay}
                  onValueChange={setReplaceTargetDay}
                  trackColor={{
                    false: palette.outline.soft,
                    true: palette.accent.pink,
                  }}
                />
              </View>
              <Text style={[styles.switchHint, { color: palette.inkMuted }]}>
                Removes one-offs and board rows on those days before pasting;
                scheduled regimen doses stay.
              </Text>
            </View>

            <View
              style={[
                styles.previewBox,
                {
                  borderColor: validation.ok
                    ? palette.accent.mint
                    : palette.outline.soft,
                  backgroundColor: validation.ok
                    ? withAlpha(palette.accent.mint, 0.14)
                    : palette.surface.cream,
                },
              ]}
            >
              <Text style={[styles.previewTitle, { color: palette.ink }]}>
                Preview
              </Text>
              {!validation.ok ? (
                <Text style={[styles.previewErr, { color: palette.ink }]}>
                  {validation.message}
                </Text>
              ) : (
                <>
                  <Text style={[styles.previewLine, { color: palette.ink }]}>
                    {previewDates.length} target day
                    {previewDates.length === 1 ? "" : "s"}
                    {sourceCount > 0 && impact.add > 0
                      ? ` · ~${impact.add} new dose${impact.add === 1 ? "" : "s"}`
                      : ""}
                    {sourceCount > 0 && impact.skip > 0
                      ? ` · ~${impact.skip} would skip (duplicate slot)`
                      : ""}
                    {includeBoard ? " · includes board" : ""}
                  </Text>
                  {previewShown.length > 0 ? (
                    <Text style={[styles.previewDates, { color: palette.inkMuted }]}>
                      {previewShown.map((d) => formatBoardDateReadable(d)).join(" · ")}
                      {previewRest > 0 ? ` · +${previewRest} more` : ""}
                    </Text>
                  ) : null}
                </>
              )}
            </View>

            {doneBanner ? (
              <View
                style={[
                  styles.doneBox,
                  { borderColor: palette.outline.soft },
                ]}
              >
                <MaterialIcons
                  name="info-outline"
                  size={18}
                  color={palette.ink}
                />
                <Text style={[styles.doneTxt, { color: palette.ink }]}>
                  {doneBanner}
                </Text>
              </View>
            ) : null}

            <AppButton
              title={
                !validation.ok
                  ? "Fix dates above"
                  : sourceCount === 0 && !includeBoard
                    ? "Nothing to copy"
                    : "Copy to selected days"
              }
              onPress={() => {
                void onApply();
              }}
              disabled={!validation.ok || (sourceCount === 0 && !includeBoard)}
              variant="primary"
              style={styles.applyBtn}
            />
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  triggerCta: {
    minHeight: 60,
    marginBottom: 4,
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  triggerCtaIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  triggerTextCol: { flex: 1, minWidth: 0 },
  triggerCtaTitle: { fontSize: 17, fontWeight: "900", color: "#FFFFFF" },
  triggerCtaSub: {
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 18,
    marginTop: 2,
    color: "rgba(255,255,255,0.9)",
  },
  modalRoot: { flex: 1 },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerBtn: { fontSize: 17, fontWeight: "700" },
  headerTitle: { fontSize: 17, fontWeight: "800" },
  scroll: { flex: 1 },
  lead: {
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20,
    marginBottom: 16,
    marginTop: 4,
  },
  sourceCard: {
    padding: 16,
    marginBottom: 18,
    borderRadius: 16,
    borderWidth: 1,
  },
  sourceLabel: {
    fontSize: 11,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  sourceDate: { fontSize: 20, fontWeight: "900", marginTop: 4 },
  sourceSummary: { marginTop: 10, fontSize: 14, fontWeight: "600", lineHeight: 20 },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "900",
    marginBottom: 10,
    marginTop: 4,
  },
  presetRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 4 },
  presetChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    flex: 1,
    minWidth: "30%",
    maxWidth: "100%",
  },
  presetChipTxt: { fontSize: 12, fontWeight: "800", flex: 1 },
  modeList: { gap: 8, marginBottom: 14 },
  modeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  modeRowTxt: { flex: 1, fontSize: 15, fontWeight: "800" },
  block: { marginBottom: 14 },
  fieldLbl: {
    fontSize: 11,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  wdRow: {
    flexDirection: "row",
    flexWrap: "nowrap",
    justifyContent: "space-between",
    gap: 4,
  },
  wdChip: {
    flex: 1,
    minWidth: 28,
    maxWidth: 44,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  wdChipTxt: { fontSize: 12 },
  numInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    fontWeight: "700",
    maxWidth: 120,
  },
  switchBlock: { marginBottom: 14 },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  switchLbl: { flex: 1, fontSize: 14, fontWeight: "800" },
  switchHint: { fontSize: 12, fontWeight: "600", lineHeight: 17, marginTop: 6 },
  previewBox: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
  },
  previewTitle: { fontSize: 13, fontWeight: "900", marginBottom: 6 },
  previewErr: { fontSize: 14, fontWeight: "700", lineHeight: 20 },
  previewLine: { fontSize: 14, fontWeight: "700", lineHeight: 20 },
  previewDates: { fontSize: 12, fontWeight: "600", lineHeight: 18, marginTop: 6 },
  doneBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 12,
  },
  doneTxt: { flex: 1, fontSize: 14, fontWeight: "700", lineHeight: 20 },
  applyBtn: { marginTop: 4 },
});
