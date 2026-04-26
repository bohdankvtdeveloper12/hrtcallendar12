import { useCallback, useMemo, useTransition } from "react";
import { InteractionManager } from "react-native";

import { buildAppTheme, type AppTheme } from "../styles/designTokens";
import { usePharmacy, type ThemeMode } from "../store/PharmacyContext";

export function usePalette(): {
  palette: AppTheme;
  isDark: boolean;
  toggleTheme: () => void;
  setThemeMode: (mode: ThemeMode) => void;
  /** True while a deferred theme update is still applying (concurrent React). */
  themeTransitionPending: boolean;
  startThemeTransition: (fn: () => void) => void;
} {
  const { preferences, setThemeMode: setThemeModeImmediate } = usePharmacy();
  const [themeTransitionPending, runThemeTransition] = useTransition();
  const isDark = preferences.themeMode === "dark";
  const palette = useMemo(
    () => buildAppTheme(isDark ? "dark" : "light"),
    [isDark],
  );

  const setThemeMode = useCallback(
    (mode: ThemeMode) => {
      if (preferences.themeMode === mode) return;
      InteractionManager.runAfterInteractions(() => {
        runThemeTransition(() => {
          setThemeModeImmediate(mode);
        });
      });
    },
    [preferences.themeMode, setThemeModeImmediate, runThemeTransition],
  );

  const toggleTheme = useCallback(() => {
    setThemeMode(isDark ? "light" : "dark");
  }, [isDark, setThemeMode]);

  const startThemeTransition = useCallback(
    (fn: () => void) => {
      InteractionManager.runAfterInteractions(() => {
        runThemeTransition(fn);
      });
    },
    [runThemeTransition],
  );

  return {
    palette,
    isDark,
    toggleTheme,
    setThemeMode,
    themeTransitionPending,
    startThemeTransition,
  };
}
