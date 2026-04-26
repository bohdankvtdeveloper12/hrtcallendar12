import { appHaptics } from "@/lib/appHaptics";
import { ImpactFeedbackStyle } from "expo-haptics";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import type { HairPhase, QuickType } from "../../lib/quickBoardStore";
import { usePalette } from "../hooks/usePalette";
import {
  BUBBLE_PICKER_GROUPS,
  BUBBLE_PICKER_QUICK,
  dedupeBubblePickerGroups,
  type BubblePickerGroupId,
} from "../lib/boardBubbleTypeCatalog";
import { boardPickerTypeIcon } from "../lib/boardTypeLucideGlyph";
import { SocialBrandIcon } from "../lib/socialPlatformBrandIcon";
import { withAlpha } from "../styles/designTokens";
type FilterKey = "all" | BubblePickerGroupId;

const FILTER_TABS: { id: FilterKey; label: string }[] = [
  { id: "all", label: "All" },
  { id: "essentials", label: "Core" },
  { id: "body", label: "Body" },
  { id: "meals", label: "Meals" },
  { id: "mood", label: "Mood" },
  { id: "rhythm", label: "Places" },
  { id: "people", label: "People" },
  { id: "social", label: "Social" },
  { id: "structure", label: "Layout" },
  { id: "hair", label: "Hair" },
];

const QUICK_CIRCLE = 64;
const BROWSE_CIRCLE = 64;
const BROWSE_STRIP = 78;
const BROWSE_V_PANEL = 288;

export type BoardBubbleSelectMeta = {
  hairPhase?: HairPhase;
  socialPlatform?: string;
};

type Props = {
  sessionKey: string;
  onSelectType: (type: QuickType, meta?: BoardBubbleSelectMeta) => void;
};

export function BoardBubbleTypePicker({ sessionKey, onSelectType }: Props) {
  const { palette, isDark } = usePalette();
  const [section, setSection] = useState<FilterKey>("all");
  const [browseViewportH, setBrowseViewportH] = useState(0);
  const [browseContentH, setBrowseContentH] = useState(0);

  useEffect(() => {
    setSection("all");
  }, [sessionKey]);

  useEffect(() => {
    setBrowseViewportH(0);
    setBrowseContentH(0);
  }, [sessionKey, section]);

  const lastPickRef = useRef<{ key: string; t: number } | null>(null);
  useEffect(() => {
    lastPickRef.current = null;
  }, [sessionKey]);

  const groupSource = useMemo(() => {
    if (section === "all") {
      return dedupeBubblePickerGroups(BUBBLE_PICKER_GROUPS);
    }
    return BUBBLE_PICKER_GROUPS;
  }, [section]);

  const visibleGroups = useMemo(() => {
    return groupSource
      .map((g) => {
        if (section !== "all" && section !== g.id) {
          return { ...g, items: [] as typeof g.items };
        }
        return g;
      })
      .filter((g) => g.items.length > 0);
  }, [section, groupSource]);

  const showPillGroupTitles = section === "all";
  const browseOverflows =
    browseViewportH > 0 && browseContentH > browseViewportH + 16;
  const showBrowseScrollRail = browseOverflows;

  const rose = palette.hrt.rhythm.doseAccent;
  const teal = palette.accent.teal;
  const lilac = palette.accent.lilac;

  const filterOnBg = withAlpha(rose, isDark ? 0.16 : 0.1);
  const filterIdleBg = isDark
    ? withAlpha(palette.surface.lilac, 0.55)
    : withAlpha(palette.surface.cream, 1);
  const filterIdleBorder = withAlpha(palette.outline.soft, 1);

  /** Same fill + ring as catalog tiles (reads like board nodes). */
  const nodeTileFill = isDark
    ? withAlpha(palette.surface.lilac, 0.5)
    : withAlpha("#FFFFFF", 0.98);
  const nodeTileRing = withAlpha(teal, isDark ? 0.32 : 0.22);
  const nodeTilePressed = isDark
    ? withAlpha(rose, 0.12)
    : withAlpha(rose, 0.08);

  const panelBg = isDark ? "#16131E" : "#F4F2F8";
  /** Brighter pink frame so the picker reads as a focused surface. */
  const panelBorder = withAlpha(palette.accent.pinkDark, isDark ? 0.88 : 0.62);
  const panelBorderGlow = withAlpha(rose, isDark ? 0.35 : 0.22);

  const onPick = useCallback(
    (t: QuickType, meta?: BoardBubbleSelectMeta) => {
      const k = `${sessionKey}|${t}|${meta?.hairPhase ?? ""}|${meta?.socialPlatform ?? ""}`;
      const now = Date.now();
      if (
        lastPickRef.current &&
        lastPickRef.current.key === k &&
        now - lastPickRef.current.t < 480
      ) {
        return;
      }
      lastPickRef.current = { key: k, t: now };
      if (Platform.OS !== "web") {
        appHaptics.impactAsync(ImpactFeedbackStyle.Medium).catch(() => {});
      }
      onSelectType(t, meta);
    },
    [onSelectType, sessionKey],
  );

  return (
    <View style={styles.root}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
        keyboardShouldPersistTaps="handled"
      >
        {FILTER_TABS.map((tab) => {
          const on = section === tab.id;
          return (
            <View key={tab.id} style={styles.filterChipWrap}>
            <Pressable
              onPress={() => {
                if (Platform.OS !== "web") {
                  appHaptics.selectionAsync().catch(() => {});
                }
                setSection(tab.id);
              }}
              style={({ pressed }) => [
                styles.filterChip,
                {
                  borderWidth: on ? 2 : 1,
                  borderColor: on ? rose : filterIdleBorder,
                  backgroundColor: on ? filterOnBg : filterIdleBg,
                  opacity: pressed ? 0.9 : 1,
                },
              ]}
            >
              <Text
                style={[
                  styles.filterChipTxt,
                  { color: on ? rose : palette.inkMuted },
                ]}
                numberOfLines={1}
              >
                {tab.label}
              </Text>
            </Pressable>
            </View>
          );
        })}
      </ScrollView>

      <View
        style={[
          styles.flatPanel,
          {
            backgroundColor: panelBg,
            borderColor: panelBorder,
            ...(Platform.OS === "ios"
              ? {
                  shadowColor: panelBorderGlow,
                  shadowOpacity: 0.55,
                  shadowRadius: 12,
                  shadowOffset: { width: 0, height: 4 },
                }
              : { elevation: 5 }),
          },
        ]}
      >
        <View style={styles.flatPanelInner}>
          <View style={styles.quickRow}>
            {BUBBLE_PICKER_QUICK.map((b) => (
              <View key={b.type} style={styles.quickItem}>
                <View style={styles.quickEssentialWrap}>
                  <Pressable
                    onPress={() => onPick(b.type)}
                    style={({ pressed }) => [
                      styles.quickCircle,
                      {
                        width: QUICK_CIRCLE,
                        height: QUICK_CIRCLE,
                        borderRadius: QUICK_CIRCLE / 2,
                        borderColor: nodeTileRing,
                        backgroundColor: pressed ? nodeTilePressed : nodeTileFill,
                        opacity: pressed ? 0.92 : 1,
                      },
                    ]}
                    hitSlop={{ top: 4, bottom: 4, left: 2, right: 2 }}
                    accessibilityRole="button"
                    accessibilityLabel={`${b.label}, essential`}
                    accessibilityHint="Adds this bubble type and opens details"
                  >
                    {boardPickerTypeIcon(b.type, palette, isDark, 28, {
                      sheet: true,
                    })}
                  </Pressable>
                  <View
                    style={[
                      styles.essentialDot,
                      {
                        backgroundColor: rose,
                        borderColor: panelBg,
                      },
                    ]}
                    accessibilityElementsHidden
                  />
                </View>
                <Text
                  style={[styles.quickCellLabel, { color: palette.ink }]}
                  numberOfLines={1}
                >
                  {b.label}
                </Text>
              </View>
            ))}
          </View>
        </View>
      </View>

      <View style={styles.sectionSpacer} />

      <View
        style={[
          styles.flatPanel,
          styles.flatPanelBrowse,
          {
            backgroundColor: panelBg,
            borderColor: panelBorder,
            ...(Platform.OS === "ios"
              ? {
                  shadowColor: panelBorderGlow,
                  shadowOpacity: 0.55,
                  shadowRadius: 12,
                  shadowOffset: { width: 0, height: 4 },
                }
              : { elevation: 5 }),
          },
        ]}
      >
        <View style={[styles.flatPanelInner, styles.browsePanelPad]}>
          <View style={styles.browseScrollWrap}>
            <ScrollView
              style={styles.browsePanel}
              contentContainerStyle={styles.browsePanelContent}
              nestedScrollEnabled
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              bounces
              accessibilityLabel="Bubble types"
              accessibilityHint="Scroll vertically for more categories"
              onLayout={(e) => {
                setBrowseViewportH(e.nativeEvent.layout.height);
              }}
              onContentSizeChange={(_, h) => setBrowseContentH(h)}
            >
              {visibleGroups.map((g, gi) => (
                <View
                  key={g.id}
                  style={[
                    styles.pillGroup,
                    gi < visibleGroups.length - 1 && styles.pillGroupDivider,
                    {
                      borderBottomColor: withAlpha(palette.outline.soft, 0.85),
                    },
                  ]}
                >
                  {showPillGroupTitles ? (
                    <Text
                      style={[styles.pillGroupLabel, { color: palette.inkMuted }]}
                    >
                      {g.title}
                    </Text>
                  ) : null}
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.typeTileRowContent}
                    nestedScrollEnabled
                    keyboardShouldPersistTaps="handled"
                  >
                    {g.items.map((it) => (
                      <View
                        key={
                          it.hairPhase
                            ? `hair-${it.hairPhase}`
                            : it.socialPlatform
                              ? `soc-${it.socialPlatform}`
                              : `${it.type}-${it.label}`
                        }
                        style={[styles.typeTileCol, { width: BROWSE_STRIP }]}
                      >
                        <Pressable
                          onPress={() =>
                            onPick(
                              it.type,
                              it.hairPhase != null
                                ? { hairPhase: it.hairPhase }
                                : it.socialPlatform != null
                                  ? { socialPlatform: it.socialPlatform }
                                  : undefined,
                            )
                          }
                          style={({ pressed }) => [
                            styles.typeTileCircle,
                            {
                              width: BROWSE_CIRCLE,
                              height: BROWSE_CIRCLE,
                              borderRadius: BROWSE_CIRCLE / 2,
                              borderColor: nodeTileRing,
                              backgroundColor: pressed
                                ? nodeTilePressed
                                : nodeTileFill,
                              opacity: pressed ? 0.92 : 1,
                            },
                          ]}
                          hitSlop={{ top: 2, bottom: 2, left: 0, right: 0 }}
                          accessibilityRole="button"
                          accessibilityLabel={it.label}
                          accessibilityHint="Select this bubble type for the new node"
                        >
                          {it.socialPlatform ? (
                            <SocialBrandIcon
                              platformId={it.socialPlatform}
                              size={Math.round(BROWSE_CIRCLE * (31 / 58))}
                              isDark={isDark}
                              showPlate={false}
                            />
                          ) : (
                            boardPickerTypeIcon(it.type, palette, isDark, 26, {
                              sheet: true,
                            })
                          )}
                        </Pressable>
                        <Text
                          style={[styles.typeTileLabel, { color: palette.ink }]}
                          numberOfLines={1}
                          ellipsizeMode="tail"
                        >
                          {it.label}
                        </Text>
                      </View>
                    ))}
                  </ScrollView>
                </View>
              ))}
            </ScrollView>
            {showBrowseScrollRail ? (
              <View style={styles.scrollRailSlot} pointerEvents="none">
                <View
                  style={[
                    styles.scrollRailBar,
                    { backgroundColor: withAlpha(rose, isDark ? 0.35 : 0.22) },
                  ]}
                />
              </View>
            ) : null}
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { width: "100%", paddingTop: 2, paddingBottom: 6 },
  flatPanel: {
    marginTop: 10,
    alignSelf: "stretch",
    borderRadius: 16,
    borderWidth: 2,
    overflow: "hidden",
  },
  flatPanelBrowse: {
    marginTop: 8,
  },
  flatPanelInner: {
    paddingHorizontal: 10,
    paddingVertical: 12,
  },
  browsePanelPad: {
    paddingTop: 8,
    paddingBottom: 4,
  },
  sectionSpacer: {
    height: 4,
  },
  browseScrollWrap: {
    position: "relative",
    height: BROWSE_V_PANEL,
    borderRadius: 12,
    overflow: "hidden",
  },
  scrollRailSlot: {
    position: "absolute",
    right: 5,
    top: 8,
    bottom: 8,
    width: 4,
    justifyContent: "flex-start",
    alignItems: "center",
  },
  scrollRailBar: {
    flex: 1,
    width: "100%",
    borderRadius: 2,
  },
  filterRow: { flexDirection: "row", flexWrap: "nowrap", paddingBottom: 8, paddingRight: 2, paddingTop: 2 },
  filterChipWrap: { marginRight: 8 },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    minHeight: 40,
    justifyContent: "center",
    alignItems: "center",
  },
  filterChipTxt: { fontSize: 14, fontWeight: "800", letterSpacing: 0.2 },
  quickRow: { flexDirection: "row", justifyContent: "space-between" },
  quickItem: { flex: 1, minWidth: 0, alignItems: "center", paddingHorizontal: 2 },
  quickEssentialWrap: {
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },
  essentialDot: {
    position: "absolute",
    top: 2,
    right: 2,
    width: 9,
    height: 9,
    borderRadius: 5,
    borderWidth: 2,
  },
  quickCircle: {
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  quickCellLabel: {
    fontSize: 12,
    fontWeight: "800",
    textAlign: "center",
    marginTop: 8,
    letterSpacing: -0.15,
  },
  browsePanel: {
    height: BROWSE_V_PANEL,
    paddingRight: 14,
  },
  browsePanelContent: { paddingBottom: 12 },
  pillGroup: {
    paddingTop: 6,
    paddingBottom: 8,
    paddingHorizontal: 2,
    marginBottom: 0,
  },
  pillGroupDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  pillGroupLabel: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.05,
    textTransform: "uppercase",
    marginBottom: 6,
    opacity: 0.92,
  },
  typeTileRowContent: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingRight: 4,
    paddingLeft: 0,
    paddingVertical: 0,
  },
  typeTileCol: { alignItems: "center", marginRight: 5 },
  typeTileCircle: {
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  typeTileLabel: {
    fontSize: 11,
    fontWeight: "800",
    textAlign: "center",
    marginTop: 4,
    width: "100%",
    lineHeight: 14,
  },
});
