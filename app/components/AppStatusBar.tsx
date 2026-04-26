import { StatusBar } from "expo-status-bar";

import { usePalette } from "../hooks/usePalette";

/** Single source for status bar style from theme preference */
export default function AppStatusBar() {
  const { isDark } = usePalette();
  return <StatusBar style={isDark ? "light" : "dark"} />;
}
