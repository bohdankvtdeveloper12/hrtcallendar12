import AsyncStorage from "@react-native-async-storage/async-storage";
import { DeviceEventEmitter } from "react-native";

import {
  PHARMACY_STORAGE_V2,
  PHARMACY_STORAGE_V3,
  PHARMACY_STORAGE_V4,
  pharmacyStorageKey,
} from "@/app/lib/pharmacyStorageKey";
import { BOARD_STORAGE_CLEARED_EVENT } from "@/lib/eraseUserSchedules";
import {
  EMPTY_QUICK_BOARD_PAYLOAD,
  QUICK_BOARD_STORAGE,
  quickBoardStorageKey,
  saveQuickBoard,
} from "./quickBoardStore";

/** Legacy keys shared across signed-out / migrations — must not bleed into each new guest. */
export const SHARED_CALENDAR_ASYNC_KEYS = [
  QUICK_BOARD_STORAGE,
  PHARMACY_STORAGE_V4,
  PHARMACY_STORAGE_V3,
  PHARMACY_STORAGE_V2,
] as const;

export async function clearSharedCalendarAsyncStorage(): Promise<void> {
  await AsyncStorage.multiRemove([...SHARED_CALENDAR_ASYNC_KEYS]);
}

/**
 * Each server guest is a new user id — wipe shared “unsigned” buckets and this user’s
 * keys so AsyncStorage never revives a prior guest session or pre-login drafts.
 */
export async function prepareFreshGuestLocalStorage(userId: string): Promise<void> {
  const boardKey = quickBoardStorageKey(userId);
  const rxKey = pharmacyStorageKey(userId);
  await AsyncStorage.multiRemove([...SHARED_CALENDAR_ASYNC_KEYS, boardKey, rxKey]);
  await saveQuickBoard(EMPTY_QUICK_BOARD_PAYLOAD, boardKey);
  DeviceEventEmitter.emit(BOARD_STORAGE_CLEARED_EVENT);
}
