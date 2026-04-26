import { Platform } from "react-native";
import * as SplashScreen from "expo-splash-screen";

/**
 * Keep the native splash until JS calls `hideAsync` after the animated handoff.
 * No-op on web. `setOptions` may no-op in Expo Go (dev client uses it).
 */
if (Platform.OS !== "web") {
  try {
    SplashScreen.setOptions({ fade: true, duration: 420 });
  } catch {
    /* Expo Go */
  }
  void SplashScreen.preventAutoHideAsync();
}
