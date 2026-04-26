import { MaterialIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";

import type { AppTheme } from "../styles/designTokens";
import { boardGlyphHex } from "../styles/boardGlyphPalette";
import { ScheduleRowLucideIcon } from "../lib/boardTypeLucideGlyph";
import { socialBrandHex } from "../lib/socialPlatformBrandIcon";
import { useAppTypography } from "../hooks/useAppTypography";
import { usePalette } from "../hooks/usePalette";
import type {
  ScheduleRowOrigin,
  ScheduleSection,
  TodayScheduleSlot,
} from "../lib/todaySchedule";
import {
  formatMinutesLabel,
  scheduleRowOmitsLeadIcon,
  shouldSuppressScheduleStripHeadline,
} from "../lib/todaySchedule";
import type { Medication } from "../store/pharmacyTypes";
import type { SmartScheduleBlock } from "../lib/smartScheduleAi";

type Props = {
  sections: ScheduleSection[];
  /** Full flat list (same as Today tab source) for headline deduplication. */
  allScheduleSlots: TodayScheduleSlot[];
  /** Total rows (for empty state) */
  totalSlots: number;
  /** YYYY-MM-DD being viewed */
  selectedDate: string;
  /** One merged headline + optional subline + closing note */
  smartSchedule: SmartScheduleBlock;
  reduceMotion?: boolean;
  /** Resolves linked composite rows → dose toggles */
  medications?: Medication[];
  onToggleMed?: (medicationId: string) => void;
  onEditMed?: (medicationId: string) => void;
  /**
   * Toggle `boardTodayChecked` for one or more Plan bubbles that share a Today row
   * (linked cluster: all on → all off, otherwise all on).
   */
  onToggleBoardNodeCheck?: (nodeIds: string[]) => void;
  /**
   * When false, unified “Day schedule” header + meta; legacy intro block when true.
   */
  showSmartIntro?: boolean;
};

function originChipLabel(slot: TodayScheduleSlot): string {
  switch (slot.rowOrigin) {
    case "pharmacy":
      return "Plan";
    case "journal":
      return slot.journalFromBoard ? "Board + list" : "List";
    case "health":
      return "Log";
    case "supply":
      return "Supplies";
    case "board":
    default:
      return slot.linkedMedIds?.length ? "Board + Plan" : "Board";
  }
}

function originChipColors(
  origin: ScheduleRowOrigin,
  p: AppTheme,
): { bg: string; border: string; text: string } {
  const key =
    origin === "pharmacy" ||
    origin === "board" ||
    origin === "health" ||
    origin === "supply" ||
    origin === "journal"
      ? origin
      : "journal";
  return p.hrt.timelineOrigin[key];
}

/** One muted line — board rows use title + chip only (no duplicate link/bubble counts). */
function scheduleContextCaption(slot: TodayScheduleSlot): string | null {
  if (slot.rowOrigin === "board") {
    return null;
  }
  if (slot.rowOrigin === "pharmacy") {
    if (slot.sortMinutes == null) {
      return "Anytime dose";
    }
    return null;
  }
  if (slot.rowOrigin === "journal") {
    return slot.journalFromBoard ? "Board" : "List";
  }
  return null;
}

function tintFor(slot: TodayScheduleSlot, p: AppTheme, isDark: boolean): string {
  const overdue = isDark ? "#F0A8B0" : "#D87888";
  if (
    slot.source === "board" &&
    slot.slotKind === "step" &&
    slot.linkedMedIds?.length
  ) {
    if (slot.overdue) return overdue;
    if (slot.done) return p.accent.mint;
    if (slot.boardRoutineHasStepLabel) return boardGlyphHex("task", isDark);
    return boardGlyphHex("step", isDark);
  }
  if (slot.source === "board" && slot.boardCheckMemberNodeIds && slot.done) {
    return p.accent.mint;
  }
  if (slot.linkedMedIds?.length) {
    if (slot.overdue) return overdue;
    return slot.done ? p.accent.mint : p.hrt.rhythm.doseAccent;
  }
  if (slot.source === "med") {
    if (slot.overdue) return overdue;
    return slot.done ? p.accent.mint : p.hrt.rhythm.doseAccent;
  }
  switch (slot.slotKind) {
    case "time":
      return p.hrt.rhythm.timeAnchor;
    case "step":
      return boardGlyphHex("step", isDark);
    case "meal":
      return boardGlyphHex("meal", isDark);
    case "hydration":
      return boardGlyphHex("hydration", isDark);
    case "exercise":
      return boardGlyphHex("exercise", isDark);
    case "break":
      return boardGlyphHex("break", isDark);
    case "reminder":
      return boardGlyphHex("reminder", isDark);
    case "resource":
      return boardGlyphHex("resource", isDark);
    case "sleep":
      return boardGlyphHex("sleep", isDark);
    case "errand":
      return boardGlyphHex("errand", isDark);
    case "place":
      return boardGlyphHex("place", isDark);
    case "pickDate":
      return boardGlyphHex("pickDate", isDark);
    case "hair":
      return boardGlyphHex("hair", isDark);
    case "call":
      return boardGlyphHex("call", isDark);
    case "transit":
      return boardGlyphHex("transit", isDark);
    case "memo":
      return boardGlyphHex("memo", isDark);
    case "social": {
      const br = socialBrandHex(slot.socialPlatform, isDark);
      if (br) return br;
      return boardGlyphHex("social", isDark);
    }
    case "dysphoria":
      return boardGlyphHex("dysphoria", isDark);
    case "emoji":
      return boardGlyphHex("emoji", isDark);
    case "task":
      return boardGlyphHex("task", isDark);
    case "health_log":
      return p.accent.mint;
    case "supply_alert":
      return isDark ? "#FBBF24" : "#D97706";
    default:
      return p.inkMuted;
  }
}

function NowDivider({
  label,
  palette,
  styles,
}: {
  label: string;
  palette: AppTheme;
  styles: ReturnType<typeof makeTimelineStyles>;
}) {
  return (
    <View style={styles.nowRowInTable}>
      <View style={styles.nowLine} />
      <View style={styles.nowPill}>
        <MaterialIcons name="schedule" size={14} color={palette.accent.pinkDark} />
        <Text style={styles.nowTxt}>Now {label}</Text>
      </View>
      <View style={styles.nowLine} />
    </View>
  );
}

function ScheduleTableHeader({
  typo,
  palette,
  styles,
  richLayout,
}: {
  typo: ReturnType<typeof useAppTypography>;
  palette: AppTheme;
  styles: ReturnType<typeof makeTimelineStyles>;
  richLayout: boolean;
}) {
  return (
    <View style={[styles.tableHeaderRow, { borderBottomColor: palette.glass.stroke }]}>
      <Text
        style={[
          styles.tableHeaderLabel,
          styles.tableHeaderTime,
          { fontSize: Math.round(11 * typo.scale), color: palette.hrt.clinical.ink },
        ]}
      >
        Time
      </Text>
      <View style={styles.tableHeaderIconGap} />
      <Text
        style={[
          styles.tableHeaderLabel,
          styles.tableHeaderActivity,
          { fontSize: Math.round(11 * typo.scale), color: palette.hrt.clinical.ink },
        ]}
      >
        Activity
      </Text>
      <View
        style={[
          styles.tableHeaderDoneWrap,
          richLayout && styles.tableHeaderDoneWrapRich,
        ]}
      >
        <Text
          style={[
            styles.tableHeaderLabel,
            styles.tableHeaderDoneTxt,
            { fontSize: Math.round(11 * typo.scale), color: palette.hrt.clinical.ink },
          ]}
        >
          {richLayout ? "Mark doses" : "Done"}
        </Text>
      </View>
    </View>
  );
}

function ScheduleRow({
  slot,
  typo,
  palette,
  styles,
  medications,
  onToggleMed,
  onEditMed,
  onToggleBoardNodeCheck,
  richLayout,
  isDark,
  medDoseColor,
  tableMode,
}: {
  slot: TodayScheduleSlot;
  typo: ReturnType<typeof useAppTypography>;
  palette: AppTheme;
  styles: ReturnType<typeof makeTimelineStyles>;
  medications?: Medication[];
  onToggleMed?: (id: string) => void;
  onEditMed?: (id: string) => void;
  onToggleBoardNodeCheck?: (nodeIds: string[]) => void;
  richLayout: boolean;
  isDark: boolean;
  medDoseColor: string;
  tableMode?: boolean;
}) {
  const color = tintFor(slot, palette, isDark);
  const isMed = slot.source === "med";
  const medId = isMed ? slot.id.replace(/^med-/, "") : null;
  const linkedIds = slot.linkedMedIds;
  const hasLinkedMeds = Boolean(
    linkedIds?.length && medications?.length && onToggleMed,
  );

  const canEditMed =
    (isMed && medId && onEditMed) ||
    (hasLinkedMeds && linkedIds?.[0] && onEditMed);

  const chip = originChipColors(slot.rowOrigin, palette);
  const contextLine = richLayout ? scheduleContextCaption(slot) : null;
  const isBoardRow = slot.source === "board";
  const omitLeadIcon = scheduleRowOmitsLeadIcon(slot);

  return (
    <View style={[styles.row, tableMode && styles.rowTable]}>
      <View style={styles.timeCol}>
        <Text
          style={[
            styles.timeTxt,
            slot.sortMinutes == null && styles.timeDot,
            { fontSize: Math.round(12 * typo.scale) },
          ]}
        >
          {slot.timeLabel}
        </Text>
      </View>
      {omitLeadIcon ? null : (
        <View style={styles.iconCol}>
          <ScheduleRowLucideIcon
            slot={slot}
            size={22}
            color={color}
            medDoseColor={medDoseColor}
            isDark={isDark}
          />
        </View>
      )}
      <Pressable
        style={[styles.bodyCol, tableMode && styles.bodyColTable]}
        disabled={!canEditMed}
        onPress={() => {
          if (hasLinkedMeds && onEditMed && linkedIds?.[0]) {
            onEditMed(linkedIds[0]);
          } else if (medId && onEditMed) {
            onEditMed(medId);
          }
        }}
        accessibilityRole={canEditMed ? "button" : undefined}
        accessibilityLabel={
          isMed ? `Edit ${slot.title}` : hasLinkedMeds ? "Edit first linked dose" : undefined
        }
      >
        <Text
          style={[
            styles.title,
            { fontSize: Math.round(15 * typo.scale) },
            (isMed ||
              hasLinkedMeds ||
              (isBoardRow && slot.boardCheckMemberNodeIds)) &&
              slot.done &&
              styles.titleDone,
            slot.overdue && styles.titleOverdue,
            slot.scheduleEmphasis === "support" && styles.titleSupport,
            isBoardRow && styles.titleBoardWrap,
            tableMode && !isBoardRow && styles.titleTableCompact,
          ]}
          {...(isBoardRow ? {} : { numberOfLines: 2 })}
        >
          {slot.title}
        </Text>
        {richLayout ? (
          <View
            style={[
              styles.originChip,
              { backgroundColor: chip.bg, borderColor: chip.border },
            ]}
          >
            <Text
              style={[
                styles.originChipTxt,
                { fontSize: Math.round(10 * typo.scale), color: chip.text },
              ]}
              numberOfLines={1}
            >
              {originChipLabel(slot)}
            </Text>
          </View>
        ) : null}
        {contextLine ? (
          <Text
            style={[styles.contextCap, { fontSize: Math.round(11 * typo.scale) }]}
            numberOfLines={2}
          >
            {contextLine}
          </Text>
        ) : null}
        {slot.subtitle ? (
          <Text
            style={[styles.sub, { fontSize: Math.round(12 * typo.scale) }]}
            {...(isBoardRow ? {} : { numberOfLines: 3 })}
          >
            {slot.subtitle}
          </Text>
        ) : null}
        {slot.overdue ? <Text style={styles.overdueTag}>Overdue</Text> : null}
      </Pressable>
      <View
        style={[
          styles.actionCol,
          richLayout && hasLinkedMeds && styles.actionColRich,
        ]}
      >
        {hasLinkedMeds && linkedIds ? (
          <View style={richLayout ? styles.linkedDoseCol : styles.linkedChecks}>
            {linkedIds.map((id) => {
              const m = medications!.find((x) => x.id === id);
              if (!m) return null;
              return (
                <Pressable
                  key={id}
                  hitSlop={6}
                  style={({ pressed }) => [
                    richLayout ? styles.linkedDoseRow : styles.checkHitInner,
                    !richLayout && styles.linkedCheckHit,
                    pressed && styles.pressed,
                  ]}
                  onPress={() => onToggleMed?.(id)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: m.taken }}
                  accessibilityLabel={
                    m.taken ? `Mark ${m.name} not taken` : `Mark ${m.name} taken`
                  }
                >
                  {richLayout ? (
                    <Text
                      style={[
                        styles.linkedDoseName,
                        { fontSize: Math.round(12 * typo.scale) },
                        m.taken && styles.linkedDoseNameDone,
                      ]}
                      numberOfLines={3}
                    >
                      {m.name.trim() || "Dose"}
                    </Text>
                  ) : null}
                  <MaterialIcons
                    name={m.taken ? "check-circle" : "radio-button-unchecked"}
                    size={richLayout ? 22 : 24}
                    color={
                      m.taken
                        ? palette.accent.mint
                        : slot.overdue && !m.taken
                          ? "#b91c1c"
                          : palette.inkMuted
                    }
                  />
                </Pressable>
              );
            })}
          </View>
        ) : isMed && medId && onToggleMed ? (
          <Pressable
            hitSlop={10}
            style={({ pressed }) => [styles.checkHitInner, pressed && styles.pressed]}
            onPress={() => onToggleMed(medId)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: slot.done === true }}
            accessibilityLabel={slot.done ? "Mark dose not taken" : "Mark dose taken"}
          >
            <MaterialIcons
              name={slot.done ? "check-circle" : "radio-button-unchecked"}
              size={26}
              color={
                slot.done ? palette.accent.mint : slot.overdue ? "#b91c1c" : palette.inkMuted
              }
            />
          </Pressable>
        ) : slot.boardCheckMemberNodeIds && onToggleBoardNodeCheck ? (
          <Pressable
            hitSlop={10}
            style={({ pressed }) => [styles.checkHitInner, pressed && styles.pressed]}
            onPress={() => onToggleBoardNodeCheck(slot.boardCheckMemberNodeIds!)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: slot.done === true }}
            accessibilityLabel={
              (slot.boardCheckMemberNodeIds?.length ?? 0) > 1
                ? slot.done
                  ? "Mark linked plan bubbles not done"
                  : "Mark linked plan bubbles done"
                : slot.done
                  ? "Mark board item not done"
                  : "Mark board item done"
            }
          >
            <MaterialIcons
              name={slot.done ? "check-circle" : "radio-button-unchecked"}
              size={26}
              color={slot.done ? palette.accent.mint : palette.inkMuted}
            />
          </Pressable>
        ) : (
          <View style={styles.checkSpacer} />
        )}
      </View>
    </View>
  );
}

export default function TodayScheduleTimeline({
  sections,
  allScheduleSlots,
  totalSlots,
  selectedDate,
  smartSchedule,
  reduceMotion,
  medications,
  onToggleMed,
  onEditMed,
  onToggleBoardNodeCheck,
  showSmartIntro = false,
}: Props) {
  const typo = useAppTypography();
  const { palette, isDark } = usePalette();
  const styles = useMemo(() => makeTimelineStyles(palette, isDark), [palette, isDark]);
  const entering = reduceMotion ? undefined : FadeIn.duration(400);
  const cardGradient = isDark
    ? (["rgba(40,44,54,0.97)", "rgba(28,32,42,0.94)"] as const)
    : (["rgba(255,255,255,0.97)", "rgba(248,252,255,0.94)"] as const);

  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const isViewingToday = selectedDate === todayStr;

  const [nowLabel, setNowLabel] = useState(() =>
    formatMinutesLabel(new Date().getHours() * 60 + new Date().getMinutes()),
  );
  /** Default compact: fewer chips/captions on timeline rows (less vertical noise). */
  const [richScheduleLayout, setRichScheduleLayout] = useState(false);

  useEffect(() => {
    if (!isViewingToday) return;
    const tick = () => {
      const d = new Date();
      setNowLabel(formatMinutesLabel(d.getHours() * 60 + d.getMinutes()));
    };
    tick();
    const id = setInterval(tick, 30000);
    return () => clearInterval(id);
  }, [isViewingToday, selectedDate]);

  const firstListSlot = useMemo(() => {
    for (const s of sections) {
      if (s.slots[0]) return s.slots[0]!;
    }
    return null;
  }, [sections]);

  const stripHeadlineSuppressed = useMemo(
    () =>
      shouldSuppressScheduleStripHeadline(
        smartSchedule.headline,
        smartSchedule.headlineAnchorMinutes,
        firstListSlot,
        allScheduleSlots,
      ),
    [
      allScheduleSlots,
      firstListSlot,
      smartSchedule.headline,
      smartSchedule.headlineAnchorMinutes,
    ],
  );

  const showStripHeadline =
    smartSchedule.headline.trim().length > 0 && !stripHeadlineSuppressed;

  const hasEarlier = sections.some((s) => s.id === "earlier");
  const showNowDivider =
    isViewingToday && hasEarlier && sections.some((s) => s.id === "upcoming");

  if (totalSlots === 0) {
    return (
      <Animated.View entering={entering} style={styles.emptyCard}>
        {showSmartIntro ? (
          <>
            <View style={styles.smartHeaderRow}>
              <MaterialIcons name="auto-awesome" size={16} color={palette.hrt.rhythm.doseAccent} />
              <Text style={[styles.smartLabel, { color: palette.inkMuted }]}>Schedule</Text>
            </View>
            {showStripHeadline ? (
              <View style={styles.atAGlancePill}>
                <Text
                  style={[styles.atAGlancePillText, { fontSize: Math.round(15.5 * typo.scale) }]}
                  maxFontSizeMultiplier={1.35}
                  numberOfLines={3}
                >
                  {smartSchedule.headline}
                </Text>
              </View>
            ) : null}
            {smartSchedule.subline ? (
              <Text
                style={[styles.emptyNodeGraph, { fontSize: Math.round(12 * typo.scale) }]}
                maxFontSizeMultiplier={1.35}
              >
                {smartSchedule.subline}
              </Text>
            ) : null}
            <Text style={[styles.emptyBody, { fontSize: Math.round(13 * typo.scale) }]} maxFontSizeMultiplier={1.35}>
              Add doses on Plan or bubbles on Board.
            </Text>
            {smartSchedule.closingComment ? (
              <Text
                style={[styles.emptyClosing, { fontSize: Math.round(12 * typo.scale) }]}
                numberOfLines={2}
                maxFontSizeMultiplier={1.35}
              >
                {smartSchedule.closingComment}
              </Text>
            ) : null}
          </>
        ) : (
          <>
            <View style={styles.unifiedDayHead}>
              <MaterialIcons name="account-tree" size={22} color={palette.accent.pinkDark} />
              <View style={styles.unifiedDayHeadText}>
                <Text
                  style={[styles.unifiedDayTitle, { fontSize: Math.round(16 * typo.scale), color: palette.ink }]}
                  maxFontSizeMultiplier={1.35}
                >
                  Day schedule
                </Text>
                <Text
                  style={[styles.unifiedDaySub, { fontSize: Math.round(12 * typo.scale), color: palette.inkMuted }]}
                  maxFontSizeMultiplier={1.35}
                >
                  Your day in one place — scroll and tap a row to edit a dose when available.
                </Text>
              </View>
            </View>
            {showStripHeadline ? (
              <View style={styles.atAGlancePill}>
                <Text
                  style={[styles.atAGlancePillText, { fontSize: Math.round(14.5 * typo.scale) }]}
                  numberOfLines={2}
                  maxFontSizeMultiplier={1.35}
                >
                  {smartSchedule.headline}
                </Text>
              </View>
            ) : null}
            <Text
              style={[styles.emptyBody, { fontSize: Math.round(13 * typo.scale), marginBottom: 12 }]}
              maxFontSizeMultiplier={1.35}
            >
              No timed rows yet — add Plan doses or bubbles on the Board.
            </Text>
          </>
        )}
        <View style={styles.emptyActions}>
          <Pressable
            style={({ pressed }) => [styles.linkBtn, pressed && styles.pressed]}
            onPress={() => router.push("/main")}
            accessibilityRole="button"
            accessibilityLabel="Open day layout"
          >
            <MaterialIcons name="view-day" size={18} color={palette.accent.pinkDark} />
            <Text style={styles.linkTxt}>Board</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.linkBtn, pressed && styles.pressed]}
            onPress={() => router.push("/calendar")}
            accessibilityRole="button"
            accessibilityLabel="Open plan calendar"
          >
            <MaterialIcons name="calendar-month" size={18} color={palette.accent.pinkDark} />
            <Text style={styles.linkTxt}>Plan</Text>
          </Pressable>
        </View>
      </Animated.View>
    );
  }

  return (
    <Animated.View entering={entering} style={styles.card}>
      <LinearGradient
        colors={[...cardGradient]}
        style={StyleSheet.absoluteFill}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      />
      <View style={styles.inner}>
        {showSmartIntro ? (
          <>
            <View style={styles.smartHeaderRow}>
              <MaterialIcons name="auto-awesome" size={17} color={palette.hrt.rhythm.doseAccent} />
              <Text style={[styles.smartLabel, { color: palette.inkMuted }]}>Schedule</Text>
            </View>
            {showStripHeadline ? (
              <View style={styles.atAGlancePill}>
                <Text
                  style={[styles.atAGlancePillText, { fontSize: Math.round(15 * typo.scale) }]}
                  numberOfLines={2}
                  maxFontSizeMultiplier={1.35}
                >
                  {smartSchedule.headline}
                </Text>
              </View>
            ) : null}
            {smartSchedule.subline ? (
              <Text
                style={[styles.nodeGraphLine, { fontSize: Math.round(12 * typo.scale) }]}
                maxFontSizeMultiplier={1.35}
              >
                {smartSchedule.subline}
              </Text>
            ) : null}
          </>
        ) : (
          <>
            <View style={styles.unifiedDayHead}>
              <MaterialIcons name="account-tree" size={22} color={palette.accent.pinkDark} />
              <View style={styles.unifiedDayHeadText}>
                <Text
                  style={[styles.unifiedDayTitle, { fontSize: Math.round(17 * typo.scale), color: palette.ink }]}
                  maxFontSizeMultiplier={1.35}
                >
                  Day schedule
                </Text>
                <Text
                  style={[styles.unifiedDaySub, { fontSize: Math.round(12 * typo.scale), color: palette.inkMuted }]}
                  maxFontSizeMultiplier={1.35}
                >
                  Your day in one place — scroll and tap a row to edit a dose when available.
                </Text>
              </View>
            </View>
            {showStripHeadline ? (
              <View style={styles.atAGlancePill}>
                <Text
                  style={[styles.atAGlancePillText, { fontSize: Math.round(14.5 * typo.scale) }]}
                  numberOfLines={2}
                  maxFontSizeMultiplier={1.35}
                >
                  {smartSchedule.headline}
                </Text>
              </View>
            ) : null}
            <View
              style={[
                styles.scheduleSectionRule,
                { borderBottomColor: palette.outline.soft },
              ]}
            />
          </>
        )}

        <Pressable
          onPress={() => setRichScheduleLayout((v) => !v)}
          style={({ pressed }) => [styles.compactToggle, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={
            richScheduleLayout ? "Use compact timeline rows" : "Use detailed timeline rows"
          }
        >
          <MaterialIcons
            name={richScheduleLayout ? "unfold-less" : "unfold-more"}
            size={16}
            color={palette.inkMuted}
          />
          <Text style={[styles.compactToggleTxt, { fontSize: Math.round(11 * typo.scale) }]}>
            {richScheduleLayout ? "Less detail" : "More detail"}
          </Text>
        </Pressable>

        <View style={styles.tableShell}>
          <View style={styles.tableInnerPad}>
            <ScheduleTableHeader
              typo={typo}
              palette={palette}
              styles={styles}
              richLayout={richScheduleLayout}
            />
            {sections.map((section, si) => (
              <View key={section.id} style={si > 0 ? styles.sectionBlockInTable : undefined}>
                {isViewingToday && section.id === "upcoming" && showNowDivider ? (
                  <NowDivider label={nowLabel} palette={palette} styles={styles} />
                ) : null}

                <View style={styles.tableSectionLabelWrap}>
                  <View
                    style={[
                      styles.tableSectionAccentBar,
                      { backgroundColor: palette.hrt.rhythm.doseAccent },
                    ]}
                  />
                  <Text
                    style={[
                      section.compact ? styles.sectionTitleMuted : styles.tableSectionTitle,
                      { fontSize: Math.round((section.compact ? 11.5 : 13) * typo.scale) },
                    ]}
                  >
                    {section.title}
                  </Text>
                </View>

                {section.slots.map((slot) => (
                  <View
                    key={slot.id}
                    style={[
                      styles.rowWrap,
                      styles.tableDataRow,
                      { borderBottomColor: palette.glass.strokeAiry },
                    ]}
                  >
                    <ScheduleRow
                      slot={slot}
                      typo={typo}
                      palette={palette}
                      styles={styles}
                      medications={medications}
                      onToggleMed={onToggleMed}
                      onEditMed={onEditMed}
                      onToggleBoardNodeCheck={onToggleBoardNodeCheck}
                      richLayout={richScheduleLayout}
                      isDark={isDark}
                      medDoseColor={palette.hrt.rhythm.doseAccent}
                      tableMode
                    />
                  </View>
                ))}
              </View>
            ))}
          </View>
        </View>

        {showSmartIntro && smartSchedule.closingComment ? (
          <View style={styles.aiCommentBox}>
            <MaterialIcons name="chat-bubble-outline" size={16} color={palette.hrt.clinical.ink} />
            <Text
              style={[styles.aiCommentTxt, { fontSize: Math.round(12.5 * typo.scale) }]}
              numberOfLines={2}
              maxFontSizeMultiplier={1.35}
            >
              {smartSchedule.closingComment}
            </Text>
          </View>
        ) : null}

        <Pressable
          style={({ pressed }) => [styles.footerLink, pressed && styles.pressed]}
          onPress={() => router.push("/main")}
          accessibilityRole="button"
          accessibilityLabel="Edit day board"
        >
          <MaterialIcons name="edit-calendar" size={17} color={palette.accent.pinkDark} />
          <Text style={styles.footerLinkTxt}>Board</Text>
          <MaterialIcons name="chevron-right" size={18} color={palette.inkMuted} />
        </Pressable>
      </View>
    </Animated.View>
  );
}

function makeTimelineStyles(p: AppTheme, isDark: boolean) {
  const hairline = isDark ? "rgba(236,232,236,0.12)" : "rgba(15,23,42,0.12)";
  const hairlineSoft = isDark ? "rgba(236,232,236,0.08)" : "rgba(15,23,42,0.06)";
  const hairlineFoot = isDark ? "rgba(236,232,236,0.1)" : "rgba(15,23,42,0.08)";
  const sectionMuted = isDark ? "rgba(236,232,236,0.38)" : "rgba(15,23,42,0.38)";
  const timeDotMuted = isDark ? "rgba(236,232,236,0.28)" : "rgba(15,23,42,0.28)";

  return StyleSheet.create({
    card: {
      borderRadius: p.radius.card,
      overflow: "hidden",
      marginBottom: 16,
      borderWidth: p.outline.width,
      borderColor: p.outline.soft,
      ...p.shadowMd,
    },
    inner: {
      paddingVertical: 16,
      paddingHorizontal: 16,
    },
    atAGlancePill: {
      alignSelf: "stretch",
      maxWidth: "100%",
      paddingVertical: 10,
      paddingHorizontal: 12,
      borderRadius: 14,
      marginBottom: 6,
      backgroundColor: isDark ? "rgba(100, 170, 210, 0.1)" : "rgba(80, 130, 200, 0.09)",
      borderWidth: 1,
      borderColor: isDark ? "rgba(140, 200, 230, 0.2)" : "rgba(60, 110, 180, 0.14)",
    },
    atAGlancePillText: {
      fontWeight: "800",
      color: p.ink,
      lineHeight: 20,
      letterSpacing: -0.25,
    },
    unifiedDayHead: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 12,
      marginBottom: 8,
    },
    unifiedDayHeadText: {
      flex: 1,
      minWidth: 0,
    },
    unifiedDayTitle: {
      fontWeight: "900",
      letterSpacing: -0.4,
    },
    unifiedDaySub: {
      marginTop: 3,
      fontWeight: "600",
      lineHeight: 17,
    },
    embedHeadline: {
      fontWeight: "800",
      marginBottom: 4,
    },
    embedMeta: {
      fontWeight: "600",
      marginBottom: 4,
    },
    embedClosing: {
      fontWeight: "600",
      marginBottom: 10,
    },
    embedClosingTightTop: {
      marginTop: 2,
    },
    scheduleSectionRule: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      marginBottom: 10,
      marginTop: 4,
    },
    timelineOnlyHead: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    timelineOnlyHeadText: {
      flex: 1,
      minWidth: 0,
    },
    timelineOnlyTitle: {
      fontWeight: "900",
      letterSpacing: -0.35,
    },
    timelineOnlySub: {
      marginTop: 2,
      fontWeight: "600",
    },
    smartHeaderRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginBottom: 6,
    },
    smartLabel: {
      fontWeight: "900",
      fontSize: 10,
      textTransform: "uppercase",
      letterSpacing: 0.75,
    },
    nodeGraphLine: {
      fontWeight: "600",
      color: p.hrt.clinical.ink,
      lineHeight: 18,
      marginBottom: 8,
      letterSpacing: -0.05,
    },
    summary: {
      fontWeight: "800",
      color: p.ink,
      lineHeight: 22,
      marginBottom: 6,
      letterSpacing: -0.35,
    },
    compactToggle: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      alignSelf: "flex-end",
      marginTop: 2,
      marginBottom: 10,
      paddingVertical: 7,
      paddingHorizontal: 10,
      borderRadius: 999,
      backgroundColor: isDark ? "rgba(255, 200, 220, 0.08)" : "rgba(255, 240, 248, 0.9)",
      borderWidth: 1,
      borderColor: p.glass.strokeAiry,
    },
    compactToggleTxt: {
      fontWeight: "700",
      color: p.inkMuted,
      opacity: 0.85,
    },
    sectionTitle: {
      fontWeight: "800",
      color: p.inkMuted,
      letterSpacing: -0.1,
      fontSize: 12,
    },
    sectionTitleMuted: {
      fontWeight: "600",
      color: sectionMuted,
      letterSpacing: 0,
      fontSize: 10,
    },
    /** “Now” divider when embedded inside the schedule table */
    nowRowInTable: {
      flexDirection: "row",
      alignItems: "center",
      marginTop: 4,
      marginBottom: 10,
      gap: 8,
    },
    tableShell: {
      marginHorizontal: -16,
      marginTop: 4,
      borderRadius: p.radius.card - 4,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: p.glass.stroke,
      /** Warm glass tint — avoids slate grey / zebra “spreadsheet” feel */
      backgroundColor: isDark ? "rgba(232, 190, 215, 0.07)" : "rgba(255, 248, 252, 0.72)",
    },
    tableInnerPad: {
      paddingHorizontal: 14,
      paddingBottom: 4,
    },
    tableHeaderRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingVertical: 11,
      paddingTop: 12,
      borderBottomWidth: 1,
    },
    tableHeaderLabel: {
      fontWeight: "700",
      letterSpacing: -0.2,
    },
    tableHeaderTime: {
      width: 62,
    },
    tableHeaderIconGap: {
      width: 28,
    },
    tableHeaderActivity: {
      flex: 1,
      minWidth: 0,
    },
    tableHeaderDoneWrap: {
      width: 48,
      minWidth: 48,
      alignItems: "flex-end",
      justifyContent: "center",
    },
    tableHeaderDoneWrapRich: {
      width: undefined,
      minWidth: 136,
      maxWidth: 168,
    },
    tableHeaderDoneTxt: {
      textAlign: "right",
    },
    sectionBlockInTable: {
      marginTop: 16,
    },
    tableSectionLabelWrap: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingVertical: 10,
      paddingRight: 4,
    },
    tableSectionAccentBar: {
      width: 3,
      height: 15,
      borderRadius: 2,
    },
    tableSectionTitle: {
      flex: 1,
      minWidth: 0,
      fontWeight: "800",
      color: p.ink,
      letterSpacing: -0.2,
    },
    tableDataRow: {
      borderBottomWidth: StyleSheet.hairlineWidth,
    },
    nowLine: {
      flex: 1,
      height: StyleSheet.hairlineWidth,
      backgroundColor: p.glass.stroke,
    },
    nowPill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 999,
      backgroundColor: "rgba(233, 26, 138, 0.1)",
      borderWidth: 1,
      borderColor: "rgba(233, 26, 138, 0.28)",
    },
    nowTxt: {
      fontSize: 12,
      fontWeight: "900",
      color: p.accent.pinkDark,
    },
    rowWrap: {
      paddingVertical: 2,
    },
    rowBorder: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: hairlineSoft,
    },
    row: {
      flexDirection: "row",
      alignItems: "flex-start",
      paddingVertical: 9,
      gap: 10,
      minHeight: 70,
    },
    rowTable: {
      minHeight: 0,
      paddingVertical: 8,
    },
    timeCol: {
      width: 62,
      paddingTop: 1,
    },
    timeTxt: {
      fontWeight: "800",
      color: p.inkMuted,
      letterSpacing: -0.3,
    },
    timeDot: {
      color: timeDotMuted,
      fontWeight: "700",
    },
    iconCol: {
      width: 28,
      alignItems: "center",
      paddingTop: 1,
    },
    bodyCol: {
      flex: 1,
      minWidth: 0,
      minHeight: 52,
    },
    bodyColTable: {
      minHeight: 0,
    },
    title: {
      fontWeight: "900",
      color: p.ink,
      lineHeight: 22,
      minHeight: 44,
    },
    /** Board chains can span many lines — drop fixed min height so rows size naturally. */
    titleBoardWrap: {
      minHeight: 0,
    },
    titleTableCompact: {
      minHeight: 0,
      lineHeight: 21,
    },
    titleDone: {
      textDecorationLine: "line-through",
      color: p.inkMuted,
      lineHeight: 22,
    },
    titleOverdue: {
      color: "#991b1b",
      lineHeight: 22,
    },
    /** Generic-only board rows (no linked dose, placeholder labels) — quieter than concrete actions. */
    titleSupport: {
      opacity: 0.78,
      fontWeight: "800",
      lineHeight: 22,
    },
    originChip: {
      alignSelf: "flex-start",
      marginTop: 6,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 6,
      borderWidth: StyleSheet.hairlineWidth,
    },
    originChipTxt: {
      fontWeight: "800",
      letterSpacing: 0.15,
    },
    contextCap: {
      marginTop: 5,
      fontWeight: "600",
      color: p.inkMuted,
      lineHeight: 16,
    },
    sub: {
      marginTop: 4,
      fontWeight: "600",
      color: p.inkMuted,
      lineHeight: 18,
    },
    overdueTag: {
      marginTop: 4,
      fontSize: 10,
      fontWeight: "800",
      color: "#b91c1c",
      textTransform: "uppercase",
      letterSpacing: 0.5,
    },
    /** Fixed-width column so toggling dose checkmarks does not resize the card. */
    actionCol: {
      width: 48,
      minWidth: 48,
      alignItems: "flex-end",
      justifyContent: "flex-start",
      paddingTop: 1,
    },
    actionColRich: {
      width: undefined,
      minWidth: 136,
      maxWidth: 168,
    },
    checkHitInner: {
      width: 44,
      minHeight: 44,
      alignItems: "center",
      justifyContent: "flex-start",
      paddingTop: 1,
    },
    linkedChecks: {
      flexDirection: "row",
      alignItems: "flex-start",
      flexWrap: "wrap",
      justifyContent: "flex-end",
      maxWidth: 132,
      minHeight: 44,
      gap: 4,
      paddingTop: 1,
    },
    linkedDoseCol: {
      maxWidth: 152,
      flexShrink: 1,
      alignSelf: "flex-start",
      alignItems: "stretch",
      gap: 6,
      paddingTop: 1,
    },
    linkedDoseRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      justifyContent: "flex-end",
      gap: 6,
      paddingTop: 1,
    },
    linkedDoseName: {
      flexGrow: 1,
      flexShrink: 1,
      minWidth: 0,
      fontWeight: "700",
      color: p.ink,
      textAlign: "right",
    },
    linkedDoseNameDone: {
      textDecorationLine: "line-through",
      color: p.inkMuted,
    },
    linkedCheckHit: {
      paddingHorizontal: 2,
    },
    checkSpacer: {
      width: 44,
      height: 44,
    },
    pressed: { opacity: 0.88 },
    footerLink: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginTop: 14,
      paddingTop: 14,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: hairlineFoot,
    },
    footerLinkTxt: {
      flex: 1,
      fontSize: 14,
      fontWeight: "800",
      color: p.accent.pinkDark,
    },
    aiCommentBox: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 10,
      marginTop: 4,
      marginBottom: 4,
      paddingVertical: 12,
      paddingHorizontal: 12,
      borderRadius: 14,
      backgroundColor: isDark ? "rgba(126,200,216,0.08)" : "rgba(100,160,180,0.08)",
      borderWidth: 1,
      borderColor: isDark ? "rgba(126,200,216,0.2)" : "rgba(80,140,160,0.18)",
    },
    aiCommentTxt: {
      flex: 1,
      fontWeight: "600",
      color: p.hrt.clinical.ink,
      lineHeight: 18,
    },
    emptyCard: {
      borderRadius: p.radius.card,
      padding: 16,
      marginBottom: 16,
      backgroundColor: isDark ? "rgba(40,48,58,0.55)" : "rgba(255,255,255,0.55)",
      borderWidth: p.outline.width,
      borderColor: p.outline.soft,
      ...p.shadowSoft,
    },
    emptyTitle: {
      fontWeight: "900",
      color: p.ink,
      marginBottom: 8,
    },
    emptyNodeGraph: {
      fontWeight: "600",
      color: p.hrt.clinical.ink,
      lineHeight: 18,
      marginBottom: 10,
    },
    emptyBody: {
      fontWeight: "600",
      color: p.inkMuted,
      lineHeight: 20,
      marginBottom: 12,
    },
    emptyClosing: {
      fontWeight: "600",
      color: p.hrt.clinical.ink,
      lineHeight: 18,
      marginBottom: 14,
    },
    emptyActions: {
      flexDirection: "row",
      gap: 10,
    },
    linkBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingVertical: 10,
      paddingHorizontal: 12,
      borderRadius: p.radius.button,
      backgroundColor: p.surface.white,
      borderWidth: p.outline.width,
      borderColor: p.outline.soft,
    },
    linkTxt: {
      fontSize: 13,
      fontWeight: "900",
      color: p.accent.pinkDark,
    },
  });
}
