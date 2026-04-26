import AsyncStorage from "@react-native-async-storage/async-storage";
import { DeviceEventEmitter } from "react-native";

import { pharmacyStorageKey } from "@/app/lib/pharmacyStorageKey";
import {
  EMPTY_QUICK_BOARD_PAYLOAD,
  quickBoardStorageKey,
  saveQuickBoard,
} from "./quickBoardStore";
import { ApiSessionExpiredError, putRemoteBoard } from "@/app/lib/boardApi";

/** Main tab listens and drops in-memory board state so UI matches storage. */
export const BOARD_STORAGE_CLEARED_EVENT = "mycalendar-board-storage-cleared";

/**
 * Removes all pharmacy schedules on device, favorites/templates, health logs, supplies,
 * and clears Plan Board data for the current user bucket + remote board when signed in.
 * Appearance preferences (theme, text size, sort) are kept.
 */
export async function eraseAllSchedulesForCurrentUser(opts: {
  clearPharmacy: () => void;
  userId: string | null;
  token: string | null;
  onSessionExpired: () => void;
}): Promise<void> {
  await AsyncStorage.removeItem(pharmacyStorageKey(opts.userId));
  opts.clearPharmacy();
  const key = quickBoardStorageKey(opts.userId);
  await saveQuickBoard(EMPTY_QUICK_BOARD_PAYLOAD, key);
  if (opts.token) {
    try {
      await putRemoteBoard(opts.token, EMPTY_QUICK_BOARD_PAYLOAD, {
        baseUpdatedAt: null,
      });
    } catch (e) {
      if (e instanceof ApiSessionExpiredError) {
        opts.onSessionExpired();
      }
    }
  }
  DeviceEventEmitter.emit(BOARD_STORAGE_CLEARED_EVENT);
}
