import { ReactNode } from "react";
import { StyleProp, ViewStyle } from "react-native";
import GlassCard from "./GlassCard";

/** Flat sticker card — pink panel */
export default function LiquidCard({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <GlassCard variant="pink" style={style}>
      {children}
    </GlassCard>
  );
}
