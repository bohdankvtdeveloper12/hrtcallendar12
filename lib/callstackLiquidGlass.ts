import type { ComponentType } from "react";
import {
  NativeModules,
  Platform,
  TurboModuleRegistry,
  View,
  type ColorValue,
  type ViewProps,
} from "react-native";

/**
 * Mirrors Callstack’s native props (see `LiquidGlassViewNativeComponent` in the package).
 * Do not import `@callstack/liquid-glass` entry — it loads `getEnforcing` and crashes in Expo Go.
 */
export type LiquidGlassViewProps = ViewProps & {
  interactive?: boolean;
  effect?: "clear" | "regular" | "none";
  tintColor?: ColorValue;
  colorScheme?: "light" | "dark" | "system";
};

export type CallstackLiquidGlassBundle = {
  LiquidGlassView: ComponentType<LiquidGlassViewProps>;
  isLiquidGlassSupported: boolean;
  /** Native TurboModule is in the binary and the Fabric view loaded. */
  iosNativeLinked: boolean;
};

const stub: CallstackLiquidGlassBundle = {
  LiquidGlassView: View as ComponentType<LiquidGlassViewProps>,
  isLiquidGlassSupported: false,
  iosNativeLinked: false,
};

let cached: CallstackLiquidGlassBundle | undefined;

type ConstantsShape = { isLiquidGlassSupported?: boolean };

type NativeLiquidGlassModuleType = {
  getConstants?: () => ConstantsShape;
};

function readConstants(): ConstantsShape | undefined {
  if (Platform.OS !== "ios") return undefined;

  const turbo = TurboModuleRegistry.get(
    "NativeLiquidGlassModule",
  ) as NativeLiquidGlassModuleType | null | undefined;
  if (turbo?.getConstants) {
    try {
      return turbo.getConstants();
    } catch {
      return undefined;
    }
  }

  const nm = NativeModules as Record<string, NativeLiquidGlassModuleType>;
  const legacy = nm.NativeLiquidGlassModule ?? nm.LiquidGlassModule;
  if (legacy?.getConstants) {
    try {
      return legacy.getConstants();
    } catch {
      return undefined;
    }
  }

  return undefined;
}

function nativeLiquidGlassModuleLinked(): boolean {
  if (Platform.OS !== "ios") return false;
  if (TurboModuleRegistry.get("NativeLiquidGlassModule") != null) {
    return true;
  }
  const nm = NativeModules as Record<string, unknown>;
  return nm.NativeLiquidGlassModule != null || nm.LiquidGlassModule != null;
}

/**
 * Safe access to Callstack liquid glass without loading `node_modules/@callstack/liquid-glass`
 * **index** (that path always evaluates `TurboModuleRegistry.getEnforcing` and crashes when
 * the native module is missing, e.g. Expo Go).
 */
export function getCallstackLiquidGlass(): CallstackLiquidGlassBundle {
  if (cached) return cached;

  if (Platform.OS !== "ios") {
    cached = { ...stub };
    return cached;
  }

  if (!nativeLiquidGlassModuleLinked()) {
    cached = { ...stub };
    return cached;
  }

  const isLiquidGlassSupported = Boolean(readConstants()?.isLiquidGlassSupported);

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { default: LiquidGlassView } = require("../node_modules/@callstack/liquid-glass/lib/module/LiquidGlassViewNativeComponent") as {
      default: ComponentType<LiquidGlassViewProps>;
    };
    cached = {
      LiquidGlassView,
      isLiquidGlassSupported,
      iosNativeLinked: true,
    };
    return cached;
  } catch {
    cached = { ...stub };
    return cached;
  }
}
