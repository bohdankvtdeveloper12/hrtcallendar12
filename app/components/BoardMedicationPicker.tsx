import { ImpactFeedbackStyle } from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { appHaptics } from "@/lib/appHaptics";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
} from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";

import AppButton from "./AppButton";
import {
  BROWSE_CATEGORY_TABS,
  DOSAGE_PRESET_CHIPS,
  MEDICATION_CATALOG,
  type MedicationBrowseCategory,
} from "../lib/medicationCatalog";
import { HRT_MED_KIND_CHIPS, type HrtMedKind } from "../../lib/hrtMedKind";
import { usePalette } from "../hooks/usePalette";
import type { AppTheme } from "../styles/designTokens";
import { withAlpha } from "../styles/designTokens";

/** Plan / quick-add meds have no clock — stored with empty `time` (anytime on Today). */
export const BOARD_MED_DEFAULT_TIME = "";

export type BoardMedConfirmPayload = {
  name: string;
  dosage?: string;
  hrtMedKind?: HrtMedKind;
};

type Props = {
  initialName?: string;
  initialDosage?: string;
  initialHrtMedKind?: HrtMedKind;
  onConfirm: (p: BoardMedConfirmPayload) => void;
  onCancel: () => void;
};

/** Fixed toolbar height — catalog vs custom so the sheet never jumps. */
const CATALOG_TOOLBAR_H = 48;

function listBodyHeightForWindow(windowHeight: number): number {
  return Math.round(
    Math.min(300, Math.max(168, windowHeight * 0.26)),
  );
}

function browseTabAccent(
  p: AppTheme,
  tone: (typeof BROWSE_CATEGORY_TABS)[number]["tone"],
  active: boolean,
  isDark: boolean,
): { line: string; bg: string; label: string } {
  if (tone === "pink") {
    return {
      line: p.accent.pinkDark,
      bg: active ? (isDark ? withAlpha(p.accent.pink, 0.22) : p.surface.pinkSoft) : "transparent",
      label: active ? p.accent.pinkDark : p.inkMuted,
    };
  }
  if (tone === "lilac") {
    return {
      line: p.accent.lilac,
      bg: active ? (isDark ? withAlpha(p.accent.lilac, 0.2) : withAlpha(p.accent.lilac, 0.18)) : "transparent",
      label: active ? (isDark ? "#E8D8FF" : "#6040A0") : p.inkMuted,
    };
  }
  if (tone === "teal") {
    return {
      line: p.accent.teal,
      bg: active ? (isDark ? withAlpha(p.accent.teal, 0.22) : withAlpha(p.accent.teal, 0.14)) : "transparent",
      label: active ? (isDark ? "#A8E8F0" : "#0A7088") : p.inkMuted,
    };
  }
  if (tone === "mint") {
    return {
      line: p.accent.mint,
      bg: active ? (isDark ? withAlpha(p.accent.mint, 0.18) : withAlpha(p.accent.mint, 0.2)) : "transparent",
      label: active ? (isDark ? "#B8F8E8" : "#0A7860") : p.inkMuted,
    };
  }
  return {
    line: p.accent.coral,
    bg: active ? (isDark ? withAlpha(p.accent.coral, 0.2) : withAlpha(p.accent.coral, 0.14)) : "transparent",
    label: active ? p.accent.coral : p.inkMuted,
  };
}

/** Warm alternating rows — no cool/teal wash (keeps sheet cohesive). */
function rowWash(p: AppTheme, i: number, isDark: boolean): string {
  const washes = isDark
    ? [
        withAlpha(p.accent.pink, 0.09),
        withAlpha(p.accent.lilac, 0.08),
        withAlpha(p.surface.cream, 0.35),
      ]
    : [
        withAlpha(p.accent.pink, 0.07),
        withAlpha(p.accent.lilac, 0.08),
        withAlpha(p.surface.cream, 0.95),
      ];
  return washes[i % washes.length]!;
}

const DOSAGE_RAIL_H = 102;
const TAG_RAIL_H = 72;

export default function BoardMedicationPicker({
  initialName = "",
  initialDosage = "",
  initialHrtMedKind,
  onConfirm,
  onCancel,
}: Props) {
  const { palette, isDark } = usePalette();
  const { height: windowHeight } = useWindowDimensions();
  const listBodyH = useMemo(
    () => listBodyHeightForWindow(windowHeight),
    [windowHeight],
  );
  const styles = useMemo(
    () => createStyles(palette, isDark),
    [palette, isDark],
  );

  const [query, setQuery] = useState("");
  const [customEntry, setCustomEntry] = useState(false);
  const [browseCategory, setBrowseCategory] =
    useState<MedicationBrowseCategory>("all");
  const [name, setName] = useState(initialName.trim());
  const [dosage, setDosage] = useState(initialDosage.trim());
  const [hrtMedKind, setHrtMedKind] = useState<HrtMedKind | undefined>(
    initialHrtMedKind,
  );

  useEffect(() => {
    setName(initialName.trim());
    setDosage(initialDosage.trim());
    setHrtMedKind(initialHrtMedKind);
    setQuery("");
    setCustomEntry(false);
  }, [initialName, initialDosage, initialHrtMedKind]);

  const q = query.trim().toLowerCase();

  const browseEntries = useMemo(() => {
    let list = [...MEDICATION_CATALOG];
    if (browseCategory !== "all") {
      list = list.filter((e) => e.category === browseCategory);
    }
    if (q) list = list.filter((e) => e.name.toLowerCase().includes(q));
    return list;
  }, [browseCategory, q]);

  const pickFromList = useCallback(
    (n: string, d?: string, h?: HrtMedKind) => {
      setCustomEntry(false);
      setName(n);
      if (d !== undefined) setDosage(d);
      if (h !== undefined) setHrtMedKind(h);
      setQuery("");
      if (Platform.OS !== "web") {
        appHaptics.selectionAsync().catch(() => {});
      }
    },
    [],
  );

  const hapticLight = useCallback(() => {
    if (Platform.OS !== "web") {
      appHaptics.impactAsync(ImpactFeedbackStyle.Light).catch(() => {});
    }
  }, []);

  const canSave = name.trim().length > 0;

  const useSearchAsName = () => {
    const raw = query.trim();
    if (!raw) return;
    setCustomEntry(false);
    setName(raw);
    setQuery("");
    hapticLight();
  };

  const goToNewMedication = () => {
    setCustomEntry(true);
    setQuery("");
    if (Platform.OS !== "web") {
      appHaptics.impactAsync(ImpactFeedbackStyle.Medium).catch(() => {});
    }
  };

  const exitCustomEntry = () => {
    setCustomEntry(false);
    if (Platform.OS !== "web") {
      appHaptics.selectionAsync().catch(() => {});
    }
  };

  const setCategory = (next: HrtMedKind | undefined) => {
    setHrtMedKind(next);
    if (Platform.OS !== "web") {
      appHaptics.selectionAsync().catch(() => {});
    }
  };

  const onDosagePreset = (label: string) => {
    if (label === "Skip dosage") setDosage("");
    else setDosage(label);
    if (Platform.OS !== "web") {
      appHaptics.selectionAsync().catch(() => {});
    }
  };

  const searchNoHits =
    !customEntry && query.trim() && browseEntries.length === 0;

  const sheetWash = isDark
    ? (["#1A1520", "#221A26"] as const)
    : (["#FFF8FC", "#FFF2F6"] as const);

  const hasName = name.trim().length > 0;

  return (
    <View style={styles.wrap}>
      <LinearGradient
        colors={[...sheetWash]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.sheetWash}
      />

      <View style={[styles.searchRow, palette.shadowSoft]}>
        <Search size={16} color={palette.accent.pinkDark} strokeWidth={2.1} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={customEntry ? "—" : "Search…"}
          placeholderTextColor={palette.inkFaint}
          style={styles.searchInput}
          autoCorrect={false}
          autoCapitalize="words"
          editable={!customEntry}
        />
      </View>

      {searchNoHits ? (
        <Pressable style={styles.useTypedRow} onPress={useSearchAsName}>
          <Text style={styles.useTypedTxt}>
            Use “{query.trim()}” as medication name
          </Text>
        </Pressable>
      ) : null}

      <View
        style={[
          styles.catalogToolbar,
          palette.shadowSoft,
          { height: CATALOG_TOOLBAR_H, marginBottom: 10 },
        ]}
      >
        {!customEntry ? (
          <>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              style={styles.categoryScroll}
              contentContainerStyle={styles.browseTabScroll}
            >
              {BROWSE_CATEGORY_TABS.map((c) => {
                const on = browseCategory === c.id;
                const ac = browseTabAccent(palette, c.tone, on, isDark);
                return (
                  <Pressable
                    key={c.id}
                    onPress={() => {
                      setBrowseCategory(c.id);
                      if (Platform.OS !== "web") {
                        appHaptics.selectionAsync().catch(() => {});
                      }
                    }}
                    style={[
                      styles.browseTab,
                      { backgroundColor: ac.bg, borderColor: on ? ac.line : palette.outline.soft },
                    ]}
                  >
                    <Text style={[styles.browseTabLabel, { color: ac.label }]}>{c.label}</Text>
                    {on ? <View style={[styles.browseTabLine, { backgroundColor: ac.line }]} /> : null}
                  </Pressable>
                );
              })}
            </ScrollView>
            <Pressable
              onPress={goToNewMedication}
              accessibilityRole="button"
              accessibilityLabel="New medication, type your own name"
              style={({ pressed }) => [
                styles.newInlineBtn,
                pressed && styles.newInlineBtnPressed,
              ]}
            >
              <Plus
                size={17}
                color={palette.accent.pinkDark}
                strokeWidth={2.4}
              />
              <Text style={styles.newInlineBtnLabel}>New</Text>
            </Pressable>
          </>
        ) : (
          <Pressable
            onPress={exitCustomEntry}
            accessibilityRole="button"
            accessibilityLabel="Back to medication list"
            style={({ pressed }) => [
              styles.customBackBar,
              pressed && { opacity: 0.88 },
            ]}
          >
            <ChevronLeft
              size={18}
              color={palette.accent.pinkDark}
              strokeWidth={2.2}
            />
            <Text style={styles.customBackBarLabel}>Back to list</Text>
          </Pressable>
        )}
      </View>

      <View
        style={[
          styles.listCard,
          palette.shadowGlassAmbient,
          { height: listBodyH },
        ]}
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          nestedScrollEnabled
          showsVerticalScrollIndicator={false}
        >
          {customEntry ? (
            <View style={styles.customBlock}>
              <Text style={styles.customSectionLabel}>Name</Text>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="As on your label"
                placeholderTextColor={palette.inkFaint}
                style={styles.inputLarge}
                autoCorrect={false}
                autoCapitalize="words"
              />
              <Text style={styles.customHint} numberOfLines={2}>
                Dosage and care tag stay in the panels below.
              </Text>
            </View>
          ) : browseEntries.length === 0 ? (
            <Text style={styles.emptyInList}>Nothing matches this filter.</Text>
          ) : (
            browseEntries.map((entry, i) => {
              const selected = name === entry.name;
              const last = i === browseEntries.length - 1;
              const wash = rowWash(palette, i, isDark);
              return (
                <Pressable
                  key={entry.name}
                  onPress={() => pickFromList(entry.name)}
                  style={[
                    styles.listRow,
                    { backgroundColor: wash },
                    !last && styles.listRowDivider,
                    selected && styles.listRowSelected,
                  ]}
                >
                  <View
                    style={[
                      styles.listRowAccent,
                      selected && {
                        backgroundColor: palette.accent.pinkDark,
                      },
                    ]}
                  />
                  <View style={styles.listRowMain}>
                    <Text
                      style={[styles.listRowTitle, selected && styles.listRowTitleOn]}
                      numberOfLines={2}
                    >
                      {entry.name}
                    </Text>
                  </View>
                  {selected ? (
                    <Check
                      size={18}
                      color={palette.accent.pinkDark}
                      strokeWidth={2.4}
                    />
                  ) : (
                    <ChevronRight
                      size={16}
                      color={palette.inkMuted}
                      strokeWidth={2}
                    />
                  )}
                </Pressable>
              );
            })
          )}
        </ScrollView>
      </View>

      <View style={styles.listDosageBreather} pointerEvents="none">
        <View style={styles.listDosageBreatherGlow} />
      </View>

      <View
        style={[
          styles.dosageRail,
          palette.shadowSoft,
          { minHeight: DOSAGE_RAIL_H },
        ]}
      >
        <View style={styles.railHeaderRow}>
          <Text style={styles.railTitle}>Dosage</Text>
          <Text style={styles.railHint}>Optional · tap or type</Text>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.dosageChipScroll}
          keyboardShouldPersistTaps="handled"
        >
          {DOSAGE_PRESET_CHIPS.map((chip) => {
            const on =
              chip === "Skip dosage" ? !dosage.trim() : dosage.trim() === chip;
            const disabled = !hasName;
            return (
              <Pressable
                key={`rail-${chip}`}
                disabled={disabled}
                onPress={() => !disabled && onDosagePreset(chip)}
                style={[
                  styles.dosageChip,
                  on && styles.dosageChipOn,
                  chip === "Skip dosage" && styles.dosageChipMuted,
                  disabled && styles.dosageChipDisabled,
                ]}
              >
                <Text
                  style={[
                    styles.dosageChipTxt,
                    on && styles.dosageChipTxtOn,
                    chip === "Skip dosage" && styles.dosageChipTxtMuted,
                    disabled && styles.dosageChipTxtDisabled,
                  ]}
                  numberOfLines={1}
                >
                  {chip}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
        <TextInput
          value={dosage}
          onChangeText={setDosage}
          placeholder={hasName ? "Custom dose…" : "Pick a med first"}
          placeholderTextColor={palette.inkFaint}
          style={[styles.inputDosageRail, !hasName && styles.inputDosageRailDisabled]}
          editable={hasName}
        />
      </View>

      <View
        style={[
          styles.tagRail,
          palette.shadowSoft,
          { minHeight: TAG_RAIL_H },
        ]}
      >
        <View style={styles.railHeaderRow}>
          <Text style={styles.railTitle}>Care tag</Text>
          <Text style={styles.railHint}>Optional</Text>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.footerChipScroll}
          keyboardShouldPersistTaps="handled"
        >
          <Pressable
            onPress={() => setCategory(undefined)}
            style={[styles.footerChip, hrtMedKind === undefined && styles.footerChipOn]}
          >
            <Text
              style={[
                styles.footerChipTxt,
                hrtMedKind === undefined && styles.footerChipTxtOn,
              ]}
            >
              None
            </Text>
          </Pressable>
          {HRT_MED_KIND_CHIPS.map((c) => {
            const on = hrtMedKind === c.id;
            return (
              <Pressable
                key={c.id}
                onPress={() => setCategory(c.id)}
                style={[styles.footerChip, on && styles.footerChipOn]}
              >
                <Text style={[styles.footerChipTxt, on && styles.footerChipTxtOn]}>
                  {c.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <View style={styles.actions}>
        <AppButton title="Cancel" variant="ghost" onPress={onCancel} style={styles.btn} />
        <AppButton
          title="Add to Today"
          onPress={() => {
            if (!canSave) return;
            onConfirm({
              name: name.trim(),
              dosage: dosage.trim() || undefined,
              hrtMedKind,
            });
          }}
          style={styles.btn}
          disabled={!canSave}
        />
      </View>
    </View>
  );
}

function createStyles(p: AppTheme, isDark: boolean) {
  const divider = {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: withAlpha(p.outline.soft, isDark ? 0.85 : 0.65),
  } as const;

  return StyleSheet.create({
    wrap: {
      gap: 0,
      position: "relative",
    },
    sheetWash: {
      ...StyleSheet.absoluteFillObject,
      borderRadius: p.radius.glassSheet,
      opacity: isDark ? 0.55 : 0.85,
    },
    searchRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      borderWidth: p.outline.width,
      borderColor: withAlpha(p.accent.pinkDark, isDark ? 0.22 : 0.14),
      borderRadius: p.radius.input + 2,
      paddingHorizontal: 12,
      paddingVertical: 8,
      backgroundColor: isDark
        ? withAlpha(p.surface.white, 0.07)
        : withAlpha("#FFF", 0.92),
      marginBottom: 10,
      zIndex: 1,
    },
    searchInput: {
      flex: 1,
      fontSize: 14,
      fontWeight: "600",
      color: p.ink,
      paddingVertical: 0,
    },
    useTypedRow: {
      paddingVertical: 8,
      paddingHorizontal: 12,
      borderRadius: p.radius.input,
      backgroundColor: p.surface.pinkSoft,
      marginBottom: 8,
      borderWidth: p.outline.width,
      borderColor: withAlpha(p.accent.pinkDark, 0.25),
      zIndex: 1,
    },
    useTypedTxt: {
      fontSize: 13,
      fontWeight: "800",
      color: p.accent.pinkDark,
      textAlign: "center",
    },
    catalogToolbar: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingLeft: 8,
      paddingRight: 8,
      borderRadius: p.radius.pill,
      borderWidth: p.outline.width,
      borderColor: withAlpha(p.outline.soft, isDark ? 0.9 : 0.65),
      backgroundColor: isDark
        ? withAlpha(p.surface.cream, 0.1)
        : withAlpha(p.surface.pinkSoft, 0.5),
      zIndex: 1,
      overflow: "hidden",
    },
    categoryScroll: {
      flex: 1,
      minWidth: 0,
    },
    newInlineBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      alignSelf: "stretch",
      gap: 5,
      paddingHorizontal: 12,
      flexShrink: 0,
      minWidth: 72,
      borderRadius: p.radius.button,
      borderWidth: p.outline.width,
      borderColor: withAlpha(p.accent.pinkDark, isDark ? 0.26 : 0.18),
      backgroundColor: isDark
        ? withAlpha(p.surface.pinkSoft, 0.14)
        : withAlpha(p.surface.white, 0.85),
    },
    newInlineBtnPressed: {
      opacity: 0.86,
    },
    newInlineBtnLabel: {
      fontSize: 13,
      fontWeight: "900",
      color: p.accent.pinkDark,
      letterSpacing: -0.2,
    },
    customBackBar: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      alignSelf: "stretch",
      gap: 6,
      paddingHorizontal: 10,
      borderRadius: p.radius.button,
      borderWidth: 0,
      backgroundColor: "transparent",
    },
    customBackBarLabel: {
      fontSize: 14,
      fontWeight: "800",
      color: p.ink,
    },
    browseTabScroll: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingRight: 4,
      paddingVertical: 6,
      flexGrow: 1,
      zIndex: 1,
    },
    browseTab: {
      paddingHorizontal: 11,
      paddingVertical: 6,
      borderRadius: p.radius.pill,
      borderWidth: p.outline.width,
      minHeight: 32,
      justifyContent: "center",
    },
    browseTabLabel: {
      fontSize: 11,
      fontWeight: "900",
      letterSpacing: 0.2,
    },
    browseTabLine: {
      position: "absolute",
      bottom: 3,
      left: 10,
      right: 10,
      height: 2,
      borderRadius: 2,
    },
    listCard: {
      borderRadius: p.radius.card + 4,
      borderWidth: p.outline.width,
      borderColor: withAlpha(p.accent.pinkDark, isDark ? 0.16 : 0.09),
      overflow: "hidden",
      position: "relative",
      zIndex: 1,
      backgroundColor: isDark
        ? withAlpha(p.surface.white, 0.04)
        : withAlpha("#FFFCFA", 0.98),
    },
    scroll: { flex: 1, minHeight: 0 },
    scrollContent: {
      paddingBottom: 10,
    },
    /** Soft air between medication list and dosage — reads as a gentle “breath”. */
    listDosageBreather: {
      marginTop: 6,
      marginBottom: 12,
      paddingHorizontal: 20,
      alignItems: "center",
      justifyContent: "center",
      zIndex: 0,
    },
    listDosageBreatherGlow: {
      alignSelf: "stretch",
      height: 5,
      maxWidth: 200,
      borderRadius: 100,
      backgroundColor: isDark
        ? withAlpha(p.accent.pink, 0.18)
        : withAlpha(p.accent.pink, 0.12),
    },
    listRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 0,
      paddingVertical: 9,
      paddingHorizontal: 10,
      paddingLeft: 6,
      minHeight: 44,
    },
    listRowAccent: {
      width: 3,
      alignSelf: "stretch",
      borderRadius: 2,
      marginRight: 8,
      backgroundColor: withAlpha(p.accent.pink, 0.55),
    },
    listRowDivider: divider,
    listRowSelected: {
      backgroundColor: withAlpha(p.accent.pink, isDark ? 0.12 : 0.08),
    },
    listRowMain: { flex: 1, minWidth: 0 },
    listRowTitle: {
      fontSize: 14,
      fontWeight: "700",
      color: p.ink,
      letterSpacing: -0.15,
    },
    listRowTitleOn: {
      color: p.accent.pinkDark,
    },
    listRowMeta: {
      marginTop: 2,
      fontSize: 12,
      fontWeight: "600",
      color: p.accent.pinkDark,
    },
    emptyInList: {
      padding: 14,
      textAlign: "center",
      fontSize: 13,
      fontWeight: "600",
      color: p.inkMuted,
    },
    customBlock: {
      paddingHorizontal: 12,
      paddingTop: 8,
      paddingBottom: 6,
      flexGrow: 1,
    },
    customHint: {
      fontSize: 11,
      fontWeight: "600",
      color: p.inkMuted,
      lineHeight: 15,
    },
    customSectionLabel: {
      fontSize: 10,
      fontWeight: "900",
      color: p.inkMuted,
      textTransform: "uppercase",
      letterSpacing: 0.6,
      marginBottom: 6,
    },
    inputLarge: {
      borderWidth: p.outline.width,
      borderColor: withAlpha(p.accent.pinkDark, isDark ? 0.2 : 0.12),
      borderRadius: p.radius.input + 2,
      paddingHorizontal: 12,
      paddingVertical: 11,
      fontSize: 15,
      fontWeight: "700",
      color: p.ink,
      backgroundColor: isDark ? withAlpha(p.surface.cream, 0.25) : p.surface.white,
      marginBottom: 6,
      minHeight: 44,
    },
    dosageChipScroll: {
      flexDirection: "row",
      gap: 6,
      paddingBottom: 8,
      flexWrap: "nowrap",
    },
    dosageChip: {
      paddingHorizontal: 10,
      paddingVertical: 7,
      borderRadius: p.radius.pill,
      backgroundColor: isDark
        ? withAlpha(p.surface.white, 0.06)
        : withAlpha(p.surface.cream, 0.95),
      borderWidth: p.outline.width,
      borderColor: withAlpha(p.outline.soft, isDark ? 0.85 : 0.55),
      maxWidth: 220,
    },
    dosageChipOn: {
      backgroundColor: withAlpha(p.surface.pinkSoft, isDark ? 0.35 : 1),
      borderColor: withAlpha(p.accent.pinkDark, isDark ? 0.35 : 0.22),
    },
    dosageChipMuted: {
      backgroundColor: isDark ? withAlpha(p.inkMuted, 0.15) : withAlpha(p.inkMuted, 0.12),
    },
    dosageChipTxt: {
      fontSize: 12,
      fontWeight: "800",
      color: p.ink,
    },
    dosageChipTxtOn: {
      color: p.accent.pinkDark,
    },
    dosageChipTxtMuted: {
      fontWeight: "700",
      color: p.inkMuted,
    },
    dosageChipDisabled: {
      opacity: 0.42,
    },
    dosageChipTxtDisabled: {
      color: p.inkFaint,
    },
    dosageRail: {
      marginBottom: 10,
      paddingHorizontal: 12,
      paddingTop: 12,
      paddingBottom: 12,
      borderRadius: p.radius.card + 4,
      borderWidth: p.outline.width,
      borderColor: withAlpha(p.accent.pinkDark, isDark ? 0.14 : 0.08),
      backgroundColor: isDark
        ? withAlpha(p.surface.lilac, 0.06)
        : withAlpha("#FFF8FB", 0.98),
      zIndex: 1,
    },
    tagRail: {
      marginBottom: 4,
      paddingHorizontal: 12,
      paddingTop: 12,
      paddingBottom: 12,
      borderRadius: p.radius.card + 4,
      borderWidth: p.outline.width,
      borderColor: withAlpha(p.outline.soft, isDark ? 0.85 : 0.55),
      backgroundColor: isDark
        ? withAlpha(p.surface.cream, 0.1)
        : withAlpha(p.surface.cream, 0.55),
      zIndex: 1,
    },
    railHeaderRow: {
      flexDirection: "row",
      alignItems: "baseline",
      justifyContent: "space-between",
      marginBottom: 8,
    },
    railTitle: {
      fontSize: 11,
      fontWeight: "800",
      color: p.inkMuted,
      textTransform: "uppercase",
      letterSpacing: 0.45,
    },
    railHint: {
      fontSize: 11,
      fontWeight: "600",
      color: p.inkFaint,
    },
    inputDosageRail: {
      borderWidth: p.outline.width,
      borderColor: withAlpha(p.accent.pinkDark, isDark ? 0.16 : 0.1),
      borderRadius: p.radius.input + 2,
      paddingHorizontal: 12,
      paddingVertical: 10,
      fontSize: 14,
      fontWeight: "600",
      color: p.ink,
      backgroundColor: isDark ? withAlpha(p.surface.white, 0.05) : withAlpha("#FFF", 0.94),
      minHeight: 40,
    },
    inputDosageRailDisabled: {
      opacity: 0.45,
    },
    footerChipScroll: {
      flexDirection: "row",
      gap: 6,
      paddingBottom: 0,
    },
    footerChip: {
      paddingHorizontal: 10,
      paddingVertical: 7,
      borderRadius: p.radius.pill,
      backgroundColor: isDark
        ? withAlpha(p.surface.white, 0.07)
        : withAlpha("#FFF", 0.9),
      borderWidth: p.outline.width,
      borderColor: withAlpha(p.outline.soft, isDark ? 0.85 : 0.55),
    },
    footerChipOn: {
      backgroundColor: withAlpha(p.surface.pinkSoft, isDark ? 0.32 : 1),
      borderColor: withAlpha(p.accent.pinkDark, isDark ? 0.32 : 0.2),
    },
    footerChipTxt: {
      fontSize: 11,
      fontWeight: "800",
      color: p.ink,
    },
    footerChipTxtOn: {
      color: p.accent.pinkDark,
    },
    actions: {
      flexDirection: "row",
      gap: 8,
      marginTop: 14,
      zIndex: 1,
    },
    btn: { flex: 1 },
  });
}
