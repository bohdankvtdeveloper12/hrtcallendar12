import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

import { getBridgeHapticsEnabled } from "./appPreferencesBridge";

/** Respects Settings → Haptics (and no-ops on web). */
export const appHaptics = {
  async impactAsync(style: Haptics.ImpactFeedbackStyle) {
    if (Platform.OS === "web") return;
    if (!getBridgeHapticsEnabled()) return;
    await Haptics.impactAsync(style).catch(() => {});
  },
  async notificationAsync(type: Haptics.NotificationFeedbackType) {
    if (Platform.OS === "web") return;
    if (!getBridgeHapticsEnabled()) return;
    await Haptics.notificationAsync(type).catch(() => {});
  },
  async selectionAsync() {
    if (Platform.OS === "web") return;
    if (!getBridgeHapticsEnabled()) return;
    await Haptics.selectionAsync().catch(() => {});
  },
};
