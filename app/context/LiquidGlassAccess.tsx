import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { AccessibilityInfo } from "react-native";

type LiquidGlassAccessValue = {
  /** iOS “Reduce Transparency” (and similar) — prefer solid panels over live blur. */
  reduceTransparency: boolean;
};

const defaultValue: LiquidGlassAccessValue = {
  reduceTransparency: false,
};

const LiquidGlassAccessContext =
  createContext<LiquidGlassAccessValue>(defaultValue);

type AccessibilityInfoWithTransparency = typeof AccessibilityInfo & {
  isReduceTransparencyEnabled?: () => Promise<boolean>;
  addEventListener?: (
    eventName: "reduceTransparencyChanged",
    handler: () => void,
  ) => { remove: () => void };
};

export function LiquidGlassAccessProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [reduceTransparency, setReduceTransparency] = useState(false);

  useEffect(() => {
    const ai = AccessibilityInfo as AccessibilityInfoWithTransparency;
    let subscription: { remove: () => void } | undefined;

    const sync = () => {
      if (typeof ai.isReduceTransparencyEnabled === "function") {
        ai
          .isReduceTransparencyEnabled()
          .then(setReduceTransparency)
          .catch(() => setReduceTransparency(false));
      } else {
        setReduceTransparency(false);
      }
    };

    sync();

    if (typeof ai.addEventListener === "function") {
      try {
        subscription = ai.addEventListener(
          "reduceTransparencyChanged",
          sync,
        );
      } catch {
        /* older platforms */
      }
    }

    return () => subscription?.remove();
  }, []);

  const value = useMemo(
    () => ({ reduceTransparency }),
    [reduceTransparency],
  );

  return (
    <LiquidGlassAccessContext.Provider value={value}>
      {children}
    </LiquidGlassAccessContext.Provider>
  );
}

export function useLiquidGlassSurface(): LiquidGlassAccessValue {
  return useContext(LiquidGlassAccessContext);
}
