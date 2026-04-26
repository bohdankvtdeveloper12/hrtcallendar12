import { MaterialIcons } from "@expo/vector-icons";
import {
  ImpactFeedbackStyle,
  NotificationFeedbackType,
} from "expo-haptics";
import { appHaptics } from "@/lib/appHaptics";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect } from "expo-router";
import { useAuth } from "@/app/context/AuthContext";
import {
  ApiSessionExpiredError,
  fetchRemoteBoard,
  putRemoteBoard,
} from "@/app/lib/boardApi";
import {
  Fragment,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
    ActivityIndicator,
    AppState,
    type AppStateStatus,
    DeviceEventEmitter,
    Linking,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    useWindowDimensions,
    View,
} from "react-native";
import Animated, {
    interpolate,
    useAnimatedStyle,
    useSharedValue,
    withSequence,
    withSpring,
} from "react-native-reanimated";
import { ScrollView as GHScrollView } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
    COACH_INTENT_CHIPS,
    HAIR_PHASE_CHIPS,
    type CoachIntentTag,
    type HairPhase,
    type QuickEntry,
    type QuickNode,
    type QuickType,
    type TimeFlexBand,
    TIME_FLEX_CHIPS,
    defaultEntryTitle,
    loadQuickBoard,
    mergeBoardNodesByDatePreferLocal,
    mergeBoardPayloadPreferLocal,
    mergeQuickEntriesPreferLocal,
    quickBoardStorageKey,
    QUICK_BOARD_PERSISTED_EVENT,
    QUICK_TYPE_LABELS,
    saveQuickBoard,
    withUpsertedDayBoardTiedEntry,
} from "../../lib/quickBoardStore";
import {
  appendSubBoardEmpty,
  boardsByDateFromFlatNodes,
  buildSubBoardLinksForPersist,
  flattenDaySubBoardsToNodes,
  flattenNodesByDateFromBoards,
  getDayBoardsOrDefault,
  mapNodeInAnySubById,
  MAX_PLAN_SUB_BOARDS,
  mergeBoardsByDatePreferLocal,
  nodeCountByDateFromBoards,
  removeNodeIdsFromDayAllSubs,
  setSubBoardAt,
  subBoardPageCountForDay,
} from "../../lib/planSubBoards";
import type { HrtMedKind } from "../../lib/hrtMedKind";
import AppButton from "../components/AppButton";
import BoardMedicationPicker, {
  BOARD_MED_DEFAULT_TIME,
} from "../components/BoardMedicationPicker";
import { BoardBubbleTypePicker } from "../components/BoardBubbleTypePicker";
import BoardDysphoriaModal from "../components/BoardDysphoriaModal";
import BoardEmojiPickerModal from "../components/BoardEmojiPickerModal";
import BoardDatePicker from "../components/BoardDatePicker";
import BoardMapPicker from "@/components/BoardMapPicker";
import BoardTimePicker from "../components/BoardTimePicker";
import BoardEdgeSvg from "../components/BoardEdgeSvg";
import BoardPlannerHeader from "../components/BoardPlannerHeader";
import BoardNode, { BOARD_NODE_SIZE } from "../components/BoardNode";
import TrashDock, { TRASH_DOCK_H, TRASH_DOCK_W } from "../components/TrashDock";
import TrashNodeExit from "../components/TrashNodeExit";
import StepColorCodePicker from "../components/StepColorCodePicker";
import StepNumberPicker, {
  STEP_NUM_MAX,
  STEP_NUM_MIN,
} from "../components/StepNumberPicker";
import BoardMicroOnboarding from "../components/BoardMicroOnboarding";
import LiquidGlassShell from "../components/LiquidGlassShell";
import LiquidScreenBackground from "../components/LiquidScreenBackground";
import TabSceneSlide from "../components/TabSceneSlide";
import BoardToolDock, {
  type BoardNodeAiAction,
} from "../components/BoardToolDock";
import {
    buildEveningWindDownPack,
    buildHairwashRoutinePack,
    buildHairwashQuickStrip,
    buildMorningRhythmPack,
    buildMoveRestPack,
} from "../lib/boardRoutinePacks";
import { buildNodeLinkScheduleNarrative } from "../lib/nodeLinkScheduleAi";
import {
  READY_BREAKS,
  READY_HAIR,
  READY_HYDRATION,
  READY_MEALS,
} from "../lib/boardReadySolutions";
import { BOARD_STORAGE_CLEARED_EVENT } from "@/lib/eraseUserSchedules";
import { hairEntryListTitle } from "../lib/hairBoard";
import {
    BOARD_LINK_MIN_H,
    BOARD_LINK_MIN_W,
    buildBoardLinkVisuals,
    computeBoardLinks,
    linkCanonicalByNodeId,
    linkedClusterNodeIds,
    sanitizeNodes,
} from "../lib/boardLinks";
import {
    addCalendarDays,
    applyBoardDropSnapping,
    duplicateNodeAndEntriesForDate,
    snapAllNodesToGridPositions,
    snapNextToLastPeer,
} from "../lib/boardScheduling";
import { applyBoardDayCopy } from "../lib/boardDayCopy";
import { setBoardPlanCopyHandler } from "../lib/boardPlanBridge";
import {
    formatBoardDateReadable,
    formatYmdLocal,
} from "../lib/boardDateYmd";
import { timeFlexBandDisplayLabel } from "../lib/boardTimeResolve";
import { mapsUrlForLatLng } from "../lib/openMapsSearch";
import {
    looksLikeHttpUrl,
    normalizeUrlForOpen,
} from "../lib/resourceUrl";
import { socialPlatformLabel } from "../lib/socialPlatforms";
import { buildDayActivityMap } from "../../lib/dayActivity";
import {
    STEP_COLOR_PALETTE,
    hexForStepCode,
} from "../../lib/stepNodePalette";
import { boardGlyphHex } from "../styles/boardGlyphPalette";
import { usePalette } from "../hooks/usePalette";
import { usePharmacyStore } from "../store/usePharmacyStore";
import type { AppTheme } from "../styles/designTokens";
import { withAlpha } from "../styles/designTokens";
import { medMatchesBoardCaption } from "../lib/todaySchedule";
import { syncBoardPlanNotifications } from "../lib/reminderNotifications";

function sanitizeNodesByDate(
  raw: Record<string, QuickNode[]>,
): Record<string, QuickNode[]> {
  return Object.fromEntries(
    Object.entries(raw).map(([d, list]) => [d, sanitizeNodes(list)]),
  );
}

/** Max delay between taps to count as a double-tap on the board */
const DOUBLE_TAP_MS = 420;

type PerSubLinkViz = {
  boardEdgeGroups: { d: string; core: string; glow: string }[];
  linkBorderByNodeId: Record<string, string>;
};

/** Reused for sub-boards with 0–1 node(s): no link segments or borders. */
const EMPTY_PER_SUB_LINK_VIZ: PerSubLinkViz = {
  boardEdgeGroups: [],
  linkBorderByNodeId: {},
};

/** Extra space above the bottom edge so the trash clears the tab bar */
const TRASH_DOCK_LIFT = 38;

function titlePlaceholder(t: QuickType): string {
  switch (t) {
    case "task":
      return "What do you need to do?";
    case "reminder":
      return "What should we remind you about?";
    case "meal":
      return "Breakfast, lunch, snack…";
    case "exercise":
      return "Walk, stretch, workout…";
    case "hydration":
      return "Water goal or check-in";
    case "break":
      return "Rest or pause";
    case "resource":
      return "https://… or example.com";
    case "sleep":
      return "Screens off, stretch, tea…";
    case "errand":
      return "Pharmacy, post office…";
    case "place":
      return "Label";
    case "pickDate":
      return "";
    case "hair":
      return "";
    case "call":
      return "Who or what to call";
    case "transit":
      return "Route, mode, or duration";
    case "memo":
      return "A line you want to remember";
    case "social":
      return "Optional note on this check-in";
    case "dysphoria":
      return "Optional note with your check-in";
    case "emoji":
      return "Optional note";
    default:
      return "Short title";
  }
}

function formatTimeInput(raw: string): string {
  const t = raw.trim();
  if (!t) return "12:00";
  const m = t.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return t;
  let h = Math.min(23, Math.max(0, parseInt(m[1], 10)));
  let min = Math.min(59, Math.max(0, parseInt(m[2], 10)));
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

export default function MainBuilderTab() {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { palette, isDark } = usePalette();
  const { user, token, signOut } = useAuth();
  const boardStorageKey = useMemo(
    () => quickBoardStorageKey(user?.id ?? null),
    [user?.id],
  );
  const boardStorageKeyRef = useRef(boardStorageKey);
  const tokenRef = useRef(token);
  const authUserIdRef = useRef<string | null>(user?.id ?? null);
  /** `undefined` = not yet loaded for this session; `null` = signed-out guest bucket */
  const boardDataOwnerRef = useRef<string | null | undefined>(undefined);
  const boardLoadGenRef = useRef(0);
  boardStorageKeyRef.current = boardStorageKey;
  tokenRef.current = token;
  authUserIdRef.current = user?.id ?? null;
  const styles = useMemo(() => createMainTabStyles(palette, isDark), [palette, isDark]);
  const {
    selectedDate,
    setSelectedDate,
    addMedWithRepeat,
    updateMed,
    preferences,
    data,
    templates,
    regimens,
    healthLogs,
    supplies,
  } = usePharmacyStore();

  const [boardsByDate, setBoardsByDate] = useState<Record<string, QuickNode[][]>>(
    {},
  );
  const [subBoardIndexByDate, setSubBoardIndexByDate] = useState<
    Record<string, number>
  >({});
  const subBoardIndexByDateRef = useRef(subBoardIndexByDate);
  subBoardIndexByDateRef.current = subBoardIndexByDate;

  const [entries, setEntries] = useState<QuickEntry[]>([]);

  const boardsByDateRef = useRef(boardsByDate);
  const entriesRef = useRef(entries);
  const selectedDateRef = useRef(selectedDate);
  boardsByDateRef.current = boardsByDate;
  entriesRef.current = entries;
  selectedDateRef.current = selectedDate;

  /** Skip redundant cloud pulls when tab refocuses with the same storage key + token. */
  const boardCloudIdentityRef = useRef<string>("");
  /** Last known server `UserBoard.updatedAt` (ISO); null until first successful GET/PUT. */
  const remoteBoardUpdatedAtRef = useRef<string | null>(null);

  /** True after at least one successful `loadQuickBoard` merge (enables safe blur persist). */
  const boardHydratedRef = useRef(false);
  /**
   * Blocks the autosave `useEffect` until the first storage read has merged into state.
   * Without this, the effect runs once on mount with `{}` and overwrites AsyncStorage
   * before `loadQuickBoard()` resolves — a full refresh then looks like “Board wiped”.
   */
  const [quickBoardSaveEnabled, setQuickBoardSaveEnabled] = useState(false);
  /** True while loading disk + optional cloud snapshot for this tab visit (spinner on board). */
  const [boardBootstrapPending, setBoardBootstrapPending] = useState(true);
  /** Cloud PUT status for Plan tab (banner + retry). */
  const [cloudBoardSync, setCloudBoardSync] = useState<{
    status: "idle" | "syncing" | "error";
    message?: string;
  }>({ status: "idle" });
  /** Coalesce AsyncStorage writes — full board JSON + inferred links are not free on JS thread */
  const QUICK_BOARD_SAVE_DEBOUNCE_MS = 420;
  const boardSaveDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const planNotifDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const [activeNodeId, setActiveNodeId] = useState<string | null>(null);
  const [quickType, setQuickType] = useState<QuickType | null>(null);
  /** True when the quick sheet is editing an existing typed node (not first-time type pick) */
  const [quickFormIsEdit, setQuickFormIsEdit] = useState(false);
  const [quickTitle, setQuickTitle] = useState("");
  const [coachIntentPick, setCoachIntentPick] = useState<CoachIntentTag | null>(
    null,
  );
  const [quickDetail, setQuickDetail] = useState("");
  const [eventTime, setEventTime] = useState("12:00");
  /** Time bubble: exact clock vs approximate daypart (see `TIME_FLEX_CHIPS`) */
  const [timeAnchorMode, setTimeAnchorMode] = useState<"exact" | "flex">("exact");
  const [timeFlexPick, setTimeFlexPick] = useState<TimeFlexBand | null>(null);
  /** Optional block length (minutes) for time / transit / errand */
  const [durationDraft, setDurationDraft] = useState("");
  /** `social` sheet: which app the bubble is pinned to (stable id). */
  const [socialPlatformDraft, setSocialPlatformDraft] = useState("");
  const [dysphoriaSession, setDysphoriaSession] = useState<{
    nodeId: string;
    initialRating?: 1 | 2 | 3 | 4 | 5;
  } | null>(null);
  /** Open large emoji grid for this board node. */
  const [emojiPickNodeId, setEmojiPickNodeId] = useState<string | null>(null);
  /** pickDate sheet — `yyyy-mm-dd` in local calendar */
  const [pickDateYmd, setPickDateYmd] = useState(() => formatYmdLocal(new Date()));
  const [hairPhaseDraft, setHairPhaseDraft] = useState<HairPhase>("slot");
  const [placeDraftLat, setPlaceDraftLat] = useState<number | null>(null);
  const [placeDraftLng, setPlaceDraftLng] = useState<number | null>(null);
  const [spawnCount, setSpawnCount] = useState(0);
  const [stepNodeNumber, setStepNodeNumber] = useState(1);
  const [stepColorCode, setStepColorCode] = useState(STEP_COLOR_PALETTE[0].code);
  const [stepFormSession, setStepFormSession] = useState(0);
  /** Remount medication picker when opening the med sheet */
  const [medPickerKey, setMedPickerKey] = useState(0);
  const [medSheetHrtKind, setMedSheetHrtKind] = useState<
    HrtMedKind | undefined
  >();
  /** Draft node id for flows that commit on Save (step, time) */
  const quickFlowNodeIdRef = useRef<string | null>(null);
  /** Same as `quickFormIsEdit` — ref avoids stale reads in callbacks before re-render */
  const quickFormIsEditRef = useRef(false);
  const [boardSize, setBoardSize] = useState({
    w: width,
    h: Math.max(320, height * 0.5),
  });
  const boardSizeRef = useRef(boardSize);
  boardSizeRef.current = boardSize;
  const [trashHot, setTrashHot] = useState(false);
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  /** While a finger is on a bubble — locks sub-board horizontal pager so left drags do not change panels. */
  const [subBoardPointerLock, setSubBoardPointerLock] = useState(false);
  /** Ref mirrors for `setNativeProps` — state updates are a frame too late for scroll vs. node pan. */
  const subBoardPageCountScrollRef = useRef(1);
  const draggingIdScrollRef = useRef<string | null>(null);
  const subBoardPtrLockScrollRef = useRef(false);
  /** RAF-batched finger position for edges + trash (one React commit per frame max) */
  const [dragPreview, setDragPreview] = useState<{
    id: string;
    x: number;
    y: number;
  } | null>(null);
  const [trashFlight, setTrashFlight] = useState<{
    key: number;
    x: number;
    y: number;
    node: QuickNode;
    linkBorder?: string;
  } | null>(null);
  /** Toolbar “Erase row”: next bubble tap removes its whole linked cluster */
  const [clusterDeleteArmed, setClusterDeleteArmed] = useState(false);
  const dragMoveRafRef = useRef<number | null>(null);
  const pendingDragRef = useRef<{ id: string; x: number; y: number } | null>(
    null,
  );
  const prevTrashHotRef = useRef(false);
  /** Last Plan canvas size per day — keeps `buildLinksByDate` aligned with Today */
  const boardViewportByDateRef = useRef<Record<string, { w: number; h: number }>>(
    {},
  );
  /** Canonical link cluster for the dragged bubble at pan start (avoids 2× computeBoardLinks / frame). */
  const linkCanonAtDragStartRef = useRef<string | null>(null);
  /** Throttle React link-layer updates while dragging (bubbles still move on UI thread). */
  const lastDragLinkRefreshRef = useRef(0);

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener(BOARD_STORAGE_CLEARED_EVENT, () => {
      setBoardsByDate({});
      setSubBoardIndexByDate({});
      setEntries([]);
      boardViewportByDateRef.current = {};
    });
    return () => sub.remove();
  }, []);

  const flushDragMoveRaf = useCallback(() => {
    if (dragMoveRafRef.current != null) {
      cancelAnimationFrame(dragMoveRafRef.current);
      dragMoveRafRef.current = null;
    }
    pendingDragRef.current = null;
  }, []);

  const maxNodeX = useMemo(
    () => Math.max(0, boardSize.w - BOARD_NODE_SIZE - 8),
    [boardSize.w],
  );
  const maxNodeY = useMemo(
    () => Math.max(0, boardSize.h - BOARD_NODE_SIZE - 8),
    [boardSize.h],
  );

  const addHairwashRoutinePack = useCallback(() => {
    setActiveNodeId(null);
    setClusterDeleteArmed(false);
    const { nodes: packNodes, entries: packEntries } = buildHairwashRoutinePack({
      selectedDate,
      maxNodeX,
      maxNodeY,
      boardW: Math.max(220, boardSize.w),
      boardH: Math.max(260, boardSize.h),
      clusterTints: palette.hrt.linkClusterTints,
    });
    setBoardsByDate((prev) => {
      const sub = subBoardIndexByDateRef.current[selectedDate] ?? 0;
      const list = getDayBoardsOrDefault(prev, selectedDate);
      return setSubBoardAt(prev, selectedDate, sub, [
        ...(list[sub] ?? []),
        ...packNodes,
      ]);
    });
    setEntries((prev) => [...packEntries, ...prev]);
    appHaptics.notificationAsync(NotificationFeedbackType.Success).catch(
      () => {},
    );
  }, [
    boardSize.h,
    boardSize.w,
    maxNodeX,
    maxNodeY,
    palette.hrt.linkClusterTints,
    selectedDate,
  ]);

  const addMorningRhythmPack = useCallback(() => {
    setActiveNodeId(null);
    setClusterDeleteArmed(false);
    const { nodes: packNodes, entries: packEntries } = buildMorningRhythmPack({
      selectedDate,
      maxNodeX,
      maxNodeY,
      boardW: Math.max(220, boardSize.w),
      boardH: Math.max(260, boardSize.h),
      clusterTints: palette.hrt.linkClusterTints,
    });
    setBoardsByDate((prev) => {
      const sub = subBoardIndexByDateRef.current[selectedDate] ?? 0;
      const list = getDayBoardsOrDefault(prev, selectedDate);
      return setSubBoardAt(prev, selectedDate, sub, [
        ...(list[sub] ?? []),
        ...packNodes,
      ]);
    });
    setEntries((prev) => [...packEntries, ...prev]);
    appHaptics.notificationAsync(NotificationFeedbackType.Success).catch(
      () => {},
    );
  }, [
    boardSize.h,
    boardSize.w,
    maxNodeX,
    maxNodeY,
    palette.hrt.linkClusterTints,
    selectedDate,
  ]);

  const addMoveRestPack = useCallback(() => {
    setActiveNodeId(null);
    setClusterDeleteArmed(false);
    const { nodes: packNodes, entries: packEntries } = buildMoveRestPack({
      selectedDate,
      maxNodeX,
      maxNodeY,
      boardW: Math.max(220, boardSize.w),
      boardH: Math.max(260, boardSize.h),
      clusterTints: palette.hrt.linkClusterTints,
    });
    setBoardsByDate((prev) => {
      const sub = subBoardIndexByDateRef.current[selectedDate] ?? 0;
      const list = getDayBoardsOrDefault(prev, selectedDate);
      return setSubBoardAt(prev, selectedDate, sub, [
        ...(list[sub] ?? []),
        ...packNodes,
      ]);
    });
    setEntries((prev) => [...packEntries, ...prev]);
    appHaptics.notificationAsync(NotificationFeedbackType.Success).catch(
      () => {},
    );
  }, [
    boardSize.h,
    boardSize.w,
    maxNodeX,
    maxNodeY,
    palette.hrt.linkClusterTints,
    selectedDate,
  ]);

  const addEveningWindDownPack = useCallback(() => {
    setActiveNodeId(null);
    setClusterDeleteArmed(false);
    const { nodes: packNodes, entries: packEntries } = buildEveningWindDownPack({
      selectedDate,
      maxNodeX,
      maxNodeY,
      boardW: Math.max(220, boardSize.w),
      boardH: Math.max(260, boardSize.h),
      clusterTints: palette.hrt.linkClusterTints,
    });
    setBoardsByDate((prev) => {
      const sub = subBoardIndexByDateRef.current[selectedDate] ?? 0;
      const list = getDayBoardsOrDefault(prev, selectedDate);
      return setSubBoardAt(prev, selectedDate, sub, [
        ...(list[sub] ?? []),
        ...packNodes,
      ]);
    });
    setEntries((prev) => [...packEntries, ...prev]);
    appHaptics.notificationAsync(NotificationFeedbackType.Success).catch(
      () => {},
    );
  }, [
    boardSize.h,
    boardSize.w,
    maxNodeX,
    maxNodeY,
    palette.hrt.linkClusterTints,
    selectedDate,
  ]);

  const addHairwashQuickStrip = useCallback(() => {
    setActiveNodeId(null);
    setClusterDeleteArmed(false);
    const { nodes: packNodes, entries: packEntries } = buildHairwashQuickStrip({
      selectedDate,
      maxNodeX,
      maxNodeY,
      boardW: Math.max(220, boardSize.w),
      boardH: Math.max(260, boardSize.h),
      clusterTints: palette.hrt.linkClusterTints,
    });
    setBoardsByDate((prev) => {
      const sub = subBoardIndexByDateRef.current[selectedDate] ?? 0;
      const list = getDayBoardsOrDefault(prev, selectedDate);
      return setSubBoardAt(prev, selectedDate, sub, [
        ...(list[sub] ?? []),
        ...packNodes,
      ]);
    });
    setEntries((prev) => [...packEntries, ...prev]);
    appHaptics.notificationAsync(NotificationFeedbackType.Success).catch(
      () => {},
    );
  }, [
    boardSize.h,
    boardSize.w,
    maxNodeX,
    maxNodeY,
    palette.hrt.linkClusterTints,
    selectedDate,
  ]);

  /** Distance from board bottom to trash dock bottom edge (larger = higher on the board) */
  const bottomDock = Math.max(insets.bottom + 6, 12);
  const trashDockBottom = bottomDock + TRASH_DOCK_LIFT;

  const hitTrash = useCallback(
    (cx: number, cy: number) => {
      if (boardSize.h < 80 || boardSize.w < 60) return false;
      const pad = 22;
      const tcx = boardSize.w / 2;
      const tcy = boardSize.h - trashDockBottom - TRASH_DOCK_H / 2;
      const rx = TRASH_DOCK_W / 2 + pad;
      const ry = TRASH_DOCK_H / 2 + pad;
      return cx >= tcx - rx && cx <= tcx + rx && cy >= tcy - ry && cy <= tcy + ry;
    },
    [boardSize.h, boardSize.w, trashDockBottom],
  );

  const hitTrashRef = useRef(hitTrash);
  hitTrashRef.current = hitTrash;

  const activeSubBoard = subBoardIndexByDate[selectedDate] ?? 0;

  const dayNodes = useMemo(() => {
    const day = getDayBoardsOrDefault(boardsByDate, selectedDate);
    const sub = day[activeSubBoard] ?? [];
    return sanitizeNodes(sub);
  }, [boardsByDate, selectedDate, activeSubBoard]);
  const dayNodesRef = useRef(dayNodes);
  dayNodesRef.current = dayNodes;

  useEffect(() => {
    const d = selectedDate;
    boardViewportByDateRef.current = {
      ...boardViewportByDateRef.current,
      [d]: {
        w: Math.max(BOARD_LINK_MIN_W, boardSize.w),
        h: Math.max(BOARD_LINK_MIN_H, boardSize.h),
      },
    };
  }, [selectedDate, boardSize.w, boardSize.h]);

  /** Skip per-node Skia chrome on busy boards — keeps pan/link work smooth */
  const boardChromeLite = useMemo(
    () =>
      (Platform.OS === "android" && dayNodes.length > 12) ||
      (Platform.OS !== "android" && dayNodes.length > 22),
    [dayNodes.length],
  );

  const dayBoardsForSelected = useMemo(
    () => getDayBoardsOrDefault(boardsByDate, selectedDate),
    [boardsByDate, selectedDate],
  );
  const subBoardPageCount = useMemo(
    () => subBoardPageCountForDay(dayBoardsForSelected),
    [dayBoardsForSelected],
  );

  /** All subs, no drag path — recompute is cheap to skip when only dragPreview moves. */
  const perSubLinkVisualsBase = useMemo((): PerSubLinkViz[] => {
    const out: PerSubLinkViz[] = [];
    const boardW = Math.max(220, boardSize.w);
    const boardH = Math.max(260, boardSize.h);
    for (let i = 0; i < subBoardPageCount; i++) {
      const raw = dayBoardsForSelected[i] ?? [];
      const displayI = sanitizeNodes(raw);
      if (displayI.length < 2) {
        out[i] = EMPTY_PER_SUB_LINK_VIZ;
        continue;
      }
      const pairs = computeBoardLinks(
        displayI,
        BOARD_NODE_SIZE,
        boardW,
        boardH,
      );
      const byId = Object.fromEntries(displayI.map((n) => [n.id, n]));
      const { edgeGroups, borderByNodeId } = buildBoardLinkVisuals(
        pairs,
        byId,
        BOARD_NODE_SIZE,
      );
      out[i] = {
        boardEdgeGroups: edgeGroups,
        linkBorderByNodeId: borderByNodeId,
      };
    }
    return out;
  }, [dayBoardsForSelected, subBoardPageCount, boardSize.w, boardSize.h]);

  /** When dragging, only the active sub-board link layout changes with drag preview. */
  const perSubPlanVisuals = useMemo((): PerSubLinkViz[] => {
    if (!dragPreview) {
      return perSubLinkVisualsBase;
    }
    const i = activeSubBoard;
    const out = perSubLinkVisualsBase.slice();
    const boardW = Math.max(220, boardSize.w);
    const boardH = Math.max(260, boardSize.h);
    const raw = dayBoardsForSelected[i] ?? [];
    const base = sanitizeNodes(raw);
    const displayI = base.map((n) =>
      n.id === dragPreview.id
        ? { ...n, x: dragPreview.x, y: dragPreview.y }
        : n,
    );
    if (displayI.length < 2) {
      out[i] = EMPTY_PER_SUB_LINK_VIZ;
      return out;
    }
    const pairs = computeBoardLinks(
      displayI,
      BOARD_NODE_SIZE,
      boardW,
      boardH,
    );
    const byId = Object.fromEntries(displayI.map((n) => [n.id, n]));
    const { edgeGroups, borderByNodeId } = buildBoardLinkVisuals(
      pairs,
      byId,
      BOARD_NODE_SIZE,
    );
    out[i] = {
      boardEdgeGroups: edgeGroups,
      linkBorderByNodeId: borderByNodeId,
    };
    return out;
  }, [
    perSubLinkVisualsBase,
    activeSubBoard,
    dragPreview,
    dayBoardsForSelected,
    subBoardPageCount,
    boardSize.w,
    boardSize.h,
  ]);

  const linkBorderByNodeId = useMemo(
    () => perSubPlanVisuals[activeSubBoard]?.linkBorderByNodeId ?? {},
    [perSubPlanVisuals, activeSubBoard],
  );

  const subBoardScrollRef = useRef<GHScrollView | null>(null);
  const didInitialSubScroll = useRef(false);
  const scrollPadToSubBoard = useCallback(() => {
    const w = boardSize.w;
    if (w < 12) {
      return;
    }
    const p = subBoardIndexByDateRef.current[selectedDate] ?? 0;
    const pc = subBoardPageCount;
    if (p >= 0 && p < pc) {
      subBoardScrollRef.current?.scrollTo({
        x: p * w,
        y: 0,
        animated: !didInitialSubScroll.current,
      });
    }
    didInitialSubScroll.current = true;
  }, [boardSize.w, selectedDate, subBoardPageCount]);

  useEffect(() => {
    didInitialSubScroll.current = false;
  }, [selectedDate]);

  useLayoutEffect(() => {
    scrollPadToSubBoard();
  }, [scrollPadToSubBoard, subBoardPageCount, activeSubBoard]);

  /** Sub-board pager: apply `scrollEnabled` on the native view — React `scrollEnabled` can lag a frame and steal drags. */
  useLayoutEffect(() => {
    subBoardPageCountScrollRef.current = subBoardPageCount;
    draggingIdScrollRef.current = draggingNodeId;
    subBoardPtrLockScrollRef.current = subBoardPointerLock;
    if (Platform.OS === "web") {
      return;
    }
    const enable =
      subBoardPageCount > 1 &&
      draggingNodeId == null &&
      !subBoardPointerLock;
    const n = subBoardScrollRef.current as unknown as
      | { setNativeProps: (o: { scrollEnabled: boolean }) => void }
      | null;
    n?.setNativeProps({ scrollEnabled: enable });
  }, [subBoardPageCount, draggingNodeId, subBoardPointerLock]);

  const onSubBoardMomentumEnd = useCallback(
    (e: {
      nativeEvent: { contentOffset: { x: number }; layoutMeasurement: { width: number } };
    }) => {
      const w = e.nativeEvent.layoutMeasurement.width;
      if (w < 1) {
        return;
      }
      const rawP = Math.round(e.nativeEvent.contentOffset.x / w);
      const maxP = subBoardPageCount - 1;
      const p = Math.max(0, Math.min(rawP, maxP));
      setSubBoardIndexByDate((s) => ({ ...s, [selectedDate]: p }));
      setBoardsByDate((bprev) => {
        const b = getDayBoardsOrDefault(bprev, selectedDate);
        if (p < b.length) {
          return bprev;
        }
        if (b.length < MAX_PLAN_SUB_BOARDS && p === b.length) {
          return appendSubBoardEmpty(bprev, selectedDate).next;
        }
        return bprev;
      });
    },
    [selectedDate, subBoardPageCount],
  );

  const goToSubBoard = useCallback(
    (p: number) => {
      const maxP = subBoardPageCount - 1;
      const next = Math.max(0, Math.min(p, maxP));
      appHaptics.impactAsync(ImpactFeedbackStyle.Light).catch(() => {});
      setSubBoardIndexByDate((s) => ({ ...s, [selectedDate]: next }));
      setBoardsByDate((bprev) => {
        const b = getDayBoardsOrDefault(bprev, selectedDate);
        if (next < b.length) {
          return bprev;
        }
        if (b.length < MAX_PLAN_SUB_BOARDS && next === b.length) {
          return appendSubBoardEmpty(bprev, selectedDate).next;
        }
        return bprev;
      });
    },
    [selectedDate, subBoardPageCount],
  );

  const activeNode = dayNodes.find((n) => n.id === activeNodeId) ?? null;

  const duplicateActiveToTomorrow = useCallback(() => {
    if (!activeNode) return;
    const tomorrow = addCalendarDays(selectedDate, 1);
    const { newNode, newEntries } = duplicateNodeAndEntriesForDate(
      activeNode,
      entries,
      selectedDate,
      tomorrow,
      {
        maxX: maxNodeX,
        maxY: maxNodeY,
        tintPool: palette.hrt.linkClusterTints,
      },
    );
    setBoardsByDate((prev) => {
      const first = (getDayBoardsOrDefault(prev, tomorrow)[0] ?? []) as QuickNode[];
      return setSubBoardAt(prev, tomorrow, 0, [...first, newNode]);
    });
    if (newEntries.length) {
      setEntries((prev) => [...newEntries, ...prev]);
    }
    setActiveNodeId(null);
    appHaptics.notificationAsync(NotificationFeedbackType.Success).catch(
      () => {},
    );
  }, [
    activeNode,
    entries,
    selectedDate,
    maxNodeX,
    maxNodeY,
    palette.hrt.linkClusterTints,
  ]);

  const alignActiveWithLastPeer = useCallback(() => {
    if (!activeNodeId) return;
    const self = dayNodes.find((n) => n.id === activeNodeId);
    if (!self) return;
    const pos = snapNextToLastPeer(self, dayNodes, maxNodeX, maxNodeY);
    if (!pos) return;
    setBoardsByDate((b) =>
      mapNodeInAnySubById(b, selectedDate, activeNodeId, (n) => ({
        ...n,
        x: pos.x,
        y: pos.y,
      })),
    );
    appHaptics.notificationAsync(NotificationFeedbackType.Success).catch(
      () => {},
    );
  }, [activeNodeId, dayNodes, maxNodeX, maxNodeY, selectedDate]);

  const nodeCountByDate = useMemo(
    () => nodeCountByDateFromBoards(boardsByDate),
    [boardsByDate],
  );

  const activityByDate = useMemo(
    () => buildDayActivityMap(entries, nodeCountByDate, data),
    [entries, nodeCountByDate, data],
  );

  const persistBoardSnapshot = useCallback(() => {
    const uid = authUserIdRef.current ?? null;
    if (boardDataOwnerRef.current !== uid) {
      return;
    }
    const e = entriesRef.current;
    const b = boardsByDateRef.current;
    const hasNodes = Object.values(b).some((day) =>
      day?.some((sub) => sub.length > 0),
    );
    if (!boardHydratedRef.current && !hasNodes && e.length === 0) {
      return;
    }
    const n = flattenNodesByDateFromBoards(b);
    const vp = { ...boardViewportByDateRef.current };
    const { linksBySubBoardByDate, linksByDate } = buildSubBoardLinksForPersist(
      b,
      BOARD_NODE_SIZE,
      vp,
    );
    const payload = {
      nodes: [] as QuickNode[],
      nodesByDate: n,
      boardsByDate: b,
      linksBySubBoardByDate,
      linksByDate,
      entries: e,
      boardViewportByDate: vp,
    };
    const key = boardStorageKeyRef.current;
    void saveQuickBoard(payload, key).then(() => {
      DeviceEventEmitter.emit(QUICK_BOARD_PERSISTED_EVENT, { storageKey: key });
    });
    const t = tokenRef.current;
    if (t) {
      setCloudBoardSync({ status: "syncing" });
      const mergeOnConflict = (
        remoteBoard: Parameters<typeof mergeBoardPayloadPreferLocal>[0],
        attempted: Parameters<typeof mergeBoardPayloadPreferLocal>[1],
      ) => {
        const merged = mergeBoardPayloadPreferLocal(remoteBoard, attempted);
        boardsByDateRef.current = merged.boardsByDate ?? {};
        entriesRef.current = merged.entries;
        boardViewportByDateRef.current = merged.boardViewportByDate ?? {};
        setBoardsByDate(merged.boardsByDate ?? boardsByDateFromFlatNodes(merged.nodesByDate));
        setEntries(merged.entries);
        void saveQuickBoard(merged, key).then(() => {
          DeviceEventEmitter.emit(QUICK_BOARD_PERSISTED_EVENT, { storageKey: key });
        });
        return merged;
      };
      void putRemoteBoard(t, payload, {
        baseUpdatedAt: remoteBoardUpdatedAtRef.current,
        mergeOnConflict,
      })
        .then((result) => {
          if (result.kind === "ok") {
            remoteBoardUpdatedAtRef.current = result.updatedAt;
            setCloudBoardSync({ status: "idle" });
            return;
          }
          if (result.kind === "conflict") {
            remoteBoardUpdatedAtRef.current = result.updatedAt;
            setCloudBoardSync({
              status: "error",
              message: "Plan changed on the server. Pull the tab again or tap Retry.",
            });
            return;
          }
          if (result.kind === "network") {
            setCloudBoardSync({
              status: "error",
              message: "Could not reach the server. Changes are saved on this device.",
            });
            return;
          }
          setCloudBoardSync({
            status: "error",
            message: result.message ?? "Cloud sync failed.",
          });
        })
        .catch((e) => {
          if (e instanceof ApiSessionExpiredError) {
            setCloudBoardSync({ status: "idle" });
            void signOut();
            return;
          }
          setCloudBoardSync({
            status: "error",
            message: e instanceof Error ? e.message : "Cloud sync failed.",
          });
        });
    } else {
      setCloudBoardSync({ status: "idle" });
    }
  }, [signOut]);

  useEffect(() => {
    setBoardPlanCopyHandler(({ fromDate, targetDates, replaceTarget }) => {
      const snap = {
        nodesByDate: flattenNodesByDateFromBoards(boardsByDateRef.current),
        entries: entriesRef.current,
        boardViewportByDate: { ...boardViewportByDateRef.current },
      };
      const out = applyBoardDayCopy(snap, fromDate, targetDates, {
        replaceTarget,
      });
      if (out.stats.nodesAdded === 0 && out.stats.entriesAdded === 0) {
        return { ok: true as const, stats: out.stats };
      }
      setBoardsByDate((bprev) => {
        const next: Record<string, QuickNode[][]> = { ...bprev };
        for (const t of targetDates) {
          const n = out.nodesByDate[t];
          if (n === undefined) {
            continue;
          }
          next[t] = n.length > 0 ? [n] : [[]];
        }
        return next;
      });
      entriesRef.current = out.entries;
      boardViewportByDateRef.current = out.boardViewportByDate;
      setEntries(out.entries);
      persistBoardSnapshot();
      return { ok: true as const, stats: out.stats };
    });
    return () => setBoardPlanCopyHandler(null);
  }, [persistBoardSnapshot]);

  useLayoutEffect(() => {
    boardLoadGenRef.current += 1;
    setBoardsByDate({});
    setSubBoardIndexByDate({});
    setEntries([]);
    boardViewportByDateRef.current = {};
    boardHydratedRef.current = false;
    boardDataOwnerRef.current = undefined;
    setQuickBoardSaveEnabled(false);
    boardCloudIdentityRef.current = "";
    remoteBoardUpdatedAtRef.current = null;
    setCloudBoardSync({ status: "idle" });
    setBoardBootstrapPending(true);
  }, [user?.id]);

  useFocusEffect(
    useCallback(() => {
      const storageKeyWhenOpened = boardStorageKey;
      const applyPayload = (payload: Awaited<ReturnType<typeof loadQuickBoard>>) => {
        const dateKey = selectedDateRef.current;
        const incoming =
          Object.keys(payload.nodesByDate).length > 0
            ? payload.nodesByDate
            : payload.nodes.length > 0
              ? { [dateKey]: payload.nodes }
              : {};
        /**
         * Always merge disk → state (local node id wins). That way a slow read, or
         * switching tabs before `saveQuickBoard` finishes, cannot wipe in‑memory edits.
         */
        const incFlat = sanitizeNodesByDate(incoming);
        const incBoards: Record<string, QuickNode[][]> =
          payload.boardsByDate &&
          typeof payload.boardsByDate === "object" &&
          Object.keys(payload.boardsByDate).length > 0
            ? mergeBoardsByDatePreferLocal(undefined, payload.boardsByDate)
            : boardsByDateFromFlatNodes(incFlat);
        setBoardsByDate((prev) =>
          mergeBoardsByDatePreferLocal(incBoards, prev),
        );
        setEntries((prev) =>
          mergeQuickEntriesPreferLocal(payload.entries, prev),
        );
        if (
          payload.boardViewportByDate &&
          typeof payload.boardViewportByDate === "object"
        ) {
          boardViewportByDateRef.current = {
            ...boardViewportByDateRef.current,
            ...payload.boardViewportByDate,
          };
        }
        boardHydratedRef.current = true;
        boardDataOwnerRef.current = user?.id ?? null;
        setQuickBoardSaveEnabled(true);
      };

      const identity = `${boardStorageKey}|${token ?? ""}`;
      const shouldPullCloud =
        Boolean(token) && boardCloudIdentityRef.current !== identity;

      /** Show blocking spinner only until local disk payload is first applied. */
      if (!boardHydratedRef.current) {
        setBoardBootstrapPending(true);
      }

      let cancelled = false;
      const loadGenAtStart = boardLoadGenRef.current;
      const run = async () => {
        try {
          const key = boardStorageKey;
          let local = await loadQuickBoard(key);
          if (cancelled || loadGenAtStart !== boardLoadGenRef.current) return;
          applyPayload(local);
          if (loadGenAtStart === boardLoadGenRef.current) {
            setBoardBootstrapPending(false);
          }
          if (shouldPullCloud && token) {
            try {
              const { board: remote, updatedAt: remoteUpdatedAt } =
                await fetchRemoteBoard(token);
              if (cancelled || loadGenAtStart !== boardLoadGenRef.current) {
                return;
              }
              local = mergeBoardPayloadPreferLocal(remote, local);
              await saveQuickBoard(local, key);
              if (cancelled || loadGenAtStart !== boardLoadGenRef.current) {
                return;
              }
              applyPayload(local);
              remoteBoardUpdatedAtRef.current = remoteUpdatedAt;
              setCloudBoardSync({ status: "idle" });
            } catch (e) {
              if (e instanceof ApiSessionExpiredError) {
                await signOut();
                return;
              }
              if (__DEV__) {
                console.warn("[MainBuilderTab] cloud board pull failed", e);
              }
            }
          }
          if (cancelled || loadGenAtStart !== boardLoadGenRef.current) return;
          boardCloudIdentityRef.current = identity;
        } catch (e) {
          if (__DEV__) {
            console.warn("[MainBuilderTab] board load failed", e);
          }
          /** Allow blur persist once we have local nodes; do not enable autosave (would write `{}`). */
          boardHydratedRef.current = true;
        } finally {
          if (loadGenAtStart === boardLoadGenRef.current) {
            setBoardBootstrapPending(false);
          }
        }
      };

      void run();

      return () => {
        cancelled = true;
        if (boardSaveDebounceRef.current) {
          clearTimeout(boardSaveDebounceRef.current);
          boardSaveDebounceRef.current = null;
        }
        if (storageKeyWhenOpened !== boardStorageKeyRef.current) {
          return;
        }
        persistBoardSnapshot();
      };
    }, [persistBoardSnapshot, boardStorageKey, token, user?.id, signOut]),
  );

  useEffect(() => {
    if (!quickBoardSaveEnabled) return;
    if (boardSaveDebounceRef.current) {
      clearTimeout(boardSaveDebounceRef.current);
    }
    boardSaveDebounceRef.current = setTimeout(() => {
      boardSaveDebounceRef.current = null;
      persistBoardSnapshot();
    }, QUICK_BOARD_SAVE_DEBOUNCE_MS);
    return () => {
      if (boardSaveDebounceRef.current) {
        clearTimeout(boardSaveDebounceRef.current);
        boardSaveDebounceRef.current = null;
      }
    };
  }, [quickBoardSaveEnabled, boardsByDate, entries, persistBoardSnapshot]);

  useEffect(() => {
    if (Platform.OS === "web" || !quickBoardSaveEnabled) return;
    if (planNotifDebounceRef.current) clearTimeout(planNotifDebounceRef.current);
    planNotifDebounceRef.current = setTimeout(() => {
      planNotifDebounceRef.current = null;
      void syncBoardPlanNotifications({
        nodesByDate: flattenNodesByDateFromBoards(boardsByDateRef.current),
        entries: entriesRef.current,
        boardViewportByDate: boardViewportByDateRef.current,
        data,
        regimens,
        healthLogs,
        supplies,
      });
    }, 1000);
    return () => {
      if (planNotifDebounceRef.current) {
        clearTimeout(planNotifDebounceRef.current);
        planNotifDebounceRef.current = null;
      }
    };
  }, [
    quickBoardSaveEnabled,
    boardsByDate,
    entries,
    data,
    regimens,
    healthLogs,
    supplies,
    preferences.planRemindersEnabled,
  ]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (next: AppStateStatus) => {
      if (next === "background" || next === "inactive") {
        if (boardSaveDebounceRef.current) {
          clearTimeout(boardSaveDebounceRef.current);
          boardSaveDebounceRef.current = null;
        }
        persistBoardSnapshot();
      }
    });
    return () => sub.remove();
  }, [persistBoardSnapshot]);

  useEffect(() => {
    setTrashHot(false);
    prevTrashHotRef.current = false;
    setClusterDeleteArmed(false);
    setSubBoardPointerLock(false);
  }, [selectedDate]);

  useEffect(() => {
    if (trashHot && !prevTrashHotRef.current) {
      appHaptics.impactAsync(ImpactFeedbackStyle.Light).catch(() => {});
    }
    prevTrashHotRef.current = trashHot;
  }, [trashHot]);

  /** Tap → type picker must not leave the trash dock visible (pan can cancel without onEnd). */
  useEffect(() => {
    if (activeNodeId != null || quickType != null) {
      setDraggingNodeId(null);
      flushDragMoveRaf();
      setDragPreview(null);
      setTrashHot(false);
      setClusterDeleteArmed(false);
    }
  }, [activeNodeId, quickType, flushDragMoveRaf]);

  useEffect(() => () => flushDragMoveRaf(), [flushDragMoveRaf]);

  const spawnNodeAt = useCallback(
    (at?: { x: number; y: number }) => {
      setActiveNodeId(null);
      setQuickType(null);
      setClusterDeleteArmed(false);
      let spawnX: number;
      let spawnY: number;
      if (
        at &&
        boardSize.w > 0 &&
        Number.isFinite(at.x) &&
        Number.isFinite(at.y)
      ) {
        spawnX = Math.max(
          8,
          Math.min(at.x - BOARD_NODE_SIZE / 2, maxNodeX),
        );
        spawnY = Math.max(
          8,
          Math.min(at.y - BOARD_NODE_SIZE / 2, maxNodeY),
        );
      } else {
        const centerX = Math.max(
          8,
          Math.min(boardSize.w * 0.5 - BOARD_NODE_SIZE * 0.5, maxNodeX),
        );
        const centerY = Math.max(8, Math.min(boardSize.h * 0.38, maxNodeY));
        const randX = (Math.random() - 0.5) * 180;
        const randY = (Math.random() - 0.5) * 180;
        const step = spawnCount % 6;
        const staggerX = (step - 2.5) * 8;
        const staggerY = (2.5 - step) * 7;
        spawnX = Math.max(8, Math.min(centerX + randX + staggerX, maxNodeX));
        spawnY = Math.max(8, Math.min(centerY + randY + staggerY, maxNodeY));
      }
      const newNodeId = `${Date.now()}-${Math.round(Math.random() * 9999)}`;
      setBoardsByDate((prev) => {
        const sub = subBoardIndexByDateRef.current[selectedDate] ?? 0;
        const list = getDayBoardsOrDefault(prev, selectedDate);
        return setSubBoardAt(prev, selectedDate, sub, [
          ...(list[sub] ?? []),
          {
            id: newNodeId,
            x: spawnX,
            y: spawnY,
            tint:
              palette.hrt.linkClusterTints[
                Math.floor(Math.random() * palette.hrt.linkClusterTints.length)
              ],
          },
        ]);
      });
      setSpawnCount((n) => n + 1);
    },
    [
      boardSize.w,
      boardSize.h,
      maxNodeX,
      maxNodeY,
      selectedDate,
      spawnCount,
      palette.hrt.linkClusterTints,
    ],
  );

  const boardDoubleTapRef = useRef<number | null>(null);

  const onBoardDoubleTapPress = useCallback(
    (locationX: number, locationY: number) => {
      const t = Date.now();
      const prev = boardDoubleTapRef.current;
      if (prev != null && t - prev < DOUBLE_TAP_MS) {
        boardDoubleTapRef.current = null;
        spawnNodeAt({ x: locationX, y: locationY });
        appHaptics.notificationAsync(NotificationFeedbackType.Success).catch(
          () => {},
        );
      } else {
        boardDoubleTapRef.current = t;
      }
    },
    [spawnNodeAt],
  );

  const removeNodesByIds = useCallback(
    (ids: string[]) => {
      if (!ids.length) return;
      const idSet = new Set(ids);
      setBoardsByDate((b) =>
        removeNodeIdsFromDayAllSubs(b, selectedDate, idSet),
      );
      /** Orphaned day-list rows (created with boardNodeId) would otherwise keep showing on Today. */
      setEntries((prev) =>
        prev.filter(
          (e) => !e.boardNodeId || !idSet.has(e.boardNodeId),
        ),
      );
      setActiveNodeId((cur) => (cur && idSet.has(cur) ? null : cur));
      setTrashHot(false);
      setClusterDeleteArmed(false);
      appHaptics.notificationAsync(NotificationFeedbackType.Success).catch(
        () => {},
      );
    },
    [selectedDate],
  );

  /** Trash / sheet delete — one bubble only (chain stays unless Erase row is armed). */
  const removeSingleNodeById = useCallback(
    (id: string) => {
      removeNodesByIds([id]);
    },
    [removeNodesByIds],
  );

  /** Add full / quick hair rows from the Hair node sheet (not the type picker). */
  const applyHairwashPackFromForm = useCallback(
    (which: "full" | "quick") => {
      const flowId = quickFlowNodeIdRef.current;
      if (flowId) {
        const node = dayNodes.find((n) => n.id === flowId);
        if (node && !node.iconType) {
          removeSingleNodeById(flowId);
        }
      }
      if (which === "full") {
        addHairwashRoutinePack();
      } else {
        addHairwashQuickStrip();
      }
      quickFlowNodeIdRef.current = null;
      quickFormIsEditRef.current = false;
      setQuickFormIsEdit(false);
      setCoachIntentPick(null);
      setTimeAnchorMode("exact");
      setTimeFlexPick(null);
      setPlaceDraftLat(null);
      setPlaceDraftLng(null);
      setPickDateYmd(formatYmdLocal(new Date()));
      setHairPhaseDraft("slot");
      setMedSheetHrtKind(undefined);
      setQuickType(null);
    },
    [
      dayNodes,
      addHairwashRoutinePack,
      addHairwashQuickStrip,
      removeSingleNodeById,
    ],
  );

  /** Erase row mode — removes the whole linked component for this bubble. */
  const removeLinkedClusterById = useCallback(
    (id: string) => {
      const boardW = Math.max(220, boardSize.w);
      const boardH = Math.max(260, boardSize.h);
      const links = computeBoardLinks(
        dayNodes,
        BOARD_NODE_SIZE,
        boardW,
        boardH,
      );
      const cluster = linkedClusterNodeIds(
        links,
        id,
        new Set(dayNodes.map((n) => n.id)),
      );
      removeNodesByIds(cluster.size > 0 ? [...cluster] : [id]);
    },
    [boardSize.h, boardSize.w, dayNodes, removeNodesByIds],
  );

  const todayYmd = formatYmdLocal(new Date());

  const onBoardPrevDay = useCallback(() => {
    setSelectedDate(addCalendarDays(selectedDate, -1));
    setClusterDeleteArmed(false);
  }, [selectedDate, setSelectedDate]);

  const onBoardNextDay = useCallback(() => {
    setSelectedDate(addCalendarDays(selectedDate, 1));
    setClusterDeleteArmed(false);
  }, [selectedDate, setSelectedDate]);

  const onBoardGoToday = useCallback(() => {
    setSelectedDate(formatYmdLocal(new Date()));
    setClusterDeleteArmed(false);
  }, [setSelectedDate]);

  const onAiReadBoard = useCallback(() => {
    setClusterDeleteArmed(false);
    const boardW = Math.max(220, boardSize.w);
    const boardH = Math.max(260, boardSize.h);
    const links = computeBoardLinks(
      dayNodes,
      BOARD_NODE_SIZE,
      boardW,
      boardH,
    );
    const narrative = buildNodeLinkScheduleNarrative({
      nodes: dayNodes,
      links,
      entries,
      dayIso: selectedDate,
    });
    if (!narrative.rows.length) {
      return;
    }
    if (narrative.rows.length > 1) {
      appHaptics.notificationAsync(NotificationFeedbackType.Success).catch(
        () => {},
      );
      return;
    }
    appHaptics.notificationAsync(NotificationFeedbackType.Success).catch(
      () => {},
    );
  }, [boardSize.h, boardSize.w, dayNodes, entries, selectedDate]);

  const onNodeAiAction = useCallback(
    (action: BoardNodeAiAction) => {
      setClusterDeleteArmed(false);
      switch (action) {
        case "summarize":
          onAiReadBoard();
          break;
        case "pack_morning":
          addMorningRhythmPack();
          break;
        case "pack_move":
          addMoveRestPack();
          break;
        case "pack_evening":
          addEveningWindDownPack();
          break;
        case "pack_hair_full":
          addHairwashRoutinePack();
          break;
        case "pack_hair_quick":
          addHairwashQuickStrip();
          break;
        case "align_last_peer":
          if (!activeNodeId) {
            break;
          }
          alignActiveWithLastPeer();
          break;
        case "duplicate_next_day":
          if (!activeNodeId) {
            break;
          }
          duplicateActiveToTomorrow();
          break;
        case "snap_all_grid":
          setBoardsByDate((prev) => {
            const sub = subBoardIndexByDateRef.current[selectedDate] ?? 0;
            const list = getDayBoardsOrDefault(prev, selectedDate);
            return setSubBoardAt(
              prev,
              selectedDate,
              sub,
              snapAllNodesToGridPositions(
                list[sub] ?? [],
                maxNodeX,
                maxNodeY,
              ),
            );
          });
          appHaptics.notificationAsync(NotificationFeedbackType.Success).catch(
            () => {},
          );
          break;
        case "spawn_quick_bubble":
          spawnNodeAt();
          break;
        case "hint_layout":
          break;
        case "hint_today_nav":
          break;
        case "hint_schedule":
          break;
      }
    },
    [
      activeNodeId,
      addEveningWindDownPack,
      addHairwashQuickStrip,
      addHairwashRoutinePack,
      addMorningRhythmPack,
      addMoveRestPack,
      alignActiveWithLastPeer,
      duplicateActiveToTomorrow,
      maxNodeX,
      maxNodeY,
      onAiReadBoard,
      selectedDate,
      setBoardsByDate,
      spawnNodeAt,
    ],
  );

  const onToggleClusterDelete = useCallback(() => {
    setClusterDeleteArmed((armed) => !armed);
  }, []);

  const onMoveEnd = useCallback(
    (id: string, x: number, y: number) => {
      flushDragMoveRaf();
      setDragPreview(null);
      const cx = x + BOARD_NODE_SIZE / 2;
      const cy = y + BOARD_NODE_SIZE / 2;
      setTrashHot(false);
      if (hitTrash(cx, cy)) {
        const n = dayNodes.find((nn) => nn.id === id);
        if (n) {
          setTrashFlight({
            key: Date.now(),
            x,
            y,
            node: { ...n, x, y },
            linkBorder: linkBorderByNodeId[id],
          });
        }
        removeSingleNodeById(id);
        return;
      }
      const moved = dayNodes.find((nn) => nn.id === id);
      const snapped = moved
        ? applyBoardDropSnapping(moved, x, y, dayNodes, maxNodeX, maxNodeY)
        : { x, y };
      setBoardsByDate((b) =>
        mapNodeInAnySubById(b, selectedDate, id, (n) => ({
          ...n,
          x: snapped.x,
          y: snapped.y,
        })),
      );
    },
    [
      flushDragMoveRaf,
      hitTrash,
      removeSingleNodeById,
      selectedDate,
      dayNodes,
      linkBorderByNodeId,
      maxNodeX,
      maxNodeY,
      boardSize.w,
      boardSize.h,
    ],
  );

  const clearTrashFlight = useCallback(() => setTrashFlight(null), []);

  const trashPulse = useSharedValue(1);
  const trashDockOpacity = useSharedValue(0);

  useEffect(() => {
    const on = draggingNodeId != null;
    if (preferences.reduceMotion) {
      trashDockOpacity.value = on ? 1 : 0;
    } else {
      trashDockOpacity.value = withSpring(on ? 1 : 0, {
        damping: 14,
        stiffness: 400,
        mass: 0.52,
      });
    }
  }, [draggingNodeId, preferences.reduceMotion, trashDockOpacity]);

  useEffect(() => {
    if (!trashFlight || preferences.reduceMotion) return;
    trashPulse.value = withSequence(
      withSpring(1.08, { damping: 12, stiffness: 480 }),
      withSpring(1, { damping: 16, stiffness: 420 }),
    );
  }, [trashFlight?.key, preferences.reduceMotion, trashFlight, trashPulse]);

  const trashDockAnimStyle = useAnimatedStyle(() => {
    const enterScale = interpolate(
      trashDockOpacity.value,
      [0, 1],
      [0.72, 1],
    );
    return {
      opacity: trashDockOpacity.value,
      transform: [
        {
          translateY: interpolate(trashDockOpacity.value, [0, 1], [28, 0]),
        },
        { scale: enterScale * trashPulse.value },
      ],
    };
  });

  const onDragMove = useCallback((id: string, x: number, y: number) => {
    pendingDragRef.current = { id, x, y };
    if (dragMoveRafRef.current != null) return;
    dragMoveRafRef.current = requestAnimationFrame(() => {
      dragMoveRafRef.current = null;
      const p = pendingDragRef.current;
      if (!p) return;
      const cx = p.x + BOARD_NODE_SIZE / 2;
      const cy = p.y + BOARD_NODE_SIZE / 2;
      setTrashHot(hitTrashRef.current(cx, cy));

      const nodes = dayNodesRef.current;
      const nCount = nodes.length;
      // Intent+spatial are cheaper now; keep a light throttle on huge boards to cap React commits.
      const linkRefreshMs =
        nCount > 56 ? 64 : nCount > 40 ? 44 : nCount > 24 ? 28 : 0;
      const now = Date.now();
      if (
        linkRefreshMs > 0 &&
        now - lastDragLinkRefreshRef.current < linkRefreshMs
      ) {
        return;
      }
      lastDragLinkRefreshRef.current = now;
      setDragPreview({ id: p.id, x: p.x, y: p.y });
    });
  }, []);

  const onDragActiveChange = useCallback(
    (id: string, active: boolean) => {
      if (active) {
        draggingIdScrollRef.current = id;
      } else {
        draggingIdScrollRef.current = null;
      }
      if (Platform.OS !== "web") {
        const enable =
          subBoardPageCountScrollRef.current > 1 &&
          !draggingIdScrollRef.current &&
          !subBoardPtrLockScrollRef.current;
        const s = subBoardScrollRef.current as unknown as
          | { setNativeProps: (o: { scrollEnabled: boolean }) => void }
          | null;
        s?.setNativeProps({ scrollEnabled: enable });
      }
      setDraggingNodeId(active ? id : null);
      if (active) {
        setClusterDeleteArmed(false);
        const ns = dayNodesRef.current;
        const bw = boardSizeRef.current.w;
        const bh = boardSizeRef.current.h;
        const boardW = Math.max(BOARD_LINK_MIN_W, bw);
        const boardH = Math.max(BOARD_LINK_MIN_H, bh);
        const nodeIds = ns.map((n) => n.id);
        const links = computeBoardLinks(ns, BOARD_NODE_SIZE, boardW, boardH);
        linkCanonAtDragStartRef.current =
          linkCanonicalByNodeId(links, nodeIds).get(id) ?? id;
        lastDragLinkRefreshRef.current = 0;
      } else {
        linkCanonAtDragStartRef.current = null;
      }
      if (active && preferences.reduceMotion !== true) {
        appHaptics.impactAsync(ImpactFeedbackStyle.Medium).catch(() => {});
      }
      if (!active) {
        flushDragMoveRaf();
        setDragPreview(null);
      }
    },
    [flushDragMoveRaf, preferences.reduceMotion],
  );

  const onSubBoardPointerLock = useCallback((locked: boolean) => {
    subBoardPtrLockScrollRef.current = locked;
    setSubBoardPointerLock(locked);
    if (Platform.OS !== "web") {
      const enable =
        subBoardPageCountScrollRef.current > 1 &&
        !draggingIdScrollRef.current &&
        !subBoardPtrLockScrollRef.current;
      const s = subBoardScrollRef.current as unknown as
        | { setNativeProps: (o: { scrollEnabled: boolean }) => void }
        | null;
      s?.setNativeProps({ scrollEnabled: enable });
    }
  }, []);

  const confirmMedFromBoard = useCallback(
    (p: { name: string; dosage?: string; hrtMedKind?: HrtMedKind }) => {
      const nid = quickFlowNodeIdRef.current;
      const cap = p.name.trim();
      const editing = quickFormIsEditRef.current;
      const dayMeds = data[selectedDate] ?? [];

      let linkedId: string | undefined;

      if (!editing) {
        const created = addMedWithRepeat(
          cap,
          BOARD_MED_DEFAULT_TIME,
          p.dosage?.trim() || undefined,
          "once",
          p.hrtMedKind ? { hrtMedKind: p.hrtMedKind } : undefined,
        );
        linkedId = created[0];
      } else if (nid) {
        const nodeList = flattenDaySubBoardsToNodes(
          getDayBoardsOrDefault(boardsByDateRef.current, selectedDate),
        );
        const node = nodeList.find((x) => x.id === nid);
        linkedId = node?.linkedPharmacyMedId?.trim();
        if (!linkedId && node?.caption?.trim()) {
          const hit = dayMeds.find((m) =>
            medMatchesBoardCaption(m, node.caption!.trim()),
          );
          linkedId = hit?.id;
        }
        if (linkedId) {
          updateMed(selectedDate, linkedId, {
            name: cap,
            dosage: p.dosage?.trim() || undefined,
            hrtMedKind: p.hrtMedKind,
          });
        }
      }

      if (nid) {
        setBoardsByDate((b) =>
          mapNodeInAnySubById(b, selectedDate, nid, (n) => {
            const next: QuickNode = {
              ...n,
              iconType: "med" as const,
              caption: cap,
            };
            if (p.hrtMedKind) next.hrtMedKind = p.hrtMedKind;
            else delete next.hrtMedKind;
            if (linkedId) next.linkedPharmacyMedId = linkedId;
            return next;
          }),
        );
      }
      quickFlowNodeIdRef.current = null;
      quickFormIsEditRef.current = false;
      setQuickFormIsEdit(false);
      setQuickType(null);
      setMedSheetHrtKind(undefined);
      setActiveNodeId(null);
      setQuickTitle("");
      setCoachIntentPick(null);
      setQuickDetail("");
      setEventTime("12:00");
      appHaptics.notificationAsync(NotificationFeedbackType.Success).catch(
        () => {},
      );
    },
    [addMedWithRepeat, data, selectedDate, updateMed],
  );

  useEffect(() => {
    if (quickType === "med") setMedPickerKey((k) => k + 1);
  }, [quickType]);

  const saveItem = () => {
    if (!quickType) return;
    if (quickType === "med") return;
    if (
      (quickType === "task" ||
        quickType === "reminder" ||
        quickType === "meal" ||
        quickType === "exercise" ||
        quickType === "hydration" ||
        quickType === "break" ||
        quickType === "resource" ||
        quickType === "sleep" ||
        quickType === "errand" ||
        quickType === "call" ||
        quickType === "transit" ||
        quickType === "memo") &&
      !quickTitle.trim()
    ) {
      return;
    }

    if (quickType === "step") {
      const nid = quickFlowNodeIdRef.current;
      if (!nid) {
        setQuickType(null);
        setCoachIntentPick(null);
        return;
      }
      const stepN = Math.min(
        STEP_NUM_MAX,
        Math.max(STEP_NUM_MIN, Math.round(stepNodeNumber)),
      );
      const hex = hexForStepCode(stepColorCode);
      setBoardsByDate((b) =>
        mapNodeInAnySubById(b, selectedDate, nid, (n) => {
          const next: QuickNode = {
            ...n,
            iconType: "step" as const,
            stepNumber: stepN,
            stepColorCode,
            tint: hex,
            caption: undefined,
          };
          delete next.hairPhase;
          delete next.timeOfDay;
          delete next.timeFlexBand;
          delete next.pickedDate;
          delete next.mapLat;
          delete next.mapLng;
          delete next.durationMinutes;
          return next;
        }),
      );
      const editing = quickFormIsEditRef.current;
      const stepTitle = `Step ${stepN} · ${stepColorCode}`;
      if (editing) {
        const ex = entries.find(
          (e) =>
            e.boardNodeId === nid &&
            e.date === selectedDate &&
            e.kind === "step",
        );
        if (ex) {
          setEntries((prev) =>
            prev.map((e) =>
              e.id === ex.id
                ? { ...e, title: stepTitle, detail: undefined }
                : e,
            ),
          );
        } else {
          setEntries((prev) => [
            {
              id: `${Date.now()}-${Math.round(Math.random() * 9999)}`,
              kind: "step",
              title: stepTitle,
              date: selectedDate,
              createdAt: new Date().toISOString(),
              boardNodeId: nid,
            },
            ...prev,
          ]);
        }
      } else {
        setEntries((prev) => [
          {
            id: `${Date.now()}-${Math.round(Math.random() * 9999)}`,
            kind: "step",
            title: stepTitle,
            date: selectedDate,
            createdAt: new Date().toISOString(),
            boardNodeId: nid,
          },
          ...prev,
        ]);
      }
      quickFlowNodeIdRef.current = null;
      quickFormIsEditRef.current = false;
      setQuickFormIsEdit(false);
      setQuickType(null);
      setCoachIntentPick(null);
      setQuickDetail("");
      appHaptics.notificationAsync(NotificationFeedbackType.Success).catch(
        () => {},
      );
      return;
    }

    if (quickType === "time") {
      const nid = quickFlowNodeIdRef.current;
      if (!nid) {
        setQuickType(null);
        setCoachIntentPick(null);
        setTimeAnchorMode("exact");
        setTimeFlexPick(null);
        return;
      }
      const useFlex = timeAnchorMode === "flex" && timeFlexPick != null;
      const timeStr = formatTimeInput(eventTime);
      const listTitle = useFlex
        ? timeFlexBandDisplayLabel(timeFlexPick)
        : timeStr;
      setBoardsByDate((b) =>
        mapNodeInAnySubById(b, selectedDate, nid, (n) => {
          const next: QuickNode = {
            ...n,
            iconType: "time" as const,
            caption: undefined,
          };
          if (useFlex) {
            next.timeFlexBand = timeFlexPick!;
            delete next.timeOfDay;
          } else {
            next.timeOfDay = timeStr;
            delete next.timeFlexBand;
          }
          if (coachIntentPick) next.coachIntent = coachIntentPick;
          else delete next.coachIntent;
          delete next.hairPhase;
          {
            const dmRaw = durationDraft.trim();
            const dmN = dmRaw ? parseInt(dmRaw, 10) : NaN;
            if (Number.isFinite(dmN) && dmN > 0 && dmN <= 24 * 60) {
              next.durationMinutes = dmN;
            } else {
              delete next.durationMinutes;
            }
          }
          return next;
        }),
      );
      const editing = quickFormIsEditRef.current;
      if (editing) {
        const ex = entries.find(
          (e) =>
            e.boardNodeId === nid &&
            e.date === selectedDate &&
            e.kind === "time",
        );
        if (ex) {
          setEntries((prev) =>
            prev.map((e) =>
              e.id === ex.id
                ? { ...e, title: listTitle, detail: undefined }
                : e,
            ),
          );
        } else {
          setEntries((prev) => [
            {
              id: `${Date.now()}-${Math.round(Math.random() * 9999)}`,
              kind: "time",
              title: listTitle,
              date: selectedDate,
              createdAt: new Date().toISOString(),
              boardNodeId: nid,
            },
            ...prev,
          ]);
        }
      } else {
        setEntries((prev) => [
          {
            id: `${Date.now()}-${Math.round(Math.random() * 9999)}`,
            kind: "time",
            title: listTitle,
            date: selectedDate,
            createdAt: new Date().toISOString(),
            boardNodeId: nid,
          },
          ...prev,
        ]);
      }
      quickFlowNodeIdRef.current = null;
      quickFormIsEditRef.current = false;
      setQuickFormIsEdit(false);
      setQuickType(null);
      setCoachIntentPick(null);
      setQuickDetail("");
      setEventTime("12:00");
      setTimeAnchorMode("exact");
      setTimeFlexPick(null);
      setDurationDraft("");
      appHaptics.notificationAsync(NotificationFeedbackType.Success).catch(
        () => {},
      );
      return;
    }

    if (quickType === "hair") {
      const nid = quickFlowNodeIdRef.current;
      if (!nid) {
        setQuickType(null);
        setCoachIntentPick(null);
        setTimeAnchorMode("exact");
        setTimeFlexPick(null);
        setHairPhaseDraft("slot");
        return;
      }
      const phase = hairPhaseDraft;
      const listTitle = hairEntryListTitle({
        hairPhase: phase,
        timeOfDay: undefined,
        timeFlexBand: undefined,
        caption: undefined,
      });
      setBoardsByDate((b) =>
        mapNodeInAnySubById(b, selectedDate, nid, (n) => {
          const next: QuickNode = {
            ...n,
            iconType: "hair" as const,
            hairPhase: phase,
          };
          delete next.caption;
          delete next.stepNumber;
          delete next.stepColorCode;
          delete next.pickedDate;
          delete next.mapLat;
          delete next.mapLng;
          delete next.timeOfDay;
          delete next.timeFlexBand;
          delete next.durationMinutes;
          if (coachIntentPick) next.coachIntent = coachIntentPick;
          else delete next.coachIntent;
          return next;
        }),
      );
      const editing = quickFormIsEditRef.current;
      if (editing) {
        const ex = entries.find(
          (e) =>
            e.boardNodeId === nid &&
            e.date === selectedDate &&
            e.kind === "hair",
        );
        if (ex) {
          setEntries((prev) =>
            prev.map((e) =>
              e.id === ex.id
                ? { ...e, title: listTitle, detail: undefined }
                : e,
            ),
          );
        } else {
          setEntries((prev) => [
            {
              id: `${Date.now()}-${Math.round(Math.random() * 9999)}`,
              kind: "hair",
              title: listTitle,
              date: selectedDate,
              createdAt: new Date().toISOString(),
              boardNodeId: nid,
            },
            ...prev,
          ]);
        }
      } else {
        setEntries((prev) => [
          {
            id: `${Date.now()}-${Math.round(Math.random() * 9999)}`,
            kind: "hair",
            title: listTitle,
            date: selectedDate,
            createdAt: new Date().toISOString(),
            boardNodeId: nid,
          },
          ...prev,
        ]);
      }
      quickFlowNodeIdRef.current = null;
      quickFormIsEditRef.current = false;
      setQuickFormIsEdit(false);
      setQuickType(null);
      setCoachIntentPick(null);
      setQuickDetail("");
      setQuickTitle("");
      setEventTime("12:00");
      setTimeAnchorMode("exact");
      setTimeFlexPick(null);
      setHairPhaseDraft("slot");
      appHaptics.notificationAsync(NotificationFeedbackType.Success).catch(
        () => {},
      );
      return;
    }

    if (quickType === "pickDate") {
      const nid = quickFlowNodeIdRef.current;
      if (!nid) {
        setQuickType(null);
        setCoachIntentPick(null);
        return;
      }
      const ymd = pickDateYmd.trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) {
        return;
      }
      const cap = quickTitle.trim();
      const pretty = formatBoardDateReadable(ymd);
      const listTitle = cap ? `${pretty} — ${cap}` : pretty;
      setBoardsByDate((b) =>
        mapNodeInAnySubById(b, selectedDate, nid, (n) => {
          const next: QuickNode = {
            ...n,
            iconType: "pickDate" as const,
            pickedDate: ymd,
            caption: cap || undefined,
          };
          delete next.mapLat;
          delete next.mapLng;
          delete next.timeOfDay;
          delete next.timeFlexBand;
          delete next.stepNumber;
          delete next.stepColorCode;
          delete next.hairPhase;
          delete next.durationMinutes;
          if (coachIntentPick) next.coachIntent = coachIntentPick;
          else delete next.coachIntent;
          return next;
        }),
      );
      const editing = quickFormIsEditRef.current;
      if (editing) {
        const ex = entries.find(
          (e) =>
            e.boardNodeId === nid &&
            e.date === selectedDate &&
            e.kind === "pickDate",
        );
        if (ex) {
          setEntries((prev) =>
            prev.map((e) =>
              e.id === ex.id
                ? { ...e, title: listTitle, detail: undefined }
                : e,
            ),
          );
        } else {
          setEntries((prev) => [
            {
              id: `${Date.now()}-${Math.round(Math.random() * 9999)}`,
              kind: "pickDate",
              title: listTitle,
              date: selectedDate,
              createdAt: new Date().toISOString(),
              boardNodeId: nid,
            },
            ...prev,
          ]);
        }
      } else {
        setEntries((prev) => [
          {
            id: `${Date.now()}-${Math.round(Math.random() * 9999)}`,
            kind: "pickDate",
            title: listTitle,
            date: selectedDate,
            createdAt: new Date().toISOString(),
            boardNodeId: nid,
          },
          ...prev,
        ]);
      }
      quickFlowNodeIdRef.current = null;
      quickFormIsEditRef.current = false;
      setQuickFormIsEdit(false);
      setQuickType(null);
      setCoachIntentPick(null);
      setQuickDetail("");
      setQuickTitle("");
      setSocialPlatformDraft("");
      setPickDateYmd(formatYmdLocal(new Date()));
      appHaptics.notificationAsync(NotificationFeedbackType.Success).catch(
        () => {},
      );
      return;
    }

    if (quickType === "place") {
      const nid = quickFlowNodeIdRef.current;
      if (!nid) {
        setQuickType(null);
        setCoachIntentPick(null);
        setPlaceDraftLat(null);
        setPlaceDraftLng(null);
        return;
      }
      if (placeDraftLat == null || placeDraftLng == null) {
        return;
      }
      const la = placeDraftLat;
      const lo = placeDraftLng;
      const cap = quickTitle.trim();
      const listTitle =
        cap || `Pin ${la.toFixed(3)}, ${lo.toFixed(3)}`;
      setBoardsByDate((b) =>
        mapNodeInAnySubById(b, selectedDate, nid, (n) => {
          const next: QuickNode = {
            ...n,
            iconType: "place" as const,
            mapLat: la,
            mapLng: lo,
            caption: cap || undefined,
          };
          delete next.pickedDate;
          delete next.timeOfDay;
          delete next.timeFlexBand;
          delete next.stepNumber;
          delete next.stepColorCode;
          delete next.hairPhase;
          delete next.durationMinutes;
          if (coachIntentPick) next.coachIntent = coachIntentPick;
          else delete next.coachIntent;
          return next;
        }),
      );
      const editing = quickFormIsEditRef.current;
      if (editing) {
        const ex = entries.find(
          (e) =>
            e.boardNodeId === nid &&
            e.date === selectedDate &&
            e.kind === "place",
        );
        if (ex) {
          setEntries((prev) =>
            prev.map((e) =>
              e.id === ex.id
                ? { ...e, title: listTitle, detail: undefined }
                : e,
            ),
          );
        } else {
          setEntries((prev) => [
            {
              id: `${Date.now()}-${Math.round(Math.random() * 9999)}`,
              kind: "place",
              title: listTitle,
              date: selectedDate,
              createdAt: new Date().toISOString(),
              boardNodeId: nid,
            },
            ...prev,
          ]);
        }
      } else {
        setEntries((prev) => [
          {
            id: `${Date.now()}-${Math.round(Math.random() * 9999)}`,
            kind: "place",
            title: listTitle,
            date: selectedDate,
            createdAt: new Date().toISOString(),
            boardNodeId: nid,
          },
          ...prev,
        ]);
      }
      quickFlowNodeIdRef.current = null;
      quickFormIsEditRef.current = false;
      setQuickFormIsEdit(false);
      setQuickType(null);
      setCoachIntentPick(null);
      setQuickDetail("");
      setQuickTitle("");
      setPlaceDraftLat(null);
      setPlaceDraftLng(null);
      appHaptics.notificationAsync(NotificationFeedbackType.Success).catch(
        () => {},
      );
      return;
    }

    const nid = quickFlowNodeIdRef.current;
    const editing = quickFormIsEditRef.current;
    const entryTitle = defaultEntryTitle(quickType, quickTitle);
    /** One field per bubble — extra context = link another bubble (task, meal, …). */
    const entryDetail = undefined;
    if (nid && editing) {
      const listSnap = flattenDaySubBoardsToNodes(
        getDayBoardsOrDefault(boardsByDate, selectedDate),
      );
      const nodeSnap = listSnap.find((n) => n.id === nid);
      let ex = entries.find(
        (e) =>
          e.boardNodeId === nid &&
          e.date === selectedDate &&
          e.kind === quickType,
      );
      if (!ex) {
        ex = entries.find(
          (e) =>
            !e.boardNodeId &&
            e.date === selectedDate &&
            e.kind === quickType &&
            (nodeSnap?.caption?.trim()
              ? e.title.trim() === nodeSnap.caption.trim()
              : e.title.trim() ===
                defaultEntryTitle(quickType, "").trim()),
        );
      }
      if (ex) {
        setEntries((prev) =>
          prev.map((e) =>
            e.id === ex.id
              ? {
                  ...e,
                  title: entryTitle,
                  detail: entryDetail,
                  boardNodeId: nid,
                }
              : e,
          ),
        );
      } else {
        setEntries((prev) =>
          withUpsertedDayBoardTiedEntry(prev, {
            id: `${Date.now()}-${Math.round(Math.random() * 9999)}`,
            kind: quickType,
            title: entryTitle,
            detail: entryDetail,
            date: selectedDate,
            createdAt: new Date().toISOString(),
            boardNodeId: nid,
          }),
        );
      }
    } else {
      const next: QuickEntry = {
        id: `${Date.now()}-${Math.round(Math.random() * 9999)}`,
        kind: quickType,
        title: entryTitle,
        detail: entryDetail,
        date: selectedDate,
        createdAt: new Date().toISOString(),
        ...(nid ? { boardNodeId: nid } : {}),
      };
      setEntries((prev) => withUpsertedDayBoardTiedEntry(prev, next));
    }
    if (nid) {
      const cap = quickTitle.trim();
      const dmRaw = durationDraft.trim();
      const dmN = dmRaw ? parseInt(dmRaw, 10) : NaN;
      const dmOk =
        Number.isFinite(dmN) && dmN > 0 && dmN <= 24 * 60 ? dmN : undefined;
      setBoardsByDate((b) =>
        mapNodeInAnySubById(b, selectedDate, nid, (n) => {
          const next: QuickNode = { ...n, caption: cap || undefined };
          if (quickType === "social" && socialPlatformDraft.trim()) {
            next.socialPlatform = socialPlatformDraft.trim();
          }
          if (quickType === "resource") {
            delete next.coachIntent;
          } else if (coachIntentPick != null) {
            next.coachIntent = coachIntentPick;
          } else {
            delete next.coachIntent;
          }
          if (quickType === "transit" || quickType === "errand") {
            if (dmOk != null) next.durationMinutes = dmOk;
            else delete next.durationMinutes;
          }
          return next;
        }),
      );
    }
    quickFlowNodeIdRef.current = null;
    quickFormIsEditRef.current = false;
    setQuickFormIsEdit(false);
    setQuickType(null);
    setActiveNodeId(null);
    setQuickTitle("");
    setSocialPlatformDraft("");
    setCoachIntentPick(null);
    setQuickDetail("");
    setEventTime("12:00");
    setDurationDraft("");
    appHaptics.notificationAsync(NotificationFeedbackType.Success).catch(
      () => {},
    );
  };

  const openType = useCallback(
    (
      type: QuickType,
      pref?: {
        stepNumber?: number;
        stepColorCode?: string;
        timeOfDay?: string;
        timeFlexBand?: TimeFlexBand;
        /** Prefill title / med name on bubble (one field per node type) */
        caption?: string;
        pickedDate?: string;
        mapLat?: number;
        mapLng?: number;
        hairPhase?: HairPhase;
        hrtMedKind?: HrtMedKind;
        socialPlatform?: string;
      },
      /** When set, this is the board node id (avoids stale `activeNodeId` on same-tap edit) */
      flowNodeId?: string | null,
    ) => {
      const list = flattenDaySubBoardsToNodes(
        getDayBoardsOrDefault(boardsByDate, selectedDate),
      );
      const resolvedId =
        flowNodeId === undefined || flowNodeId === null
          ? activeNodeId
          : flowNodeId;
      if (resolvedId) quickFlowNodeIdRef.current = resolvedId;
      const touched = resolvedId
        ? list.find((n) => n.id === resolvedId)
        : undefined;
      const isEditSession = Boolean(
        touched?.iconType && touched.iconType === type,
      );
      quickFormIsEditRef.current = isEditSession;
      setQuickFormIsEdit(isEditSession);

      if (type === "step") {
        setCoachIntentPick(null);
        setDurationDraft("");
        setStepNodeNumber(
          pref?.stepNumber != null
            ? Math.min(STEP_NUM_MAX, Math.max(STEP_NUM_MIN, pref.stepNumber))
            : 1,
        );
        setStepColorCode(pref?.stepColorCode ?? STEP_COLOR_PALETTE[0].code);
        setQuickDetail("");
        setStepFormSession((s) => s + 1);
        setActiveNodeId(null);
        setTimeout(() => setQuickType("step"), 0);
        appHaptics.selectionAsync().catch(() => {});
        return;
      }
      if (type === "time") {
        const clockPref = pref?.timeOfDay ?? touched?.timeOfDay;
        const flexPref = pref?.timeFlexBand ?? touched?.timeFlexBand;
        setCoachIntentPick(touched?.coachIntent ?? null);
        setDurationDraft(
          touched?.durationMinutes != null &&
            Number.isFinite(touched.durationMinutes)
            ? String(Math.round(touched.durationMinutes))
            : "",
        );
        if (flexPref && !clockPref?.trim()) {
          setTimeAnchorMode("flex");
          setTimeFlexPick(flexPref);
          setEventTime("12:00");
        } else {
          setTimeAnchorMode("exact");
          setTimeFlexPick(null);
          setEventTime(clockPref?.trim() ? formatTimeInput(clockPref) : "12:00");
        }
        setQuickDetail("");
        setActiveNodeId(null);
        setTimeout(() => setQuickType("time"), 0);
        appHaptics.selectionAsync().catch(() => {});
        return;
      }
      if (type === "hair") {
        const phasePref =
          pref?.hairPhase ?? touched?.hairPhase ?? ("slot" as HairPhase);
        setHairPhaseDraft(phasePref);
        setCoachIntentPick(touched?.coachIntent ?? null);
        setDurationDraft("");
        setQuickTitle("");
        setTimeAnchorMode("exact");
        setTimeFlexPick(null);
        setEventTime("12:00");
        setQuickDetail("");
        setActiveNodeId(null);
        setTimeout(() => setQuickType("hair"), 0);
        appHaptics.selectionAsync().catch(() => {});
        return;
      }
      if (type === "pickDate") {
        setDurationDraft("");
        const rawYmd =
          pref?.pickedDate?.trim() ??
          touched?.pickedDate?.trim() ??
          selectedDate;
        setPickDateYmd(
          /^\d{4}-\d{2}-\d{2}$/.test(rawYmd)
            ? rawYmd
            : formatYmdLocal(new Date()),
        );
        setQuickTitle("");
        setQuickDetail("");
        setCoachIntentPick(touched?.coachIntent ?? null);
        setActiveNodeId(null);
        setTimeout(() => setQuickType("pickDate"), 0);
        appHaptics.selectionAsync().catch(() => {});
        return;
      }
      if (type === "med") {
        setCoachIntentPick(null);
        setDurationDraft("");
        setQuickTitle(pref?.caption?.trim() ?? "");
        setQuickDetail("");
        setMedSheetHrtKind(pref?.hrtMedKind ?? touched?.hrtMedKind);
      } else if (type === "resource") {
        setCoachIntentPick(null);
        setDurationDraft("");
        setQuickTitle(pref?.caption?.trim() ?? "");
        setQuickDetail("");
      } else if (type === "place") {
        const la = pref?.mapLat ?? touched?.mapLat;
        const lo = pref?.mapLng ?? touched?.mapLng;
        setPlaceDraftLat(
          typeof la === "number" && Number.isFinite(la) ? la : null,
        );
        setPlaceDraftLng(
          typeof lo === "number" && Number.isFinite(lo) ? lo : null,
        );
        setQuickTitle("");
        setQuickDetail("");
        setDurationDraft("");
        setCoachIntentPick(touched?.coachIntent ?? null);
      } else if (type === "social") {
        const plat = pref?.socialPlatform ?? touched?.socialPlatform ?? "";
        setSocialPlatformDraft(plat);
        setCoachIntentPick(touched?.coachIntent ?? null);
        setDurationDraft("");
        setQuickTitle(
          pref?.caption?.trim() ??
            touched?.caption?.trim() ??
            socialPlatformLabel(plat),
        );
        setQuickDetail("");
      } else {
        setQuickTitle(pref?.caption?.trim() ?? "");
        setQuickDetail("");
        setCoachIntentPick(touched?.coachIntent ?? null);
        if (type === "transit" || type === "errand") {
          setDurationDraft(
            touched?.durationMinutes != null &&
              Number.isFinite(touched.durationMinutes)
              ? String(Math.round(touched.durationMinutes))
              : "",
          );
        } else {
          setDurationDraft("");
        }
      }
      if (resolvedId) {
        setBoardsByDate((b) =>
          mapNodeInAnySubById(b, selectedDate, resolvedId, (n) => {
            const next: QuickNode = { ...n, iconType: type };
            if (n.iconType && n.iconType !== type) {
              delete next.boardTodayChecked;
            }
            /** `hair` opens via an early return — any other type clears hair fields. */
            delete next.hairPhase;
            if (type === "social") {
              if (pref?.socialPlatform != null && pref.socialPlatform !== "") {
                next.socialPlatform = pref.socialPlatform;
              }
            } else {
              delete next.socialPlatform;
            }
            if (type !== "dysphoria") {
              delete next.dysphoriaRating;
            }
            if (type !== "emoji") {
              delete next.nodeEmoji;
            }
            if (type !== "transit" && type !== "errand") {
              delete next.durationMinutes;
            }
            return next;
          }),
        );
      }
      if (type === "dysphoria") {
        if (resolvedId) {
          setDysphoriaSession({
            nodeId: resolvedId,
            initialRating: touched?.dysphoriaRating,
          });
        }
        setActiveNodeId(null);
        appHaptics.selectionAsync().catch(() => {});
        return;
      }
      setActiveNodeId(null);
      setTimeout(() => setQuickType(type), 0);
      appHaptics.selectionAsync().catch(() => {});
    },
    [activeNodeId, selectedDate, boardsByDate],
  );

  const handleNodeLongPress = useCallback(
    (id: string) => {
      const node = dayNodes.find((n) => n.id === id);
      if (node?.iconType === "resource") {
        openType("resource", { caption: node.caption }, id);
        return;
      }
      if (node?.iconType === "place") {
        openType(
          "place",
          {
            caption: node.caption,
            mapLat: node.mapLat,
            mapLng: node.mapLng,
          },
          id,
        );
        return;
      }
    },
    [dayNodes, openType],
  );

  const handleNodeTap = useCallback(
    (id: string) => {
      if (clusterDeleteArmed) {
        removeLinkedClusterById(id);
        setClusterDeleteArmed(false);
        return;
      }
      const node = dayNodes.find((n) => n.id === id);
      if (!node) return;
      if (node.iconType) {
        if (node.iconType === "resource") {
          const cap = node.caption?.trim();
          if (cap && looksLikeHttpUrl(cap)) {
            Linking.openURL(normalizeUrlForOpen(cap)).catch(() => {});
            return;
          }
          setActiveNodeId(id);
          openType("resource", { caption: node.caption }, id);
          return;
        }
        if (node.iconType === "place") {
          if (node.mapLat != null && node.mapLng != null) {
            Linking.openURL(mapsUrlForLatLng(node.mapLat, node.mapLng)).catch(
              () => {},
            );
            return;
          }
          setActiveNodeId(id);
          openType(
            "place",
            {
              caption: node.caption,
              mapLat: node.mapLat,
              mapLng: node.mapLng,
            },
            id,
          );
          return;
        }
        if (node.iconType === "dysphoria") {
          setDysphoriaSession({
            nodeId: id,
            initialRating: node.dysphoriaRating,
          });
          return;
        }
        if (node.iconType === "emoji") {
          setEmojiPickNodeId(id);
          return;
        }
        setActiveNodeId(id);
        if (node.iconType === "hair") {
          openType("hair", { hairPhase: node.hairPhase }, id);
          return;
        }
        if (node.iconType === "pickDate") {
          openType(
            "pickDate",
            { pickedDate: node.pickedDate, caption: node.caption },
            id,
          );
          return;
        }
        if (node.iconType === "social") {
          openType(
            "social",
            {
              caption: node.caption,
              socialPlatform: node.socialPlatform,
            },
            id,
          );
          return;
        }
        if (node.iconType === "step") {
          openType(
            "step",
            {
              stepNumber: node.stepNumber,
              stepColorCode: node.stepColorCode,
            },
            id,
          );
        } else if (node.iconType === "time") {
          openType(
            "time",
            {
              timeOfDay: node.timeOfDay,
              timeFlexBand: node.timeFlexBand,
            },
            id,
          );
        } else if (node.iconType === "med") {
          openType("med", { caption: node.caption, hrtMedKind: node.hrtMedKind }, id);
        } else {
          openType(node.iconType, { caption: node.caption }, id);
        }
        return;
      }
      setActiveNodeId(id);
    },
    [clusterDeleteArmed, dayNodes, openType, removeLinkedClusterById],
  );

  return (
    <LiquidScreenBackground>
      <TabSceneSlide>
      <View style={styles.root}>
        <View
          pointerEvents={boardBootstrapPending ? "none" : "auto"}
          accessibilityElementsHidden={boardBootstrapPending}
          style={boardBootstrapPending ? styles.planChromeLoading : undefined}
        >
          <BoardPlannerHeader
            paddingTop={insets.top + palette.layout.tabScreenPadTopExtra}
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            activityByDate={activityByDate}
            reduceMotion={preferences.reduceMotion === true}
          />
          {token && cloudBoardSync.status === "error" && cloudBoardSync.message ? (
            <View
              style={[
                styles.syncBanner,
                {
                  marginHorizontal: palette.layout.tabScreenPadH,
                  backgroundColor: withAlpha(palette.semantic.destructive, 0.16),
                  borderColor: palette.outline.soft,
                },
              ]}
            >
              <Text
                style={[styles.syncBannerText, { color: palette.ink }]}
                numberOfLines={3}
              >
                {cloudBoardSync.message}
              </Text>
              <Pressable
                onPress={() => persistBoardSnapshot()}
                accessibilityRole="button"
                accessibilityLabel="Retry saving plan to the cloud"
                style={styles.syncBannerRetry}
              >
                <Text style={{ color: palette.accent.teal, fontWeight: "800" }}>
                  Retry
                </Text>
              </Pressable>
            </View>
          ) : null}
        </View>

        <View
          style={[
            styles.canvasWrap,
            { marginHorizontal: palette.layout.tabScreenPadH },
          ]}
        >
          <BoardToolDock
            style={styles.boardToolDock}
            disabled={boardBootstrapPending}
            selectedDate={selectedDate}
            todayYmd={todayYmd}
            onPrevDay={onBoardPrevDay}
            onNextDay={onBoardNextDay}
            onGoToday={onBoardGoToday}
            onNodeAiAction={onNodeAiAction}
            clusterDeleteArmed={clusterDeleteArmed}
            onToggleClusterDelete={onToggleClusterDelete}
            onQuickAddNode={() => {
              spawnNodeAt();
              appHaptics
                .notificationAsync(NotificationFeedbackType.Success)
                .catch(() => {});
            }}
          />
          <LiquidGlassShell
            borderRadius={palette.radius.glassLg}
            fill
            blur={Platform.OS !== "web"}
            liquidHighlight
            ambientFloor
            intensity={isDark ? 48 : 58}
            tintOpacity={0.22}
            sheenHeight={14}
            sheenOpacity={0.34}
            sheenVariant="diffuse"
            rim="airy"
            style={[styles.canvasGlass, palette.shadowGlassAmbient]}
          >
            <View
              style={styles.boardStage}
              onLayout={(e) => {
                const { width: w, height: h } = e.nativeEvent.layout;
                setBoardSize({ w, h });
              }}
            >
          <View
            style={[
              styles.boardStageContent,
              { opacity: boardBootstrapPending ? 0 : 1 },
            ]}
            pointerEvents={boardBootstrapPending ? "none" : "auto"}
          >
          {subBoardPageCount >= 1 && (
            <View
              style={[
                styles.subBoardSegWrap,
                { bottom: trashDockBottom + 10, right: 8 },
              ]}
              pointerEvents="box-none"
            >
              <View style={styles.subBoardSegRim} collapsable={false}>
                <View
                  style={styles.subBoardSegRow}
                  accessibilityRole="tablist"
                  accessibilityLabel="Day boards"
                >
                  {Array.from({ length: subBoardPageCount }).map((_, i) => {
                    const active = i === activeSubBoard;
                    const isAddPage =
                      i === dayBoardsForSelected.length &&
                      dayBoardsForSelected.length < MAX_PLAN_SUB_BOARDS;
                    return (
                      <Fragment key={i}>
                        {i > 0 ? (
                          <View
                            style={styles.subBoardSegSep}
                            pointerEvents="none"
                          />
                        ) : null}
                        <Pressable
                          onPress={() => goToSubBoard(i)}
                          style={({ pressed }) => [
                            styles.subBoardSegCell,
                            active && styles.subBoardSegCellActive,
                            pressed && styles.subBoardSegCellPressed,
                          ]}
                          accessibilityRole="tab"
                          accessibilityState={{ selected: active }}
                          accessibilityLabel={
                            isAddPage
                              ? "Open the next day board to add a page"
                              : `Board ${i + 1} of ${MAX_PLAN_SUB_BOARDS} for this day`
                          }
                        >
                          <Text
                            style={[
                              styles.subBoardSegNum,
                              active
                                ? styles.subBoardSegNumOn
                                : styles.subBoardSegNumOff,
                            ]}
                          >
                            {i + 1}
                          </Text>
                        </Pressable>
                      </Fragment>
                    );
                  })}
                </View>
              </View>
            </View>
          )}
          <GHScrollView
            ref={subBoardScrollRef}
            horizontal
            pagingEnabled
            removeClippedSubviews
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={onSubBoardMomentumEnd}
            style={[
              styles.subBoardScroll,
              {
                width: boardSize.w,
                height: Math.max(1, boardSize.h),
              },
            ]}
            contentContainerStyle={{
              width: subBoardPageCount * boardSize.w,
              flexGrow: 0,
            }}
            bounces={subBoardPageCount > 1}
            overScrollMode={subBoardPageCount > 1 ? "auto" : "never"}
            scrollEnabled={
              subBoardPageCount > 1 &&
              draggingNodeId == null &&
              !subBoardPointerLock
            }
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
          >
            {Array.from({ length: subBoardPageCount }).map((_, i) => {
              const v = perSubPlanVisuals[i] ?? {
                boardEdgeGroups: [] as { d: string; core: string; glow: string }[],
                linkBorderByNodeId: {} as Record<string, string>,
              };
              const pageNodes = sanitizeNodes(dayBoardsForSelected[i] ?? []);
              const isActive = i === activeSubBoard;
              return (
                <View
                  key={i}
                  style={{
                    width: boardSize.w,
                    height: boardSize.h,
                    position: "relative",
                  }}
                >
                  <Pressable
                    style={[StyleSheet.absoluteFillObject, styles.boardDoubleTapLayer]}
                    onPress={(e) => {
                      if (!isActive) {
                        return;
                      }
                      const { locationX, locationY } = e.nativeEvent;
                      onBoardDoubleTapPress(locationX, locationY);
                    }}
                    accessibilityLabel="Board"
                    accessibilityHint="Double tap on an empty area to place a new bubble. Swipe horizontally for another board (up to three per day)."
                    accessibilityRole="button"
                  />
                  <BoardEdgeSvg
                    width={boardSize.w}
                    height={boardSize.h}
                    groups={v.boardEdgeGroups}
                    isDragging={isActive && draggingNodeId !== null}
                    emphasize={
                      (activeNodeId != null && quickType == null) ||
                      clusterDeleteArmed
                    }
                    reduceMotion={preferences.reduceMotion === true}
                  />
                  {pageNodes.map((node) => (
                    <BoardNode
                      key={node.id}
                      node={node}
                      linkBorderColor={v.linkBorderByNodeId[node.id]}
                      maxX={maxNodeX}
                      maxY={maxNodeY}
                      dragging={isActive && draggingNodeId === node.id}
                      reduceMotion={preferences.reduceMotion === true}
                      chromeLite={boardChromeLite}
                      isDark={isDark}
                      focused={isActive && activeNodeId === node.id && quickType == null}
                      onDragMove={isActive ? onDragMove : undefined}
                      onNodePointerLockChange={
                        isActive ? onSubBoardPointerLock : undefined
                      }
                      onDragActiveChange={isActive ? onDragActiveChange : undefined}
                      onMoveEnd={isActive ? onMoveEnd : () => {}}
                      onTap={isActive ? handleNodeTap : () => {}}
                      onLongPress={isActive ? handleNodeLongPress : undefined}
                    />
                  ))}
                </View>
              );
            })}
          </GHScrollView>
          {trashFlight ? (
            <TrashNodeExit
              key={trashFlight.key}
              node={trashFlight.node}
              startX={trashFlight.x}
              startY={trashFlight.y}
              trashCx={boardSize.w / 2}
              trashCy={boardSize.h - trashDockBottom - TRASH_DOCK_H / 2}
              linkBorderColor={trashFlight.linkBorder}
              reduceMotion={preferences.reduceMotion === true}
              onComplete={clearTrashFlight}
            />
          ) : null}

          <Animated.View
            pointerEvents={draggingNodeId != null ? "auto" : "none"}
            style={[
              styles.trashDock,
              { bottom: trashDockBottom },
              trashDockAnimStyle,
            ]}
          >
            <TrashDock
              dragging={draggingNodeId != null}
              trashHot={trashHot}
              reduceMotion={preferences.reduceMotion === true}
            />
          </Animated.View>
          <BoardMicroOnboarding
            eligible={
              !boardBootstrapPending &&
              selectedDate === todayYmd &&
              dayNodes.length === 0
            }
            userId={user?.id ?? null}
            reduceMotion={preferences.reduceMotion === true}
          />
          </View>
          {boardBootstrapPending ? (
            <View
              style={[
                StyleSheet.absoluteFillObject,
                styles.boardLoadingOverlay,
                {
                  backgroundColor: isDark
                    ? "rgba(12, 12, 18, 0.55)"
                    : "rgba(255, 255, 255, 0.78)",
                },
              ]}
              pointerEvents="auto"
              accessibilityLabel="Loading board"
              accessibilityLiveRegion="polite"
            >
              <ActivityIndicator
                size="large"
                color={palette.accent.pinkDark}
              />
              <Text
                style={[styles.boardLoadingLabel, { color: palette.inkMuted }]}
              >
                Loading board…
              </Text>
            </View>
          ) : null}
            </View>
          </LiquidGlassShell>
        </View>

        <Modal
          transparent
          visible={activeNodeId != null && quickType == null}
          animationType="fade"
        >
          <View style={styles.backdrop}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => {
                setActiveNodeId(null);
                setClusterDeleteArmed(false);
              }}
              accessibilityLabel="Dismiss"
              accessibilityRole="button"
            />
            <View style={styles.modalContentLayer} pointerEvents="box-none">
              <View style={styles.sheet}>
                {/*
                  Avoid nesting a vertical ScrollView here: the picker has its own
                  vertical list — an outer scroll steals gestures and breaks “pull up”.
                */}
                <View style={styles.typePickerBody}>
                <View style={styles.pickerTopRow}>
                  <Pressable
                    onPress={() => {
                      setActiveNodeId(null);
                      setClusterDeleteArmed(false);
                    }}
                    style={({ pressed }) => [
                      styles.pickerCloseHit,
                      { opacity: pressed ? 0.72 : 1 },
                    ]}
                    hitSlop={12}
                    accessibilityLabel="Close without saving"
                    accessibilityRole="button"
                  >
                    <MaterialIcons name="close" size={24} color={palette.inkMuted} />
                  </Pressable>
                </View>
                <BoardBubbleTypePicker
                  sessionKey={activeNodeId ?? ""}
                  onSelectType={(t, meta) => {
                    if (t === "hair" && meta?.hairPhase != null) {
                      openType("hair", { hairPhase: meta.hairPhase });
                      return;
                    }
                    if (t === "dysphoria" && activeNodeId) {
                      const nid = activeNodeId;
                      const list = flattenDaySubBoardsToNodes(
                        getDayBoardsOrDefault(boardsByDate, selectedDate),
                      );
                      const before = list.find((n) => n.id === nid);
                      const keepRating = before?.iconType === "dysphoria"
                        ? before.dysphoriaRating
                        : undefined;
                      setBoardsByDate((b) =>
                        mapNodeInAnySubById(b, selectedDate, nid, (n) => {
                          if (n.iconType === "dysphoria") {
                            return { ...n, iconType: "dysphoria" as const };
                          }
                          return {
                            ...n,
                            iconType: "dysphoria" as const,
                            nodeEmoji: undefined,
                            dysphoriaRating: undefined,
                          };
                        }),
                      );
                      setActiveNodeId(null);
                      setClusterDeleteArmed(false);
                      setDysphoriaSession({
                        nodeId: nid,
                        initialRating: keepRating,
                      });
                      return;
                    }
                    if (t === "emoji" && activeNodeId) {
                      const nid = activeNodeId;
                      setBoardsByDate((b) =>
                        mapNodeInAnySubById(b, selectedDate, nid, (n) => {
                          if (n.iconType === "emoji") {
                            return { ...n, iconType: "emoji" as const };
                          }
                          return {
                            ...n,
                            iconType: "emoji" as const,
                            dysphoriaRating: undefined,
                            nodeEmoji: undefined,
                          };
                        }),
                      );
                      setActiveNodeId(null);
                      setClusterDeleteArmed(false);
                      setEmojiPickNodeId(nid);
                      return;
                    }
                    if (
                      t === "social" &&
                      meta?.socialPlatform &&
                      activeNodeId
                    ) {
                      const nid = activeNodeId;
                      const plat = meta.socialPlatform;
                      const label = socialPlatformLabel(plat);
                      setBoardsByDate((b) =>
                        mapNodeInAnySubById(b, selectedDate, nid, (n) => ({
                          ...n,
                          iconType: "social" as const,
                          socialPlatform: plat,
                          caption: label,
                        })),
                      );
                      setEntries((prev) =>
                        withUpsertedDayBoardTiedEntry(prev, {
                          id: `${Date.now()}-${Math.round(Math.random() * 9999)}`,
                          kind: "social" as const,
                          title: label,
                          date: selectedDate,
                          createdAt: new Date().toISOString(),
                          boardNodeId: nid,
                        }),
                      );
                      setActiveNodeId(null);
                      setClusterDeleteArmed(false);
                      return;
                    }
                    openType(t);
                  }}
                />
                </View>
              {activeNode?.iconType ? (
                <>
                  <View style={styles.quickScheduleRow}>
                    <AppButton
                      title="Duplicate tomorrow"
                      variant="secondary"
                      onPress={duplicateActiveToTomorrow}
                      style={styles.quickScheduleBtn}
                    />
                    <AppButton
                      title="Line up with last"
                      variant="ghost"
                      onPress={alignActiveWithLastPeer}
                      style={styles.quickScheduleBtn}
                    />
                  </View>
                  <Pressable
                    style={styles.removeNodeBtn}
                    onPress={() => {
                      if (!activeNodeId) return;
                      removeSingleNodeById(activeNodeId);
                    }}
                  >
                    <MaterialIcons
                      name="delete-outline"
                      size={18}
                      color={palette.semantic.destructive}
                    />
                    <Text style={styles.removeNodeTxt}>Remove from this day</Text>
                  </Pressable>
                </>
              ) : null}
              </View>
            </View>
          </View>
        </Modal>

        <Modal transparent visible={quickType != null} animationType="fade">
          <View style={styles.backdrop}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => {
                quickFlowNodeIdRef.current = null;
                quickFormIsEditRef.current = false;
                setQuickFormIsEdit(false);
                setCoachIntentPick(null);
                setTimeAnchorMode("exact");
                setTimeFlexPick(null);
                setPlaceDraftLat(null);
                setPlaceDraftLng(null);
                setPickDateYmd(formatYmdLocal(new Date()));
                setHairPhaseDraft("slot");
                setMedSheetHrtKind(undefined);
                setSocialPlatformDraft("");
                setQuickType(null);
              }}
              accessibilityLabel="Dismiss"
              accessibilityRole="button"
            />
            <View style={styles.modalContentLayer} pointerEvents="box-none">
              <View
                style={[
                  styles.sheet,
                  quickType === "med" && styles.sheetMedPicker,
                ]}
              >
              {quickType !== "med" ? (
                <Text style={styles.title}>
                  {quickFormIsEdit ? "Edit" : "New"}{" "}
                  {quickType ? QUICK_TYPE_LABELS[quickType] : "item"}
                </Text>
              ) : null}
              {quickType === "social" && socialPlatformDraft ? (
                <Text style={[styles.sheetHint, { marginBottom: 6 }]}>
                  {socialPlatformLabel(socialPlatformDraft)}
                </Text>
              ) : null}
              {quickType === "step" ? (
                <>
                  <View style={styles.stepPickerRow}>
                    <View style={styles.stepNumCol}>
                      <Text style={styles.stepColLabel}>Number</Text>
                      <StepNumberPicker
                        key={`sn-${stepFormSession}`}
                        value={stepNodeNumber}
                        onChange={setStepNodeNumber}
                      />
                    </View>
                    <View style={styles.stepColorCol}>
                      <Text style={[styles.stepColLabel, styles.stepColorLabel]}>
                        Color
                      </Text>
                      <StepColorCodePicker
                        key={`sc-${stepFormSession}`}
                        value={stepColorCode}
                        onChange={setStepColorCode}
                      />
                    </View>
                  </View>
                </>
              ) : null}
              {quickType === "med" ? (
                <BoardMedicationPicker
                  key={medPickerKey}
                  initialName={quickTitle}
                  initialDosage={quickDetail}
                  initialHrtMedKind={medSheetHrtKind}
                  onConfirm={confirmMedFromBoard}
                  onCancel={() => {
                    quickFlowNodeIdRef.current = null;
                    quickFormIsEditRef.current = false;
                    setQuickFormIsEdit(false);
                    setCoachIntentPick(null);
                    setMedSheetHrtKind(undefined);
                    setQuickType(null);
                  }}
                />
              ) : null}
              {quickType === "resource" ? (
                <>
                  <TextInput
                    value={quickTitle}
                    onChangeText={setQuickTitle}
                    placeholder={titlePlaceholder("resource")}
                    placeholderTextColor={palette.inkFaint}
                    style={styles.input}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="url"
                  />
                  <Text style={styles.sheetHint}>
                    Tap the bubble to open in the browser. Long-press the bubble to
                    edit the link.
                  </Text>
                </>
              ) : null}
              {quickType === "pickDate" ? (
                <View>
                  <BoardDatePicker
                    valueYmd={pickDateYmd}
                    onChangeYmd={setPickDateYmd}
                  />
                  <Text style={[styles.coachIntentLabel, { color: palette.inkMuted }]}>
                    Coach tag
                  </Text>
                  <View style={styles.coachChipRow}>
                    {COACH_INTENT_CHIPS.map((c) => {
                      const on = coachIntentPick === c.id;
                      return (
                        <Pressable
                          key={c.id}
                          onPress={() =>
                            setCoachIntentPick((cur) =>
                              cur === c.id ? null : c.id,
                            )
                          }
                          style={({ pressed }) => [
                            styles.coachChip,
                            {
                              borderColor: palette.outline.soft,
                              backgroundColor: on
                                ? palette.surface.pink
                                : palette.surface.cream,
                              opacity: pressed ? 0.88 : 1,
                            },
                          ]}
                        >
                          <Text
                            style={[styles.coachChipTxt, { color: palette.ink }]}
                          >
                            {c.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ) : null}
              {quickType === "place" ? (
                <View>
                  <BoardMapPicker
                    latitude={placeDraftLat}
                    longitude={placeDraftLng}
                    onChange={(la, lo) => {
                      setPlaceDraftLat(la);
                      setPlaceDraftLng(lo);
                    }}
                  />
                  <Text style={[styles.coachIntentLabel, { color: palette.inkMuted }]}>
                    Coach tag
                  </Text>
                  <View style={styles.coachChipRow}>
                    {COACH_INTENT_CHIPS.map((c) => {
                      const on = coachIntentPick === c.id;
                      return (
                        <Pressable
                          key={c.id}
                          onPress={() =>
                            setCoachIntentPick((cur) =>
                              cur === c.id ? null : c.id,
                            )
                          }
                          style={({ pressed }) => [
                            styles.coachChip,
                            {
                              borderColor: palette.outline.soft,
                              backgroundColor: on
                                ? palette.surface.pink
                                : palette.surface.cream,
                              opacity: pressed ? 0.88 : 1,
                            },
                          ]}
                        >
                          <Text
                            style={[styles.coachChipTxt, { color: palette.ink }]}
                          >
                            {c.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <Text style={styles.sheetHint}>
                    Long-press the bubble to adjust the pin. Map tiles on Android need a
                    Google Maps API key in app config.
                  </Text>
                </View>
              ) : null}
              {quickType &&
              quickType !== "step" &&
              quickType !== "time" &&
              quickType !== "med" &&
              quickType !== "resource" &&
              quickType !== "pickDate" &&
              quickType !== "place" &&
              quickType !== "hair" ? (
                <>
                  {quickType === "meal" ||
                  quickType === "hydration" ||
                  quickType === "break" ? (
                    <View style={styles.nodeReadyBlock}>
                      <Text
                        style={[
                          styles.nodeReadyRowLabel,
                          { color: palette.inkMuted },
                        ]}
                      >
                        {quickType === "meal"
                          ? "Meal · nutrition"
                          : quickType === "hydration"
                            ? "Hydration"
                            : "Rest · breaks"}
                      </Text>
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.nodeReadyChipsContent}
                        keyboardShouldPersistTaps="handled"
                      >
                        {(quickType === "meal"
                          ? READY_MEALS
                          : quickType === "hydration"
                            ? READY_HYDRATION
                            : READY_BREAKS
                        ).map((m) => (
                          <Pressable
                            key={m.id}
                            onPress={() => {
                              if (Platform.OS !== "web") {
                                appHaptics.selectionAsync().catch(() => {});
                              }
                              setQuickTitle(m.caption);
                            }}
                            style={({ pressed }) => [
                              styles.nodeReadyChip,
                              {
                                borderColor: palette.outline.soft,
                                backgroundColor: palette.surface.cream,
                                opacity: pressed ? 0.9 : 1,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.nodeReadyChipTxt,
                                { color: palette.ink },
                              ]}
                              numberOfLines={1}
                            >
                              {m.title}
                            </Text>
                          </Pressable>
                        ))}
                      </ScrollView>
                    </View>
                  ) : null}
                  <TextInput
                    value={quickTitle}
                    onChangeText={setQuickTitle}
                    placeholder={titlePlaceholder(quickType)}
                    placeholderTextColor={palette.inkFaint}
                    style={styles.input}
                  />
                  <Text style={[styles.coachIntentLabel, { color: palette.inkMuted }]}>
                    Coach tag
                  </Text>
                  <View style={styles.coachChipRow}>
                    {COACH_INTENT_CHIPS.map((c) => {
                      const on = coachIntentPick === c.id;
                      return (
                        <Pressable
                          key={c.id}
                          onPress={() =>
                            setCoachIntentPick((cur) =>
                              cur === c.id ? null : c.id,
                            )
                          }
                          style={({ pressed }) => [
                            styles.coachChip,
                            {
                              borderColor: palette.outline.soft,
                              backgroundColor: on
                                ? palette.surface.pink
                                : palette.surface.cream,
                              opacity: pressed ? 0.88 : 1,
                            },
                          ]}
                        >
                          <Text
                            style={[styles.coachChipTxt, { color: palette.ink }]}
                          >
                            {c.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  {quickType === "transit" || quickType === "errand" ? (
                    <View style={{ marginTop: 10 }}>
                      <Text
                        style={[
                          styles.coachIntentLabel,
                          { color: palette.inkMuted },
                        ]}
                      >
                        Block (minutes, optional)
                      </Text>
                      <TextInput
                        value={durationDraft}
                        onChangeText={setDurationDraft}
                        placeholder="e.g. 25"
                        keyboardType="number-pad"
                        placeholderTextColor={palette.inkFaint}
                        style={styles.input}
                      />
                    </View>
                  ) : null}
                </>
              ) : null}
              {quickType === "time" ? (
                <View>
                  <Text style={[styles.coachIntentLabel, { color: palette.inkMuted }]}>
                    Anchor on Today
                  </Text>
                  <Text style={[styles.stepColLabel, { marginBottom: 6 }]}>
                    Exact time
                  </Text>
                  <BoardTimePicker
                    value={eventTime}
                    onChange={(v) => {
                      setTimeAnchorMode("exact");
                      setTimeFlexPick(null);
                      setEventTime(v);
                    }}
                  />
                  <Text
                    style={[
                      styles.coachIntentLabel,
                      { color: palette.inkMuted, marginTop: 14 },
                    ]}
                  >
                    Or approximate window
                  </Text>
                  <View style={styles.coachChipRow}>
                    {TIME_FLEX_CHIPS.map((c) => {
                      const on =
                        timeAnchorMode === "flex" && timeFlexPick === c.id;
                      return (
                        <Pressable
                          key={c.id}
                          onPress={() => {
                            setTimeAnchorMode("flex");
                            setTimeFlexPick(c.id);
                          }}
                          style={({ pressed }) => [
                            styles.coachChip,
                            {
                              borderColor: palette.outline.soft,
                              backgroundColor: on
                                ? palette.surface.pink
                                : palette.surface.cream,
                              opacity: pressed ? 0.88 : 1,
                            },
                          ]}
                        >
                          <Text
                            style={[styles.coachChipTxt, { color: palette.ink }]}
                          >
                            {c.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <Text style={[styles.coachIntentLabel, { color: palette.inkMuted }]}>
                    Coach tag
                  </Text>
                  <View style={styles.coachChipRow}>
                    {COACH_INTENT_CHIPS.map((c) => {
                      const on = coachIntentPick === c.id;
                      return (
                        <Pressable
                          key={c.id}
                          onPress={() =>
                            setCoachIntentPick((cur) =>
                              cur === c.id ? null : c.id,
                            )
                          }
                          style={({ pressed }) => [
                            styles.coachChip,
                            {
                              borderColor: palette.outline.soft,
                              backgroundColor: on
                                ? palette.surface.pink
                                : palette.surface.cream,
                              opacity: pressed ? 0.88 : 1,
                            },
                          ]}
                        >
                          <Text
                            style={[styles.coachChipTxt, { color: palette.ink }]}
                          >
                            {c.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <Text
                    style={[
                      styles.coachIntentLabel,
                      { color: palette.inkMuted, marginTop: 12 },
                    ]}
                  >
                    Block (minutes, optional)
                  </Text>
                  <TextInput
                    value={durationDraft}
                    onChangeText={setDurationDraft}
                    placeholder="e.g. 45 for a long block"
                    keyboardType="number-pad"
                    placeholderTextColor={palette.inkFaint}
                    style={styles.input}
                  />
                  <Text style={styles.sheetHint}>
                    Use a Time bubble for the clock; other bubbles stay icon-only on the
                    board.
                  </Text>
                </View>
              ) : null}
              {quickType === "hair" ? (
                <View>
                  <Text style={[styles.coachIntentLabel, { color: palette.inkMuted }]}>
                    Phase
                  </Text>
                  <View style={[styles.coachChipRow, { flexWrap: "wrap" }]}>
                    {HAIR_PHASE_CHIPS.map((c) => {
                      const on = hairPhaseDraft === c.id;
                      return (
                        <Pressable
                          key={c.id}
                          onPress={() => {
                            setHairPhaseDraft(c.id);
                            if (c.id !== "slot") {
                              setTimeAnchorMode("exact");
                              setTimeFlexPick(null);
                            }
                          }}
                          style={({ pressed }) => [
                            styles.coachChip,
                            {
                              borderColor: palette.outline.soft,
                              backgroundColor: on
                                ? palette.surface.pink
                                : palette.surface.cream,
                              opacity: pressed ? 0.88 : 1,
                            },
                          ]}
                        >
                          <Text
                            style={[styles.coachChipTxt, { color: palette.ink }]}
                          >
                            {c.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <Text
                    style={[
                      styles.nodeReadyRowLabel,
                      { color: palette.inkMuted, marginTop: 12, marginBottom: 6 },
                    ]}
                  >
                    Ready rows
                  </Text>
                  <View style={styles.hairReadyRow}>
                    {READY_HAIR.map((h) => (
                      <Pressable
                        key={h.id}
                        onPress={() => {
                          if (Platform.OS !== "web") {
                            appHaptics.selectionAsync().catch(() => {});
                          }
                          applyHairwashPackFromForm(h.id);
                        }}
                        style={({ pressed }) => [
                          styles.hairReadyCard,
                          {
                            borderColor: palette.outline.soft,
                            backgroundColor: isDark
                              ? "rgba(180, 150, 220, 0.1)"
                              : "rgba(245, 240, 255, 0.8)",
                            opacity: pressed ? 0.9 : 1,
                          },
                        ]}
                      >
                        <Text style={[styles.hairReadyCardTitle, { color: palette.ink }]}>
                          {h.title}
                        </Text>
                        <Text
                          style={[
                            styles.hairReadyCardSub,
                            { color: palette.inkMuted },
                          ]}
                          numberOfLines={2}
                        >
                          {h.subtitle}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                  <Text style={[styles.coachIntentLabel, { color: palette.inkMuted }]}>
                    Coach tag
                  </Text>
                  <View style={styles.coachChipRow}>
                    {COACH_INTENT_CHIPS.map((c) => {
                      const on = coachIntentPick === c.id;
                      return (
                        <Pressable
                          key={c.id}
                          onPress={() =>
                            setCoachIntentPick((cur) =>
                              cur === c.id ? null : c.id,
                            )
                          }
                          style={({ pressed }) => [
                            styles.coachChip,
                            {
                              borderColor: palette.outline.soft,
                              backgroundColor: on
                                ? palette.surface.pink
                                : palette.surface.cream,
                              opacity: pressed ? 0.88 : 1,
                            },
                          ]}
                        >
                          <Text
                            style={[styles.coachChipTxt, { color: palette.ink }]}
                          >
                            {c.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <Text style={styles.sheetHint}>
                    {hairPhaseDraft === "slot"
                      ? "Put the clock on a Time bubble; this bubble stays the hair phase only."
                      : "Line phases in order so Today reads one wash strip."}
                  </Text>
                </View>
              ) : null}
              {quickType &&
              quickType !== "time" &&
              quickType !== "med" &&
              quickType !== "step" &&
              quickType !== "resource" &&
              quickType !== "pickDate" &&
              quickType !== "place" &&
              quickType !== "hair" ? (
                <Text style={styles.sheetHint}>
                  One line here; add another bubble if you need more detail.
                </Text>
              ) : null}
              {quickType && quickType !== "med" ? (
                <View style={styles.row}>
                  <AppButton
                    title="Cancel"
                    variant="ghost"
                    onPress={() => {
                      quickFlowNodeIdRef.current = null;
                      quickFormIsEditRef.current = false;
                      setQuickFormIsEdit(false);
                      setCoachIntentPick(null);
                      setTimeAnchorMode("exact");
                      setTimeFlexPick(null);
                      setPlaceDraftLat(null);
                      setPlaceDraftLng(null);
                      setPickDateYmd(formatYmdLocal(new Date()));
                      setHairPhaseDraft("slot");
                      setQuickType(null);
                    }}
                    style={styles.rowBtn}
                  />
                  <AppButton
                    title="Save"
                    onPress={saveItem}
                    style={styles.rowBtn}
                  />
                </View>
              ) : null}
            </View>
          </View>
          </View>
        </Modal>
        <BoardDysphoriaModal
          visible={dysphoriaSession != null}
          initialRating={dysphoriaSession?.initialRating}
          onClose={() => setDysphoriaSession(null)}
          onSave={(rating) => {
            const s = dysphoriaSession;
            if (!s) {
              return;
            }
            const list = flattenDaySubBoardsToNodes(
              getDayBoardsOrDefault(boardsByDate, selectedDate),
            );
            const node = list.find((n) => n.id === s.nodeId);
            const cap = node?.caption?.trim() ?? "";
            setBoardsByDate((b) =>
              mapNodeInAnySubById(b, selectedDate, s.nodeId, (n) => ({
                ...n,
                iconType: "dysphoria" as const,
                dysphoriaRating: rating,
              })),
            );
            setEntries((prev) =>
              withUpsertedDayBoardTiedEntry(prev, {
                id: `${Date.now()}-${Math.round(Math.random() * 9999)}`,
                kind: "dysphoria" as const,
                title: defaultEntryTitle("dysphoria", cap),
                date: selectedDate,
                createdAt: new Date().toISOString(),
                boardNodeId: s.nodeId,
              }),
            );
            setDysphoriaSession(null);
            appHaptics
              .notificationAsync(NotificationFeedbackType.Success)
              .catch(() => {});
          }}
        />
        <BoardEmojiPickerModal
          visible={emojiPickNodeId != null}
          onClose={() => setEmojiPickNodeId(null)}
          onPick={(emoji) => {
            if (!emojiPickNodeId) {
              return;
            }
            const id = emojiPickNodeId;
            setBoardsByDate((b) =>
              mapNodeInAnySubById(b, selectedDate, id, (n) => ({
                ...n,
                iconType: "emoji" as const,
                nodeEmoji: emoji,
              })),
            );
            setEntries((prev) =>
              withUpsertedDayBoardTiedEntry(prev, {
                id: `${Date.now()}-${Math.round(Math.random() * 9999)}`,
                kind: "emoji" as const,
                title: defaultEntryTitle("emoji", emoji),
                date: selectedDate,
                createdAt: new Date().toISOString(),
                boardNodeId: id,
              }),
            );
            setEmojiPickNodeId(null);
            appHaptics
              .notificationAsync(NotificationFeedbackType.Success)
              .catch(() => {});
          }}
        />
      </View>
      </TabSceneSlide>
    </LiquidScreenBackground>
  );
}

function createMainTabStyles(t: AppTheme, isDark: boolean) {
  return StyleSheet.create({
    root: { flex: 1 },
    planChromeLoading: {
      opacity: 0.82,
    },
    syncBanner: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      marginBottom: 6,
      paddingVertical: 9,
      paddingHorizontal: 12,
      borderRadius: 14,
      borderWidth: t.outline.width,
    },
    syncBannerText: {
      flex: 1,
      fontSize: 13,
      fontWeight: "600",
      lineHeight: 18,
    },
    syncBannerRetry: {
      paddingVertical: 6,
      paddingHorizontal: 4,
    },
    head: { paddingHorizontal: 16 },
    topBar: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 4,
    },
    topBarSpacer: { flex: 1 },
    headerBtn: {
      width: 46,
      height: 46,
      borderRadius: 14,
      backgroundColor: t.glass.frostStrong,
      borderWidth: t.outline.width,
      borderColor: t.outline.soft,
      alignItems: "center",
      justifyContent: "center",
      ...t.shadowSoft,
    },
    canvasWrap: {
      flex: 1,
      flexDirection: "column",
      marginTop: 2,
      marginBottom: 10,
      minHeight: 280,
    },
    canvasGlass: {
      flex: 1,
    },
    boardStage: {
      flex: 1,
      position: "relative",
      minHeight: 280,
    },
    boardStageContent: {
      flex: 1,
    },
    subBoardSegWrap: {
      position: "absolute",
      zIndex: 20,
    },
    subBoardSegRim: {
      borderRadius: 16,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: t.glass.strokeAiry,
      backgroundColor: t.glass.frostStrong,
      ...t.shadowSoft,
    },
    subBoardSegRow: {
      flexDirection: "row",
      alignItems: "stretch",
    },
    subBoardSegSep: {
      width: StyleSheet.hairlineWidth,
      alignSelf: "stretch",
      backgroundColor: t.outline.soft,
      marginVertical: 4,
    },
    subBoardSegCell: {
      minWidth: 30,
      minHeight: 28,
      paddingVertical: 4,
      paddingHorizontal: 2,
      alignItems: "center",
      justifyContent: "center",
    },
    subBoardSegCellActive: {
      backgroundColor: t.surface.pink,
    },
    subBoardSegCellPressed: {
      opacity: 0.88,
    },
    subBoardSegNum: {
      fontSize: 12,
      fontVariant: ["tabular-nums"],
      fontWeight: "800",
      letterSpacing: 0.2,
    },
    subBoardSegNumOn: {
      color: t.ink,
    },
    subBoardSegNumOff: {
      color: t.inkMuted,
    },
    subBoardScroll: {
      zIndex: 0,
    },
    boardLoadingOverlay: {
      zIndex: 50,
      alignItems: "center",
      justifyContent: "center",
      gap: 12,
    },
    boardLoadingLabel: {
      fontSize: 14,
      fontWeight: "700",
      marginTop: 4,
    },
    boardToolDock: {
      marginBottom: 8,
    },
    boardDoubleTapLayer: {
      zIndex: 5,
    },
    trashDock: {
      position: "absolute",
      left: 0,
      right: 0,
      alignItems: "center",
      zIndex: 60,
    },
    backdrop: {
      flex: 1,
      backgroundColor: isDark ? "rgba(0,0,0,0.62)" : "rgba(30,27,46,0.35)",
      paddingHorizontal: t.layout.tabScreenPadH,
    },
    /** Sheet sits above a full-screen dismiss layer — must not wrap the sheet in Pressable or scroll breaks */
    modalContentLayer: {
      flex: 1,
      justifyContent: "center",
      zIndex: 1,
    },
    sheet: {
      borderRadius: 22,
      padding: 16,
      backgroundColor: t.surface.white,
      borderWidth: t.outline.width,
      borderColor: t.outline.color,
      ...t.shadowSoft,
    },
    /** Tighter chrome when the medication picker fills the sheet. */
    sheetMedPicker: {
      padding: 12,
      paddingTop: 10,
    },
    title: { fontSize: 18, fontWeight: "900", color: t.ink },
    sheetSubtitle: {
      fontSize: 13,
      fontWeight: "600",
      lineHeight: 18,
      marginBottom: 12,
      marginTop: 2,
    },
    stepColLabel: {
      fontSize: 11,
      fontWeight: "800",
      color: t.inkMuted,
      marginBottom: 4,
    },
    stepPickerRow: {
      flexDirection: "row",
      alignItems: "stretch",
      gap: 8,
      marginTop: 2,
    },
    stepNumCol: {
      flex: 1,
      minWidth: 0,
    },
    stepColorCol: {
      flex: 1,
      minWidth: 100,
      maxWidth: 160,
    },
    stepColorLabel: {
      textAlign: "center",
    },
    typeScroll: { maxHeight: 720 },
    /** Type picker body — no outer vertical scroll (picker scrolls internally). */
    typePickerBody: {
      width: "100%",
      maxHeight: 720,
    },
    pickerTopRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "flex-end",
      marginBottom: 2,
    },
    pickerCloseHit: {
      width: 40,
      height: 40,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
    },
    pillGroup: {
      marginBottom: 4,
    },
    pillGroupLabel: {
      fontSize: 11,
      fontWeight: "800",
      letterSpacing: 0.6,
      textTransform: "uppercase" as const,
      marginBottom: 8,
      marginTop: 4,
      color: t.inkMuted,
    },
    sheetHint: {
      fontSize: 12,
      fontWeight: "600",
      lineHeight: 17,
      marginTop: 10,
      color: t.inkMuted,
    },
    removeNodeBtn: {
      marginTop: 12,
      minHeight: 42,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: isDark ? "rgba(248,113,113,0.45)" : "#fecaca",
      backgroundColor: isDark ? "rgba(127,29,29,0.35)" : "#fff1f2",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
    },
    removeNodeTxt: { color: "#f87171", fontWeight: "800" },
    input: {
      marginTop: 10,
      minHeight: 50,
      borderRadius: 14,
      borderWidth: t.outline.width,
      borderColor: t.outline.soft,
      backgroundColor: t.surface.cream,
      paddingHorizontal: 12,
      color: t.ink,
      fontWeight: "700",
    },
    inputMulti: { minHeight: 84, textAlignVertical: "top", paddingTop: 10 },
    row: { flexDirection: "row", gap: 10, marginTop: 14 },
    rowBtn: { flex: 1 },
    quickScheduleRow: {
      flexDirection: "row",
      gap: 8,
      marginTop: 10,
    },
    quickScheduleBtn: { flex: 1 },
    coachIntentLabel: {
      marginTop: 12,
      fontSize: 11,
      fontWeight: "800",
      textTransform: "uppercase",
      letterSpacing: 0.6,
    },
    coachChipRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
      marginTop: 8,
    },
    coachChip: {
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 12,
      borderWidth: t.outline.width,
    },
    coachChipTxt: { fontWeight: "800", fontSize: 12 },
    nodeReadyBlock: { marginBottom: 4 },
    nodeReadyRowLabel: {
      fontSize: 10,
      fontWeight: "800",
      letterSpacing: 0.5,
      textTransform: "uppercase",
      marginBottom: 6,
    },
    nodeReadyChipsContent: { gap: 8, paddingBottom: 2, paddingRight: 4 },
    nodeReadyChip: {
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 999,
      borderWidth: 1.5,
    },
    nodeReadyChipTxt: { fontSize: 12, fontWeight: "800" },
    hairReadyRow: { flexDirection: "row", gap: 8 },
    hairReadyCard: {
      flex: 1,
      minWidth: 0,
      borderRadius: 14,
      borderWidth: 1.5,
      paddingHorizontal: 10,
      paddingVertical: 10,
    },
    hairReadyCardTitle: { fontSize: 13, fontWeight: "900" },
    hairReadyCardSub: { fontSize: 10, fontWeight: "600", lineHeight: 14, marginTop: 3 },
  });
}
