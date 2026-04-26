import { ImpactFeedbackStyle } from "expo-haptics";
import { appHaptics } from "@/lib/appHaptics";
import {
  AlignLeft,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Copy,
  LayoutGrid,
  Link2,
  Moon,
  Plus,
  Scissors,
  Sparkles,
  Sunrise,
  Trash2,
} from "lucide-react-native";
import { memo, useCallback, useEffect, useState, type ReactNode } from "react";
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";

import { usePalette } from "../hooks/usePalette";
import LiquidGlassShell from "./LiquidGlassShell";

export type BoardNodeAiAction =
  | "summarize"
  | "pack_morning"
  | "pack_move"
  | "pack_evening"
  | "pack_hair_full"
  | "pack_hair_quick"
  | "align_last_peer"
  | "duplicate_next_day"
  | "snap_all_grid"
  | "spawn_quick_bubble"
  | "hint_layout"
  | "hint_today_nav"
  | "hint_schedule";

type MenuItem = {
  action: BoardNodeAiAction;
  title: string;
  subtitle: string;
};

type MenuSection = { sectionTitle: string; items: MenuItem[] };

const NODE_AI_MENU: MenuSection[] = [
  {
    sectionTitle: "Quick",
    items: [
      {
        action: "snap_all_grid",
        title: "Snap all to grid",
        subtitle: "8px grid snap",
      },
      {
        action: "pack_morning",
        title: "Morning row",
        subtitle: "Time, step labels, hydration",
      },
      {
        action: "pack_move",
        title: "Move + break",
        subtitle: "Exercise and pause",
      },
      {
        action: "pack_evening",
        title: "Evening row",
        subtitle: "Wind-down pair",
      },
      {
        action: "pack_hair_quick",
        title: "Hair quick",
        subtitle: "Short wet / wash / treat",
      },
      {
        action: "hint_layout",
        title: "Link tips",
        subtitle: "Coach tags and soft links",
      },
    ],
  },
  {
    sectionTitle: "Board",
    items: [
      {
        action: "spawn_quick_bubble",
        title: "Add bubble",
        subtitle: "Same as + in the dock or double-tap the board",
      },
      {
        action: "pack_hair_full",
        title: "Hair wash routine",
        subtitle: "Wet → wash → treat chain",
      },
    ],
  },
  {
    sectionTitle: "Selected",
    items: [
      {
        action: "align_last_peer",
        title: "Line up with last",
        subtitle: "Snap beside the newest bubble",
      },
      {
        action: "duplicate_next_day",
        title: "Copy to tomorrow",
        subtitle: "Bubble + list rows",
      },
    ],
  },
  {
    sectionTitle: "Tips",
    items: [
      {
        action: "summarize",
        title: "Summarize",
        subtitle: "Linked chains for this day",
      },
      {
        action: "hint_today_nav",
        title: "“Today” & strip",
        subtitle: "Jump to today on the calendar",
      },
      {
        action: "hint_schedule",
        title: "Today tab",
        subtitle: "Board → timeline",
      },
    ],
  },
];

type Props = {
  style?: StyleProp<ViewStyle>;
  selectedDate: string;
  todayYmd: string;
  onPrevDay: () => void;
  onNextDay: () => void;
  onGoToday: () => void;
  onNodeAiAction: (action: BoardNodeAiAction) => void;
  clusterDeleteArmed: boolean;
  onToggleClusterDelete: () => void;
  linkTip?: string;
  /** When true (e.g. board loading from storage/server), toolbar is non-interactive and the tools sheet closes. */
  disabled?: boolean;
  /** One tap: place a new bubble (same as double-tap center). */
  onQuickAddNode?: () => void;
};

const ICON = 18;
const STROKE = 2.05;
const MENU_ICON = 16;

function DockIconBtn({
  label,
  hint,
  onPress,
  children,
  active,
  danger,
  narrow,
  flex,
}: {
  label: string;
  hint: string;
  onPress: () => void;
  children: ReactNode;
  active?: boolean;
  danger?: boolean;
  narrow?: boolean;
  /** Share space in one-row toolbar on small phones */
  flex?: number;
}) {
  const { palette, isDark } = usePalette();
  const baseBg = isDark ? "rgba(255,250,255,0.06)" : "rgba(255,255,255,0.42)";
  const activeBg = danger
    ? isDark
      ? "rgba(248,113,113,0.22)"
      : "rgba(254,202,202,0.55)"
    : isDark
      ? "rgba(167,139,250,0.2)"
      : "rgba(237,233,254,0.72)";
  const ring = active
    ? danger
      ? "rgba(248,113,113,0.55)"
      : isDark
        ? "rgba(200,180,255,0.45)"
        : "rgba(180,150,230,0.35)"
    : isDark
      ? "rgba(255,250,255,0.1)"
      : "rgba(255,255,255,0.5)";

  return (
    <Pressable
      onPress={() => {
        if (Platform.OS !== "web") {
          appHaptics.impactAsync(ImpactFeedbackStyle.Light).catch(() => {});
        }
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      style={({ pressed }) => [
        styles.iconBtn,
        narrow && styles.iconBtnNarrow,
        flex != null ? { flex } : null,
        {
          backgroundColor: active ? activeBg : baseBg,
          borderColor: ring,
          opacity: pressed ? 0.88 : 1,
        },
      ]}
    >
      {children}
    </Pressable>
  );
}

function TodayJumpColumn({
  isToday,
  iconMuted,
  iconAccent,
  onGoToday,
}: {
  isToday: boolean;
  iconMuted: string;
  iconAccent: string;
  onGoToday: () => void;
}) {
  const { isDark } = usePalette();
  const baseBg = isDark ? "rgba(255,250,255,0.06)" : "rgba(255,255,255,0.42)";
  const activeBg = isDark
    ? "rgba(167,139,250,0.2)"
    : "rgba(237,233,254,0.72)";
  const ring = !isToday
    ? isDark
      ? "rgba(200,180,255,0.45)"
      : "rgba(180,150,230,0.35)"
    : isDark
      ? "rgba(255,250,255,0.1)"
      : "rgba(255,255,255,0.5)";

  return (
    <Pressable
      onPress={() => {
        if (Platform.OS !== "web") {
          appHaptics.impactAsync(ImpactFeedbackStyle.Light).catch(() => {});
        }
        onGoToday();
      }}
      accessibilityRole="button"
      accessibilityLabel="Today"
      accessibilityHint="Sets the board to the current calendar day and scrolls the date strip so today is centered. Prev and Next move by one day."
      style={({ pressed }) => [
        styles.todayJump,
        {
          backgroundColor: !isToday ? activeBg : baseBg,
          borderColor: ring,
          opacity: pressed ? 0.88 : 1,
        },
      ]}
    >
      <Calendar
        size={ICON}
        color={!isToday ? iconAccent : iconMuted}
        strokeWidth={2}
      />
      <Text
        style={[
          styles.todayJumpLabel,
          { color: !isToday ? iconAccent : iconMuted },
        ]}
      >
        Today
      </Text>
    </Pressable>
  );
}

function MenuRowIcon({
  action,
  iconMuted,
  iconAccent,
}: {
  action: BoardNodeAiAction;
  iconMuted: string;
  iconAccent: string;
}) {
  const stroke = 2;
  const s = MENU_ICON;
  switch (action) {
    case "summarize":
      return (
        <Sparkles size={s} color={iconAccent} strokeWidth={2.1} />
      );
    case "pack_morning":
      return <Sunrise size={s} color={iconMuted} strokeWidth={stroke} />;
    case "pack_move":
      return <Coffee size={s} color={iconMuted} strokeWidth={stroke} />;
    case "pack_evening":
      return <Moon size={s - 1} color={iconMuted} strokeWidth={stroke} />;
    case "pack_hair_full":
    case "pack_hair_quick":
      return <Scissors size={s} color={iconMuted} strokeWidth={stroke} />;
    case "align_last_peer":
      return <AlignLeft size={s} color={iconMuted} strokeWidth={stroke} />;
    case "duplicate_next_day":
      return <Copy size={s} color={iconMuted} strokeWidth={stroke} />;
    case "snap_all_grid":
      return <LayoutGrid size={s} color={iconMuted} strokeWidth={stroke} />;
    case "spawn_quick_bubble":
      return <Plus size={s} color={iconAccent} strokeWidth={2.4} />;
    case "hint_layout":
      return <Link2 size={s} color={iconMuted} strokeWidth={stroke} />;
    case "hint_today_nav":
      return <Calendar size={s} color={iconMuted} strokeWidth={2} />;
    case "hint_schedule":
      return <Sparkles size={s} color={iconAccent} strokeWidth={2.05} />;
    default:
      return <Sparkles size={s} color={iconMuted} strokeWidth={2} />;
  }
}

function BoardToolDockInner({
  style,
  selectedDate,
  todayYmd,
  onPrevDay,
  onNextDay,
  onGoToday,
  onNodeAiAction,
  clusterDeleteArmed,
  onToggleClusterDelete,
  linkTip,
  disabled = false,
  onQuickAddNode,
}: Props) {
  const { palette, isDark } = usePalette();
  const [aiOpen, setAiOpen] = useState(false);

  useEffect(() => {
    if (disabled) setAiOpen(false);
  }, [disabled]);
  const iconMuted = isDark ? "rgba(255,250,255,0.88)" : "rgba(30,27,52,0.78)";
  const iconAccent = palette.hrt.rhythm.doseAccent;
  const isToday = selectedDate === todayYmd;

  const runAi = useCallback(
    (action: BoardNodeAiAction) => {
      setAiOpen(false);
      onNodeAiAction(action);
    },
    [onNodeAiAction],
  );

  return (
    <>
      <View
        style={[
          styles.dockInteractiveWrap,
          disabled && styles.dockInteractiveWrapDisabled,
        ]}
        pointerEvents={disabled ? "none" : "auto"}
        accessibilityElementsHidden={disabled}
        importantForAccessibility={disabled ? "no-hide-descendants" : "auto"}
      >
      <LiquidGlassShell
        borderRadius={14}
        blur={Platform.OS !== "web"}
        intensity={isDark ? 34 : 42}
        tintOpacity={0.28}
        sheenHeight={9}
        sheenOpacity={0.3}
        sheenVariant="diffuse"
        liquidHighlight
        ambientFloor
        rim="airy"
        style={[styles.shell, palette.shadowGlassAmbient, style]}
      >
        <View style={styles.toolbarRow}>
          <DockIconBtn
            label="Previous day"
            hint="Plan the previous calendar day"
            onPress={onPrevDay}
            narrow
            flex={1}
          >
            <ChevronLeft size={ICON} color={iconMuted} strokeWidth={2.4} />
          </DockIconBtn>
          <TodayJumpColumn
            isToday={isToday}
            iconMuted={iconMuted}
            iconAccent={iconAccent}
            onGoToday={onGoToday}
          />
          <DockIconBtn
            label="Next day"
            hint="Plan the next calendar day"
            onPress={onNextDay}
            narrow
            flex={1}
          >
            <ChevronRight size={ICON} color={iconMuted} strokeWidth={2.4} />
          </DockIconBtn>

          <View
            style={[styles.sep, { backgroundColor: palette.outline.soft }]}
          />

          {onQuickAddNode ? (
            <DockIconBtn
              label="Add bubble"
              hint="Drop a new bubble on the board, then pick its type"
              onPress={onQuickAddNode}
              flex={1.1}
            >
              <Plus size={ICON} color={iconAccent} strokeWidth={2.4} />
            </DockIconBtn>
          ) : null}

          <DockIconBtn
            label="New nodes"
            hint="Rhythm packs, grid snap, link tips, summaries, and selected-bubble actions"
            onPress={() => {
              if (Platform.OS !== "web") {
                appHaptics.impactAsync(ImpactFeedbackStyle.Light).catch(
                  () => {},
                );
              }
              setAiOpen(true);
            }}
            active={aiOpen}
            flex={1.25}
          >
            <LayoutGrid size={ICON} color={iconAccent} strokeWidth={2.15} />
          </DockIconBtn>

          <DockIconBtn
            label={clusterDeleteArmed ? "Tap a bubble to erase row" : "Erase row"}
            hint={
              clusterDeleteArmed
                ? "Tap any bubble in a linked row to delete that whole group"
                : "Arm erase mode, then tap a bubble to remove its whole linked group"
            }
            onPress={onToggleClusterDelete}
            active={clusterDeleteArmed}
            danger={clusterDeleteArmed}
            flex={1}
          >
            <Trash2
              size={ICON}
              color={
                clusterDeleteArmed ? palette.semantic.destructive : iconMuted
              }
              strokeWidth={2.15}
            />
          </DockIconBtn>
        </View>
        {linkTip ? (
          <Text
            style={[styles.linkTip, { color: palette.inkMuted }]}
            numberOfLines={1}
          >
            {linkTip}
          </Text>
        ) : null}
      </LiquidGlassShell>
      </View>

      <Modal
        visible={aiOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setAiOpen(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setAiOpen(false)}
        >
          <Pressable
            onPress={() => {}}
            style={[
              styles.menuCard,
              {
                backgroundColor: isDark
                  ? "rgba(28,26,40,0.96)"
                  : "rgba(255,255,255,0.97)",
                borderColor: palette.outline.soft,
              },
            ]}
          >
            <View style={styles.menuHeaderRow}>
              <Text style={[styles.menuTitle, { color: palette.ink }]}>
                Board tools
              </Text>
              <View
                style={[
                  styles.menuPrivacyChip,
                  {
                    borderColor: palette.outline.soft,
                    backgroundColor: isDark
                      ? "rgba(255,250,255,0.06)"
                      : "rgba(0,0,0,0.04)",
                  },
                ]}
              >
                <Text
                  style={[styles.menuPrivacyChipTxt, { color: palette.inkMuted }]}
                >
                  On-device
                </Text>
              </View>
            </View>
            <ScrollView
              style={styles.menuScroll}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {NODE_AI_MENU.map((section, sIdx) => (
                <View key={section.sectionTitle}>
                  <Text
                    style={[
                      styles.sectionLabel,
                      sIdx === 0 && styles.sectionLabelFirst,
                      { color: palette.inkMuted },
                    ]}
                  >
                    {section.sectionTitle}
                  </Text>
                  {section.items.map((opt) => (
                    <Pressable
                      key={opt.action}
                      onPress={() => runAi(opt.action)}
                      style={({ pressed }) => [
                        styles.menuRow,
                        {
                          borderColor: palette.outline.soft,
                          backgroundColor: pressed
                            ? isDark
                              ? "rgba(255,250,255,0.06)"
                              : "rgba(0,0,0,0.04)"
                            : "transparent",
                        },
                      ]}
                    >
                      <View style={styles.menuRowIcon}>
                        <MenuRowIcon
                          action={opt.action}
                          iconMuted={iconMuted}
                          iconAccent={iconAccent}
                        />
                      </View>
                      <View style={styles.menuRowText}>
                        <Text
                          style={[styles.menuRowTitle, { color: palette.ink }]}
                          numberOfLines={1}
                        >
                          {opt.title}
                        </Text>
                        <Text
                          style={[
                            styles.menuRowSub,
                            { color: palette.inkMuted },
                          ]}
                          numberOfLines={2}
                        >
                          {opt.subtitle}
                        </Text>
                      </View>
                    </Pressable>
                  ))}
                </View>
              ))}
            </ScrollView>
            <Pressable
              onPress={() => setAiOpen(false)}
              style={({ pressed }) => [
                styles.menuCancel,
                { opacity: pressed ? 0.75 : 1 },
              ]}
            >
              <Text style={[styles.menuCancelTxt, { color: palette.inkMuted }]}>
                Close
              </Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

export default memo(BoardToolDockInner);

const styles = StyleSheet.create({
  dockInteractiveWrap: {
    alignSelf: "stretch",
  },
  dockInteractiveWrapDisabled: {
    opacity: 0.72,
  },
  shell: {
    overflow: "hidden",
    alignSelf: "stretch",
  },
  toolbarRow: {
    flexDirection: "row",
    flexWrap: "nowrap",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 5,
    paddingHorizontal: 4,
  },
  todayJump: {
    flex: 1.08,
    minHeight: 36,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth * 2,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 2,
    paddingHorizontal: 2,
  },
  todayJumpLabel: {
    fontSize: 8,
    fontWeight: "800",
    letterSpacing: 0.15,
    marginTop: 2,
  },
  iconBtn: {
    height: 36,
    minWidth: 28,
    maxWidth: 52,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth * 2,
    alignItems: "center",
    justifyContent: "center",
  },
  iconBtnNarrow: {
    minWidth: 28,
  },
  sep: {
    width: StyleSheet.hairlineWidth,
    height: 24,
    opacity: 0.55,
    flexShrink: 0,
    marginHorizontal: 4,
  },
  linkTip: {
    fontSize: 8,
    fontWeight: "600",
    lineHeight: 11,
    textAlign: "center",
    paddingHorizontal: 6,
    paddingTop: 2,
    paddingBottom: 5,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    paddingHorizontal: 18,
  },
  menuCard: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth * 2,
    paddingTop: 12,
    paddingBottom: 6,
    paddingHorizontal: 4,
    maxWidth: 400,
    alignSelf: "center",
    width: "100%",
    maxHeight: "82%",
  },
  menuHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 10,
    paddingBottom: 10,
  },
  menuTitle: {
    fontSize: 16,
    fontWeight: "800",
    flexShrink: 1,
  },
  menuPrivacyChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    flexShrink: 0,
  },
  menuPrivacyChipTxt: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.2,
  },
  menuScroll: {
    maxHeight: 360,
  },
  sectionLabel: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.45,
    textTransform: "uppercase",
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 5,
  },
  sectionLabelFirst: {
    paddingTop: 4,
  },
  menuRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 8,
    paddingHorizontal: 8,
    marginHorizontal: 4,
    marginVertical: 3,
    borderRadius: 11,
    borderWidth: StyleSheet.hairlineWidth,
  },
  menuRowIcon: {
    width: 30,
    alignItems: "center",
  },
  menuRowText: {
    flex: 1,
    minWidth: 0,
  },
  menuRowTitle: {
    fontSize: 14,
    fontWeight: "700",
  },
  menuRowSub: {
    fontSize: 11,
    marginTop: 3,
    lineHeight: 14,
  },
  menuCancel: {
    alignItems: "center",
    paddingVertical: 10,
    marginTop: 6,
  },
  menuCancelTxt: {
    fontSize: 14,
    fontWeight: "600",
  },
});
