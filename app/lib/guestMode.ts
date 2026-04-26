import AsyncStorage from "@react-native-async-storage/async-storage";

const GUEST_PREF_KEY = "hrt_continue_as_guest_v1";

/** Legacy flag: device had “local guest” before server guest; migration uses it once, then clears. */
export async function loadGuestPreferred(): Promise<boolean> {
  try {
    const v = await AsyncStorage.getItem(GUEST_PREF_KEY);
    return v === "1" || v === "true";
  } catch {
    return false;
  }
}

export async function setGuestPreferred(value: boolean): Promise<void> {
  if (value) {
    await AsyncStorage.setItem(GUEST_PREF_KEY, "1");
  } else {
    await AsyncStorage.removeItem(GUEST_PREF_KEY);
  }
}

export async function clearGuestPreferred(): Promise<void> {
  await AsyncStorage.removeItem(GUEST_PREF_KEY);
}
