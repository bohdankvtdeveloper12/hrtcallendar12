import { memo } from "react";
import { StyleSheet, View } from "react-native";

import type { DayActivity } from "../../lib/dayActivity";
import { usePalette } from "../hooks/usePalette";
import DateStrip from "./DateStrip";

type Props = {
  paddingTop: number;
  selectedDate: string;
  onSelectDate: (d: string) => void;
  activityByDate: Record<string, DayActivity>;
  reduceMotion: boolean;
};

/** Date strip — parent supplies top safe-area padding. */
function BoardPlannerHeaderInner({
  paddingTop,
  selectedDate,
  onSelectDate,
  activityByDate,
  reduceMotion,
}: Props) {
  const { palette } = usePalette();
  return (
    <View
      style={[
        styles.head,
        {
          paddingTop,
          paddingHorizontal: palette.layout.tabScreenPadH,
        },
      ]}
    >
      <DateStrip
        variant="board"
        selected={selectedDate}
        onSelect={onSelectDate}
        activityByDate={activityByDate}
        reduceMotion={reduceMotion}
        showActivityDots
      />
    </View>
  );
}

export default memo(BoardPlannerHeaderInner);

const styles = StyleSheet.create({
  head: { marginBottom: 0 },
});
