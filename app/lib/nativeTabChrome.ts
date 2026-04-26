/**
 * Tokens shared between Expo Router `NativeTabs` styling and board nodes so chrome
 * stays one visual system (see app/(tabs)/_layout.tsx).
 */
import { DynamicColorIOS, Platform, type ColorValue } from "react-native";

import type { QuickType } from "../../lib/quickBoardStore";
import { boardGlyphHex } from "../styles/boardGlyphPalette";
import {
  semanticDark,
  semanticLight,
  type AppTheme,
} from "../styles/designTokens";

function rgbaFromHex(hex: string, alpha: number): string {
  const h = hex.replace("#", "");
  if (h.length !== 6) return `rgba(214, 90, 158, ${alpha})`;
  const r = Number.parseInt(h.slice(0, 2), 16);
  const g = Number.parseInt(h.slice(2, 4), 16);
  const b = Number.parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

/** Callstack `LiquidGlassView` tint — same accent family as NativeTabs `tintColor`. */
export function boardNodeLiquidGlassTint(palette: AppTheme): string {
  return rgbaFromHex(palette.accent.pinkDark, 0.12);
}

/** New / untyped bubble ring — aligned with tab bar accent pink. */
export function boardNodeDraftBorderColor(palette: AppTheme): string {
  return rgbaFromHex(palette.accent.pink, 0.5);
}

/**
 * iOS: `DynamicColorIOS` so glyphs track appearance like native tab icons in liquid glass.
 * Only used when rendering SF Symbols on iOS; other platforms use Lucide hex colors.
 */
export function iosBoardGlyphTint(iconType?: QuickType): ColorValue {
  if (Platform.OS !== "ios") {
    return semanticLight.mutedForeground;
  }
  switch (iconType) {
    case "task":
      return DynamicColorIOS({
        light: boardGlyphHex("task", false),
        dark: boardGlyphHex("task", true),
      });
    case "time":
      return DynamicColorIOS({
        light: boardGlyphHex("time", false),
        dark: boardGlyphHex("time", true),
      });
    case "med":
      return DynamicColorIOS({
        light: semanticLight.primary,
        dark: semanticDark.primary,
      });
    case "reminder":
      return DynamicColorIOS({
        light: boardGlyphHex("reminder", false),
        dark: boardGlyphHex("reminder", true),
      });
    case "meal":
      return DynamicColorIOS({
        light: boardGlyphHex("meal", false),
        dark: boardGlyphHex("meal", true),
      });
    case "exercise":
      return DynamicColorIOS({
        light: boardGlyphHex("exercise", false),
        dark: boardGlyphHex("exercise", true),
      });
    case "hydration":
      return DynamicColorIOS({
        light: boardGlyphHex("hydration", false),
        dark: boardGlyphHex("hydration", true),
      });
    case "step":
      return DynamicColorIOS({
        light: boardGlyphHex("step", false),
        dark: boardGlyphHex("step", true),
      });
    case "break":
      return DynamicColorIOS({
        light: boardGlyphHex("break", false),
        dark: boardGlyphHex("break", true),
      });
    case "resource":
      return DynamicColorIOS({
        light: boardGlyphHex("resource", false),
        dark: boardGlyphHex("resource", true),
      });
    case "sleep":
      return DynamicColorIOS({
        light: boardGlyphHex("sleep", false),
        dark: boardGlyphHex("sleep", true),
      });
    case "errand":
      return DynamicColorIOS({
        light: boardGlyphHex("errand", false),
        dark: boardGlyphHex("errand", true),
      });
    case "place":
      return DynamicColorIOS({
        light: boardGlyphHex("place", false),
        dark: boardGlyphHex("place", true),
      });
    case "pickDate":
      return DynamicColorIOS({
        light: boardGlyphHex("pickDate", false),
        dark: boardGlyphHex("pickDate", true),
      });
    case "hair":
      return DynamicColorIOS({
        light: boardGlyphHex("hair", false),
        dark: boardGlyphHex("hair", true),
      });
    case "call":
      return DynamicColorIOS({
        light: boardGlyphHex("call", false),
        dark: boardGlyphHex("call", true),
      });
    case "transit":
      return DynamicColorIOS({
        light: boardGlyphHex("transit", false),
        dark: boardGlyphHex("transit", true),
      });
    case "memo":
      return DynamicColorIOS({
        light: boardGlyphHex("memo", false),
        dark: boardGlyphHex("memo", true),
      });
    case "social":
      return DynamicColorIOS({
        light: boardGlyphHex("social", false),
        dark: boardGlyphHex("social", true),
      });
    case "dysphoria":
      return DynamicColorIOS({
        light: boardGlyphHex("dysphoria", false),
        dark: boardGlyphHex("dysphoria", true),
      });
    case "emoji":
      return DynamicColorIOS({
        light: boardGlyphHex("emoji", false),
        dark: boardGlyphHex("emoji", true),
      });
    default:
      return DynamicColorIOS({
        light: boardGlyphHex(undefined, false),
        dark: boardGlyphHex(undefined, true),
      });
  }
}
