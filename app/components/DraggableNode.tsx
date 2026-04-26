import React from "react";
import { Text, View, StyleSheet } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
} from "react-native-reanimated";
import { Gesture, GestureDetector } from "react-native-gesture-handler";

export default function DraggableNode({ type }: { type: string }) {
  const x = useSharedValue(120);
  const y = useSharedValue(200);

  const startX = useSharedValue(0);
  const startY = useSharedValue(0);

  const pan = Gesture.Pan()
    .onBegin(() => {
      startX.value = x.value;
      startY.value = y.value;
    })
    .onUpdate((e) => {
      x.value = startX.value + e.translationX;
      y.value = startY.value + e.translationY;
    });

  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }],
  }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[styles.card, style]}>
        {type === "todo" && <Todo />}
        {type === "calendar" && <CalendarMini />}
        {type === "pharmacy" && <Pharmacy />}
      </Animated.View>
    </GestureDetector>
  );
}

function Todo() {
  return (
    <View>
      <Text style={styles.title}>Todo</Text>
      <Text style={styles.sub}>Tap to edit tasks</Text>
    </View>
  );
}

function CalendarMini() {
  const days = Array.from({ length: 7 }).map((_, i) => i + 1);

  return (
    <View>
      <Text style={styles.title}>Calendar</Text>

      <View style={{ flexDirection: "row", gap: 6 }}>
        {days.map((d) => (
          <View key={d} style={styles.day}>
            <Text style={{ color: "white" }}>{d}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function Pharmacy() {
  return (
    <View>
      <Text style={styles.title}>Pharmacy</Text>

      <View style={styles.meds}>
        <Text style={styles.med}>• Ibuprofen - 200mg</Text>
        <Text style={styles.med}>• Vitamin D - daily</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    position: "absolute",
    width: 160,
    padding: 14,
    borderRadius: 16,
    backgroundColor: "#111827",
    borderWidth: 1,
    borderColor: "#1f2937",
  },

  title: {
    color: "white",
    fontWeight: "700",
    marginBottom: 6,
  },

  sub: {
    color: "#9ca3af",
    fontSize: 12,
  },

  day: {
    width: 22,
    height: 22,
    borderRadius: 6,
    backgroundColor: "#2563eb",
    justifyContent: "center",
    alignItems: "center",
  },

  meds: {
    marginTop: 6,
  },

  med: {
    color: "#d1d5db",
    fontSize: 12,
  },
});