import {
  Calendar,
  type LucideIcon,
  Moon,
  Sun,
  Sunrise,
  Sunset,
} from "lucide-react-native";

export type TodayHeaderDaypart = {
  Icon: LucideIcon;
  /** VoiceOver / accessibility */
  a11yLabel: string;
};

/**
 * Picks a consistent icon for “right now” on the device (local time zone, local clock).
 * Used only when the user is viewing **today** on the Today tab.
 */
export function getDaypartForDate(now: Date): TodayHeaderDaypart {
  const h = now.getHours();
  if (h >= 5 && h < 8) {
    return { Icon: Sunrise, a11yLabel: "Early morning" };
  }
  if (h >= 8 && h < 16) {
    return { Icon: Sun, a11yLabel: "Daytime" };
  }
  if (h >= 16 && h < 20) {
    return { Icon: Sunset, a11yLabel: "Evening" };
  }
  return { Icon: Moon, a11yLabel: "Night" };
}

/** When browsing another calendar day, a neutral “date” mark — same size slot as daypart. */
export function getBrowseDayIconInfo(): TodayHeaderDaypart {
  return { Icon: Calendar, a11yLabel: "Selected day" };
}
