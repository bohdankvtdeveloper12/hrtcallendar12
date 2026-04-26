import type { SFSymbol } from "sf-symbols-typescript";

import type { QuickNode } from "../../lib/quickBoardStore";

/** Same names as the Plan (soft) board — `BoardNode` / iOS `SymbolView`. */
export function sfSymbolNameForIconType(
  iconType?: QuickNode["iconType"],
): SFSymbol {
  switch (iconType) {
    case "task":
      return "list.bullet";
    case "time":
      return "clock.fill";
    case "med":
      return "pills.fill";
    case "reminder":
      return "bell.fill";
    case "meal":
      return "fork.knife";
    case "exercise":
      return "figure.run";
    case "hydration":
      return "drop.fill";
    case "step":
      return "1.circle.fill";
    case "break":
      return "cup.and.saucer.fill";
    case "resource":
      return "link";
    case "sleep":
      return "moon.fill";
    case "errand":
      return "mappin.and.ellipse";
    case "place":
      return "map.fill";
    case "pickDate":
      return "calendar";
    case "hair":
      return "sparkles";
    case "call":
      return "phone.fill";
    case "transit":
      return "tram.fill";
    case "memo":
      return "note.text";
    case "social":
      return "bubble.left.and.bubble.right.fill";
    case "dysphoria":
      return "cloud.drizzle.fill";
    case "emoji":
      return "face.smiling";
    default:
      return "plus";
  }
}
