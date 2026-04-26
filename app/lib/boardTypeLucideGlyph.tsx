import {
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  Coffee,
  Droplets,
  Heart,
  Link2,
  CloudRain,
  Frown,
  ListTodo,
  Map,
  MapPin,
  MessagesSquare,
  Moon,
  Package,
  PersonStanding,
  Phone,
  Pill,
  Plus,
  Sparkles,
  StickyNote,
  TrainFront,
  UtensilsCrossed,
} from "lucide-react-native";
import { SymbolView } from "expo-symbols";
import { memo, type ReactElement } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";

import type { AppTheme } from "../styles/designTokens";
import { boardGlyphHex } from "../styles/boardGlyphPalette";
import { iosBoardGlyphTint } from "./nativeTabChrome";
import { sfSymbolNameForIconType } from "./sfPlanGlyphName";
import { isSocialPlatformId, SocialBrandIcon } from "./socialPlatformBrandIcon";
import type { TodayScheduleSlot } from "./todaySchedule";
import type { QuickNode, QuickType } from "../../lib/quickBoardStore";
import { EMOJI_QUICK_TYPE_GLYPH } from "./emojiCatalog";

const DEFAULT_STROKE = 2.25;
const LARGE_STROKE = 2.6;

function sw(size: number) {
  return size >= 28 ? LARGE_STROKE : DEFAULT_STROKE;
}

/** Circled “1” for step nodes — matches `1.circle.fill` on iOS. */
function StepDigitOneGlyph({
  size,
  color,
  isDark,
}: {
  size: number;
  color: string;
  /** Soft plate behind the ring — improves contrast on dark chrome. */
  isDark?: boolean;
}): ReactElement {
  const r = size / 2;
  const stroke = Math.max(2, Math.round(size * 0.1));
  const plate =
    isDark === true ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.045)";
  return (
    <View
      style={[
        stepDigitStyles.disk,
        {
          width: size,
          height: size,
          borderRadius: r,
          borderWidth: stroke,
          borderColor: color,
          backgroundColor: plate,
        },
      ]}
    >
      <Text
        style={{
          color,
          fontWeight: "900",
          fontSize: Math.round(size * 0.52),
          lineHeight: Math.round(size * 0.56),
          marginTop: Platform.OS === "ios" ? -size * 0.02 : 0,
        }}
        allowFontScaling={false}
      >
        1
      </Text>
    </View>
  );
}

const stepDigitStyles = StyleSheet.create({
  disk: {
    alignItems: "center",
    justifyContent: "center",
  },
});

/** Frown (feeling) + cloud/rain (check-in “weather”) — unique dysphoria mark on Plan + Today. */
function DysphoriaPairMark({
  size,
  color,
  strokeW,
}: {
  size: number;
  color: string;
  strokeW: number;
}): ReactElement {
  const u = size * 0.44;
  const gap = size * 0.1;
  return (
    <View
      style={{
        width: size,
        height: size,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap,
      }}
    >
      <Frown size={u} color={color} strokeWidth={strokeW} />
      <CloudRain size={u} color={color} strokeWidth={strokeW} />
    </View>
  );
}

function EmojiTypeGlyph({ size }: { size: number }): ReactElement {
  return (
    <View
      style={{
        width: size,
        height: size,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text
        allowFontScaling={false}
        style={{
          fontSize: size * 0.56,
          lineHeight: size * 0.62,
          textAlign: "center",
        }}
      >
        {EMOJI_QUICK_TYPE_GLYPH}
      </Text>
    </View>
  );
}

/** iOS: same `SymbolView` as the soft Plan board; other platforms: Lucide fallback only. */
function wrapIosPlanGlyph(
  quickType: QuickType,
  size: number,
  el: ReactElement,
  iosTintOverride?: string,
): ReactElement {
  if (Platform.OS !== "ios") {
    return el;
  }
  return (
    <SymbolView
      name={sfSymbolNameForIconType(quickType)}
      size={size}
      type="monochrome"
      weight="semibold"
      tintColor={iosTintOverride ?? iosBoardGlyphTint(quickType)}
      fallback={el}
    />
  );
}

const BoardQuickTypeLucideBase = memo(function BoardQuickTypeLucideBase({
  iconType,
  size = 24,
  medColor,
  isDark,
}: {
  iconType: QuickNode["iconType"] | undefined;
  size?: number;
  medColor: string;
  isDark: boolean;
}): ReactElement {
  const w = sw(size);
  const g = (t: Parameters<typeof boardGlyphHex>[0]) => boardGlyphHex(t, isDark);
  if (iconType === "task") {
    return <ListTodo size={size} color={g("task")} strokeWidth={w} />;
  }
  if (iconType === "time") {
    return <Clock size={size} color={g("time")} strokeWidth={w} />;
  }
  if (iconType === "med") {
    return <Pill size={size} color={medColor} strokeWidth={w} />;
  }
  if (iconType === "reminder") {
    return <Bell size={size} color={g("reminder")} strokeWidth={w} />;
  }
  if (iconType === "meal") {
    return <UtensilsCrossed size={size} color={g("meal")} strokeWidth={w} />;
  }
  if (iconType === "exercise") {
    return <PersonStanding size={size} color={g("exercise")} strokeWidth={w} />;
  }
  if (iconType === "hydration") {
    return <Droplets size={size} color={g("hydration")} strokeWidth={w} />;
  }
  if (iconType === "step") {
    return (
      <StepDigitOneGlyph
        size={size}
        color={isDark ? "#FFFFFF" : g("step")}
        isDark={isDark}
      />
    );
  }
  if (iconType === "break") {
    return <Coffee size={size} color={g("break")} strokeWidth={w} />;
  }
  if (iconType === "resource") {
    return <Link2 size={size} color={g("resource")} strokeWidth={w} />;
  }
  if (iconType === "sleep") {
    return <Moon size={size} color={g("sleep")} strokeWidth={w} />;
  }
  if (iconType === "errand") {
    return <MapPin size={size} color={g("errand")} strokeWidth={w} />;
  }
  if (iconType === "place") {
    return <Map size={size} color={g("place")} strokeWidth={w} />;
  }
  if (iconType === "pickDate") {
    return <Calendar size={size} color={g("pickDate")} strokeWidth={w} />;
  }
  if (iconType === "hair") {
    return <Sparkles size={size} color={g("hair")} strokeWidth={w} />;
  }
  if (iconType === "call") {
    return <Phone size={size} color={g("call")} strokeWidth={w} />;
  }
  if (iconType === "transit") {
    return <TrainFront size={size} color={g("transit")} strokeWidth={w} />;
  }
  if (iconType === "memo") {
    return <StickyNote size={size} color={g("memo")} strokeWidth={w} />;
  }
  if (iconType === "social") {
    return <MessagesSquare size={size} color={g("social")} strokeWidth={w} />;
  }
  if (iconType === "dysphoria") {
    return (
      <DysphoriaPairMark
        size={size}
        color={g("dysphoria")}
        strokeW={w}
      />
    );
  }
  if (iconType === "emoji") {
    return <EmojiTypeGlyph size={size} />;
  }
  return <Plus size={size} color={g(undefined)} strokeWidth={w} />;
});

/**
 * Single source of truth for plan bubble appearance (soft board, picker, trash, …).
 * iOS: SF Symbol + Lucide fallback (same as legacy `BoardNode`); Android / web: Lucide.
 */
export const BoardQuickTypeLucide = memo(function BoardQuickTypeLucide(
  props: {
    iconType: QuickNode["iconType"] | undefined;
    /** When `iconType` is `social`, shows the matching brand mark (FA). */
    socialPlatform?: string;
    dysphoriaRating?: 1 | 2 | 3 | 4 | 5;
    nodeEmoji?: string;
    size?: number;
    medColor: string;
    isDark: boolean;
  },
): ReactElement {
  const { size = 24, iconType, socialPlatform, nodeEmoji, dysphoriaRating } =
    props;
  if (iconType === "dysphoria" && dysphoriaRating != null) {
    const starColor = boardGlyphHex("dysphoria", props.isDark);
    return (
      <View
        style={{
          width: size,
          height: size,
          position: "relative",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Text
          allowFontScaling={false}
          style={{
            color: starColor,
            fontSize: Math.max(10, size * 0.2),
            fontWeight: "800",
            textAlign: "center",
            lineHeight: Math.max(12, size * 0.24),
          }}
        >
          {`${"★".repeat(dysphoriaRating)}${"☆".repeat(5 - dysphoriaRating)}`}
        </Text>
        <View
          style={{
            position: "absolute",
            right: -size * 0.02,
            bottom: 0,
            opacity: 0.88,
          }}
        >
          <CloudRain
            size={Math.max(9, size * 0.3)}
            color={starColor}
            strokeWidth={2}
          />
        </View>
      </View>
    );
  }
  if (iconType === "emoji" && nodeEmoji) {
    return (
      <View
        style={{
          width: size,
          height: size,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Text
          allowFontScaling={false}
          style={{
            fontSize: size * 0.62,
            lineHeight: size * 0.7,
            textAlign: "center",
          }}
        >
          {nodeEmoji}
        </Text>
      </View>
    );
  }
  if (iconType === "social" && isSocialPlatformId(socialPlatform)) {
    return (
      <View
        style={{
          width: size,
          height: size,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <SocialBrandIcon
          platformId={socialPlatform}
          size={size}
          isDark={props.isDark}
          showPlate={false}
        />
      </View>
    );
  }
  const {
    socialPlatform: _omitSp,
    dysphoriaRating: _omitDr,
    nodeEmoji: _omitE,
    ...baseProps
  } = props;
  const inner = <BoardQuickTypeLucideBase {...baseProps} />;
  if (Platform.OS !== "ios") {
    return inner;
  }
  return (
    <SymbolView
      name={sfSymbolNameForIconType(iconType)}
      size={size}
      type="monochrome"
      weight="semibold"
      tintColor={iosBoardGlyphTint(iconType as QuickType | undefined)}
      fallback={inner}
    />
  );
});

type SlotIconProps = {
  slot: TodayScheduleSlot;
  size: number;
  /** Precomputed from `tintFor` in Today schedule — full row tint. */
  color: string;
  medDoseColor: string;
  isDark: boolean;
};

/**
 * Timeline row icon matching board Lucide set (not Material) so schedule ↔ board look identical.
 * `color` must match the same `tintFor` logic used for the row.
 */
export const ScheduleRowLucideIcon = memo(function ScheduleRowLucideIcon({
  slot,
  size,
  color,
  medDoseColor,
  isDark,
}: SlotIconProps) {
  const w = sw(size);
  if (
    slot.source === "board" &&
    slot.slotKind === "step" &&
    slot.linkedMedIds?.length
  ) {
    if (slot.done) {
      return <CheckCircle2 size={size} color={color} strokeWidth={w} />;
    }
    if (slot.boardRoutineHasStepLabel) {
      return <ListTodo size={size} color={color} strokeWidth={w} />;
    }
    return <StepDigitOneGlyph size={size} color={color} />;
  }
  if (slot.linkedMedIds?.length) {
    if (slot.done) {
      return <CheckCircle2 size={size} color={color} strokeWidth={w} />;
    }
    return wrapIosPlanGlyph(
      "med",
      size,
      <Pill size={size} color={medDoseColor} strokeWidth={w} />,
    );
  }
  if (slot.source === "med") {
    if (slot.done) {
      return <CheckCircle2 size={size} color={color} strokeWidth={w} />;
    }
    return wrapIosPlanGlyph(
      "med",
      size,
      <Pill size={size} color={medDoseColor} strokeWidth={w} />,
    );
  }
  const g = (qt: QuickType, el: ReactElement) => wrapIosPlanGlyph(qt, size, el);
  switch (slot.slotKind) {
    case "time":
      return g("time", <Clock size={size} color={color} strokeWidth={w} />);
    case "step":
      return g("step", <StepDigitOneGlyph size={size} color={color} />);
    case "meal":
      return g(
        "meal",
        <UtensilsCrossed size={size} color={color} strokeWidth={w} />,
      );
    case "hydration":
      return g("hydration", <Droplets size={size} color={color} strokeWidth={w} />);
    case "exercise":
      return g(
        "exercise",
        <PersonStanding size={size} color={color} strokeWidth={w} />,
      );
    case "break":
      return g("break", <Coffee size={size} color={color} strokeWidth={w} />);
    case "reminder":
      return g("reminder", <Bell size={size} color={color} strokeWidth={w} />);
    case "resource":
      return g("resource", <Link2 size={size} color={color} strokeWidth={w} />);
    case "sleep":
      return g("sleep", <Moon size={size} color={color} strokeWidth={w} />);
    case "errand":
      return g("errand", <MapPin size={size} color={color} strokeWidth={w} />);
    case "place":
      return g("place", <Map size={size} color={color} strokeWidth={w} />);
    case "pickDate":
      return g("pickDate", <Calendar size={size} color={color} strokeWidth={w} />);
    case "hair":
      return g("hair", <Sparkles size={size} color={color} strokeWidth={w} />);
    case "call":
      return g("call", <Phone size={size} color={color} strokeWidth={w} />);
    case "transit":
      return g("transit", <TrainFront size={size} color={color} strokeWidth={w} />);
    case "memo":
      return g("memo", <StickyNote size={size} color={color} strokeWidth={w} />);
    case "social":
      if (isSocialPlatformId(slot.socialPlatform)) {
        return (
          <View
            style={{
              width: size,
              height: size,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <SocialBrandIcon
              platformId={slot.socialPlatform}
              size={Math.max(18, size - 2)}
              isDark={isDark}
              showPlate
            />
          </View>
        );
      }
      return g(
        "social",
        <MessagesSquare size={size} color={color} strokeWidth={w} />,
      );
    case "dysphoria":
    case "emoji":
      return null;
    case "task":
      return g("task", <ListTodo size={size} color={color} strokeWidth={w} />);
    case "med":
      return g(
        "med",
        <Pill size={size} color={medDoseColor} strokeWidth={w} />,
      );
    case "health_log":
      return <Heart size={size} color={color} strokeWidth={w} fill="none" />;
    case "supply_alert":
      return <Package size={size} color={color} strokeWidth={w} />;
    case "journal":
    case "other":
      return <StickyNote size={size} color={color} strokeWidth={w} />;
    default:
      return <StickyNote size={size} color={color} strokeWidth={w} />;
  }
});

/**
 * Picker + catalog: same as board for every `QuickType` (and label by type).
 * `tint` is optional: when set (e.g. in previews), it overrides board glyph color.
 */
export function boardPickerTypeIcon(
  t: QuickType,
  p: AppTheme,
  isDark: boolean,
  size: number,
  options?: { tintColor?: string; sheet?: boolean },
) {
  const c = (key: Parameters<typeof boardGlyphHex>[0]) =>
    options?.tintColor ?? boardGlyphHex(key, isDark);
  const w = sw(size);
  const g = (qt: QuickType, el: ReactElement, iosTint?: string) =>
    wrapIosPlanGlyph(qt, size, el, iosTint);
  switch (t) {
    case "time":
      return g("time", <Clock size={size} color={c("time")} strokeWidth={w} />);
    case "task":
      return g("task", <ListTodo size={size} color={c("task")} strokeWidth={w} />);
    case "med":
      return g(
        "med",
        <Pill size={size} color={p.hrt.rhythm.doseAccent} strokeWidth={w} />,
      );
    case "reminder":
      return g("reminder", <Bell size={size} color={c("reminder")} strokeWidth={w} />);
    case "meal":
      return g(
        "meal",
        <UtensilsCrossed size={size} color={c("meal")} strokeWidth={w} />,
      );
    case "exercise":
      return g(
        "exercise",
        <PersonStanding size={size} color={c("exercise")} strokeWidth={w} />,
      );
    case "hydration":
      return g("hydration", <Droplets size={size} color={c("hydration")} strokeWidth={w} />);
    case "break":
      return g("break", <Coffee size={size} color={c("break")} strokeWidth={w} />);
    case "sleep":
      return g("sleep", <Moon size={size} color={c("sleep")} strokeWidth={2} />);
    case "errand":
      return g("errand", <MapPin size={size} color={c("errand")} strokeWidth={w} />);
    case "place":
      return g("place", <Map size={size} color={c("place")} strokeWidth={w} />);
    case "call":
      return g("call", <Phone size={size} color={c("call")} strokeWidth={w} />);
    case "transit":
      return g("transit", <TrainFront size={size} color={c("transit")} strokeWidth={w} />);
    case "memo":
      return g("memo", <StickyNote size={size} color={c("memo")} strokeWidth={w} />);
    case "social":
      return g(
        "social",
        <MessagesSquare size={size} color={c("social")} strokeWidth={w} />,
      );
    case "pickDate":
      return g("pickDate", <Calendar size={size} color={c("pickDate")} strokeWidth={w} />);
    case "hair":
      return g("hair", <Sparkles size={size} color={c("hair")} strokeWidth={w} />);
    case "step": {
      const sheetAccent = p.hrt.rhythm.doseAccent;
      const stepCol = options?.sheet
        ? sheetAccent
        : isDark && !options?.tintColor
          ? "#FFFFFF"
          : c("step");
      const iosTint = options?.sheet ? sheetAccent : undefined;
      return g(
        "step",
        <StepDigitOneGlyph size={size} color={stepCol} isDark={isDark} />,
        iosTint,
      );
    }
    case "resource":
      return g("resource", <Link2 size={size} color={c("resource")} strokeWidth={w} />);
    case "dysphoria":
      return g(
        "dysphoria",
        <DysphoriaPairMark size={size} color={c("dysphoria")} strokeW={w} />,
      );
    case "emoji":
      return g("emoji", <EmojiTypeGlyph size={size} />);
    default:
      return <Sparkles size={size} color={p.inkMuted} strokeWidth={2} />;
  }
}
