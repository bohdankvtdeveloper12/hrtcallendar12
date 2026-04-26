import React from "react";
import { Pressable, StyleSheet } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
} from "react-native-reanimated";
import {
  Gesture,
  GestureDetector,
} from "react-native-gesture-handler";

export default function DraggableIcon({ onPress }: { onPress: () => void }) {
  const x = useSharedValue(150);
  const y = useSharedValue(150);

  const offsetX = useSharedValue(0);
  const offsetY = useSharedValue(0);

  const pan = Gesture.Pan()
    .onBegin(() => {
      offsetX.value = x.value;
      offsetY.value = y.value;
    })
    .onUpdate(event => {
      x.value = offsetX.value + event.translationX;
      y.value = offsetY.value + event.translationY;
    })
    .runOnJS(true);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }],
  }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[styles.icon, animatedStyle]}>
        <Pressable onPress={onPress} style={styles.inner} />
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  icon: {
    position: "absolute",
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#fff",
    justifyContent: "center",
    alignItems: "center",
  },
  inner: {
    width: 40,
    height: 40,
    backgroundColor: "#3A6EF6",
    borderRadius: 20,
  },
});