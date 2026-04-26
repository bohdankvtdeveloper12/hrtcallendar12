/**
 * Pharmacy Y2K — light: HRT calendar — bright blush paper, soft pink primaries, sky/lavender
 * accents; airy shadows (pink-tinted) and cool-warm mesh. Dark: cozy plum with warm highlights.
 */

export type ThemeName = "light" | "dark";

export const semanticLight = {
  background: "#FFFAFC",
  foreground: "#3D3848",
  card: "#FFFFFF",
  cardForeground: "#3D3848",
  popover: "#FFFFFF",
  popoverForeground: "#3D3848",
  primary: "#F078B8",
  primaryForeground: "#FFFFFF",
  secondary: "#5CC8F0",
  secondaryForeground: "#0A3040",
  muted: "#F8F2F6",
  mutedForeground: "#756882",
  accent: "#FFF0F7",
  accentForeground: "#4A4052",
  destructive: "#E86888",
  destructiveForeground: "#FFFFFF",
  border: "#F0DCE8",
  input: "#FFFCFD",
  ring: "#E8A8D0",
  chart1: "#F078B8",
  chart2: "#5CC8F0",
  chart3: "#FFB8D8",
  chart4: "#B898F0",
  chart5: "#78E0F0",
  sidebar: "#FFFAFC",
  sidebarForeground: "#3D3848",
  shadowPink: "rgba(240, 150, 195, 0.2)",
} as const;

export const semanticDark = {
  background: "#16131C",
  foreground: "#F4F0FA",
  card: "#221E2C",
  cardForeground: "#F4F0FA",
  popover: "#221E2C",
  popoverForeground: "#F4F0FA",
  primary: "#E8A0C8",
  primaryForeground: "#1A1520",
  secondary: "#6BA8BC",
  secondaryForeground: "#0D1118",
  muted: "#323042",
  mutedForeground: "#B8B0CC",
  accent: "#C890B8",
  accentForeground: "#F4F0FA",
  destructive: "#E08088",
  destructiveForeground: "#1A1520",
  border: "#3D3848",
  input: "#2A2635",
  ring: "#7EC8D8",
  chart1: "#E8A0C8",
  chart2: "#7EC8D8",
  chart3: "#C890B8",
  chart4: "#9090D0",
  chart5: "#5A6078",
  sidebar: "#141018",
  sidebarForeground: "#E8E0F0",
  shadowPink: "rgba(120, 90, 140, 0.45)",
} as const;

const radius = {
  card: 20,
  /** Hero cards / calendar shell */
  glassLg: 26,
  glassSheet: 24,
  pill: 18,
  input: 14,
  round: 999,
  button: 16,
  tab: 16,
} as const;

const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
} as const;

/** Rhythm: screen vs board stack */
const layout = {
  screenGutter: 18,
  screenGutterNarrow: 14,
  /** Board tab: clock bar, date rail, and canvas share this horizontal inset */
  boardStackH: 8,
  /**
   * Today / Plan / Account scroll content + board planner chrome — one inset from
   * the screen edge so `AppShellTabHeader` and date rails line up across tabs.
   */
  tabScreenPadH: 16,
  /** Pixels added to safe-area top for the first chrome row on scroll tabs + board */
  tabScreenPadTopExtra: 10,
  /** Tight vertical gap under clock on Board */
  belowChrome: 3,
  /** Date rail bottom margin before canvas */
  dateRailToCanvas: 3,
} as const;

export function withAlpha(hex: string, alpha: number): string {
  const h = hex.replace("#", "");
  if (h.length !== 6) return hex;
  const a = Math.round(Math.min(255, Math.max(0, alpha * 255)));
  return `#${h}${a.toString(16).padStart(2, "0")}`;
}

/** Maps semantic tokens → surfaces, glass, ink, shadows */
export function buildAppTheme(mode: ThemeName) {
  const s = mode === "dark" ? semanticDark : semanticLight;
  const isDark = mode === "dark";

  const meshA = isDark ? "#1C2434" : "#FFF2F8";
  const meshB = isDark ? "#241C2C" : "#F5F0FF";
  const meshC = isDark ? "#181C28" : "#E8F4FF";

  const glassFrost = isDark
    ? "rgba(40, 36, 52, 0.58)"
    : "rgba(255, 255, 255, 0.66)";
  const glassFrostStrong = isDark
    ? "rgba(34, 30, 44, 0.88)"
    : "rgba(255, 253, 255, 0.88)";
  const glassStroke = isDark
    ? "rgba(232, 224, 248, 0.12)"
    : "rgba(230, 190, 215, 0.22)";
  /** Softer rim for floating glass (dock, canvas) — less “cutout”, more melt */
  const glassStrokeAiry = isDark
    ? "rgba(240, 232, 255, 0.09)"
    : "rgba(255, 255, 255, 0.38)";
  const glassTintPink = isDark
    ? "rgba(232, 160, 200, 0.14)"
    : "rgba(255, 170, 210, 0.16)";
  const glassTintBlue = isDark
    ? "rgba(126, 200, 216, 0.14)"
    : "rgba(120, 210, 250, 0.14)";
  const glassTintLavender = isDark
    ? "rgba(180, 170, 220, 0.10)"
    : "rgba(210, 185, 255, 0.15)";

  const outlineSoft = isDark ? s.border : withAlpha(s.border, 0.45);
  const outlineColor = isDark ? s.border : "#B8A0C0";

  /** Light: soft rose-lilac lift (diffuse), not heavy gray-violet */
  const shadowColor = isDark ? "#0A0810" : "#E8B8D0";
  const stickerTint = isDark
    ? "rgba(60, 50, 80, 0.75)"
    : "rgba(230, 160, 200, 0.32)";

  /** Calmer surfaces for clinical / supportive copy */
  const clinicalSurface = isDark
    ? "rgba(52, 58, 72, 0.5)"
    : "rgba(228, 242, 252, 0.94)";
  const clinicalInk = isDark ? "#B4C4D4" : "#2E4A58";
  const clinicalBorder = isDark
    ? "rgba(126, 200, 216, 0.22)"
    : "rgba(100, 190, 225, 0.26)";

  /** Mood chips: low = warm grounded tones → high = rose–lavender lift (no harsh red) */
  const moodFromTo = {
    1: {
      from: isDark ? "#3D3630" : "#FCF0E6",
      to: isDark ? "#2E302C" : "#F5E0D4",
    },
    2: {
      from: isDark ? "#423A32" : "#FAEAD8",
      to: isDark ? "#323A34" : "#E0F0E4",
    },
    3: {
      from: isDark ? "#3A3640" : "#F5ECF8",
      to: isDark ? "#303838" : "#E4F0EA",
    },
    4: {
      from: isDark ? "#403648" : "#FFE8F2",
      to: isDark ? "#383448" : "#E8E0FC",
    },
    5: {
      from: isDark ? "#483648" : "#FFF0FA",
      to: isDark ? "#403058" : "#F0E0FF",
    },
  } as const;

  /** Energy: cooler blues at low → mint/teal lift at high */
  const energyFromTo = {
    1: {
      from: isDark ? "#2C3438" : "#EEF6FC",
      to: isDark ? "#242830" : "#E0EAF4",
    },
    2: {
      from: isDark ? "#2C3840" : "#E4F2FC",
      to: isDark ? "#243038" : "#D4E8F8",
    },
    3: {
      from: isDark ? "#2C4048" : "#DCF6FC",
      to: isDark ? "#243840" : "#C4ECF8",
    },
    4: {
      from: isDark ? "#284848" : "#D4FCF4",
      to: isDark ? "#224040" : "#B8F8E8",
    },
    5: {
      from: isDark ? "#244848" : "#C8FCF0",
      to: isDark ? "#1C403C" : "#90F0DC",
    },
  } as const;

  /** Board spawn tints — theme-derived pastels (not ad-hoc only in main) */
  const linkClusterTints = isDark
    ? [
        withAlpha(s.primary, 0.22),
        withAlpha(s.chart2, 0.2),
        withAlpha(s.chart4, 0.2),
        withAlpha(s.chart3, 0.18),
        withAlpha(s.chart5, 0.22),
        withAlpha(s.ring, 0.16),
      ]
    : [
        withAlpha(s.primary, 0.2),
        withAlpha(s.chart2, 0.22),
        withAlpha(s.chart4, 0.18),
        withAlpha(s.chart3, 0.35),
        withAlpha(s.chart5, 0.2),
        withAlpha(s.accent, 0.55),
      ];

  type OriginKey = "pharmacy" | "board" | "health" | "supply" | "journal";
  const timelineOrigin: Record<
    OriginKey,
    { bg: string; border: string; text: string }
  > = {
    pharmacy: {
      bg: isDark ? "rgba(240, 160, 200, 0.16)" : "rgba(255, 175, 210, 0.2)",
      border: isDark ? "rgba(240, 160, 200, 0.38)" : "rgba(245, 150, 195, 0.4)",
      text: isDark ? "#F0B8D8" : "#C84888",
    },
    board: {
      bg: isDark ? "rgba(180, 160, 240, 0.16)" : "rgba(215, 190, 255, 0.2)",
      border: isDark
        ? "rgba(180, 160, 240, 0.36)"
        : "rgba(190, 165, 245, 0.38)",
      text: isDark ? "#DDD6FE" : "#7858C0",
    },
    health: {
      bg: isDark ? "rgba(110, 200, 180, 0.14)" : "rgba(120, 230, 210, 0.16)",
      border: isDark ? "rgba(110, 200, 180, 0.32)" : "rgba(90, 210, 190, 0.34)",
      text: isDark ? "#99F6E4" : "#0A9888",
    },
    supply: {
      bg: isDark ? "rgba(250, 200, 120, 0.14)" : "rgba(255, 215, 140, 0.2)",
      border: isDark
        ? "rgba(250, 200, 120, 0.35)"
        : "rgba(250, 195, 110, 0.38)",
      text: isDark ? "#FDE68A" : "#C07810",
    },
    journal: {
      bg: isDark ? "rgba(148, 163, 184, 0.14)" : "rgba(190, 175, 210, 0.12)",
      border: isDark
        ? "rgba(148, 163, 184, 0.28)"
        : "rgba(170, 150, 195, 0.22)",
      text: s.mutedForeground,
    },
  };

  return {
    bg: {
      screen: s.background,
      subtle: isDark ? "#121018" : withAlpha(s.background, 0.94),
      washTop: meshA,
      meshTop: meshA,
      meshMid: meshB,
      meshBottom: meshC,
      void: isDark ? "#0C0A10" : "#F5EEF8",
    },
    surface: {
      white: s.card,
      cream: s.muted,
      pink: isDark ? "#3A3048" : withAlpha(s.primary, 0.12),
      pinkSoft: isDark ? "#342838" : withAlpha(s.primary, 0.15),
      yellow: isDark ? "#3A3428" : s.accent,
      mint: isDark ? "#1E3834" : "#B8F0E0",
      sky: isDark ? "#1E343E" : "#B0E8FC",
      lilac: isDark ? "#302848" : "#E8D8FC",
      chrome: isDark ? s.card : s.popover,
      chromeEdge: isDark ? "rgba(255,255,255,0.08)" : "rgba(255,255,255,0.9)",
    },
    ink: s.foreground,
    inkMuted: s.mutedForeground,
    inkFaint: isDark ? "#9088A0" : "#A098B8",
    accent: {
      pink: s.primary,
      pinkDark: isDark ? "#F0B8D8" : "#D06098",
      coral: s.destructive,
      yellow: isDark ? s.primary : "#E8B040",
      mint: isDark ? "#6EE8C8" : "#58D0B0",
      teal: s.chart2,
      lilac: s.chart4,
      holo: s.ring,
      chrome: s.secondary,
    },
    glass: {
      frost: glassFrost,
      frostStrong: glassFrostStrong,
      stroke: glassStroke,
      strokeAiry: glassStrokeAiry,
      strokeDeep: isDark ? "rgba(0,0,0,0.45)" : "rgba(200, 150, 190, 0.08)",
      tintPink: glassTintPink,
      tintBlue: glassTintBlue,
      tintLavender: glassTintLavender,
      sheenTop: isDark ? "rgba(255,255,255,0.10)" : "rgba(255,255,255,0.72)",
      sheenBottom: isDark ? "rgba(0,0,0,0.15)" : "rgba(255, 190, 220, 0.14)",
    },
    outline: {
      width: 2 as const,
      color: outlineColor,
      soft: outlineSoft,
      chrome: isDark ? s.ring : "#C8B0E0",
    },
    radius,
    space,
    layout,
    shadowSoft: {
      shadowColor,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: isDark ? 0.4 : 0.07,
      shadowRadius: 20,
      elevation: 4,
    },
    /** Large diffuse lift — avoids a sharp “top edge” shadow on glass sheets */
    shadowGlassAmbient: {
      shadowColor,
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: isDark ? 0.2 : 0.045,
      shadowRadius: 32,
      elevation: 3,
    },
    shadowMd: {
      shadowColor,
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: isDark ? 0.42 : 0.09,
      shadowRadius: 28,
      elevation: 8,
    },
    stickerShadow: {
      shadowColor: stickerTint,
      shadowOffset: { width: 3, height: 3 },
      shadowOpacity: isDark ? 0.85 : 0.42,
      shadowRadius: 0,
      elevation: 6,
    },
    stickerShadowSm: {
      shadowColor: stickerTint,
      shadowOffset: { width: 2, height: 2 },
      shadowOpacity: isDark ? 0.8 : 0.38,
      shadowRadius: 0,
      elevation: 4,
    },
    glowPink: {
      shadowColor: s.primary,
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: isDark ? 0.45 : 0.28,
      shadowRadius: 22,
      elevation: 12,
    },
    /**
     * Tokenized blur / glass tuning (Cygnis-style design system: one source of truth,
     * Android slightly softer blur for GPU headroom).
     */
    liquidGlass: {
      androidBlurMul: 0.88,
      shell: { light: 60, dark: 52 },
      dateStripShell: { light: 58, dark: 48 },
      trash: { light: 36, dark: 28 },
      calButton: { light: 28, dark: 22 },
      dateChipGlass: { light: 46, dark: 40 },
      dateChipIdle: { light: 40, dark: 36 },
      themeTrack: { light: 56, dark: 46 },
      themeThumb: { light: 42, dark: 32 },
      button: { light: 42, dark: 40 },
      nodeFallback: { light: 44, dark: 36 },
    },
    /** HRT Calendar: clinical trust, rhythm accents, mood/energy chips, timeline provenance */
    hrt: {
      clinical: {
        surface: clinicalSurface,
        ink: clinicalInk,
        border: clinicalBorder,
      },
      rhythm: {
        timeAnchor: s.chart2,
        doseAccent: s.primary,
      },
      moodLevel: moodFromTo,
      energyLevel: energyFromTo,
      linkClusterTints,
      timelineOrigin,
    },
    semantic: s,
    /** For tints that differ by appearance without passing booleans everywhere */
    colorway: isDark ? ("dark" as const) : ("light" as const),
  };
}

export type AppTheme = ReturnType<typeof buildAppTheme>;
