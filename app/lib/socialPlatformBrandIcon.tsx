import { memo, type ReactNode } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";

import { ReactSocialIconMark } from "./ReactSocialIconMark";
import type { SocialPlatformId } from "./socialPlatforms";
import { SOCIAL_PLATFORM_IDS } from "./socialPlatforms";
import { withAlpha } from "../styles/designTokens";

const BRAND_HEX: Record<SocialPlatformId, { light: string; dark: string }> = {
  whatsapp: { light: "#25D366", dark: "#2FE077" },
  instagram: { light: "#E4405F", dark: "#F7776E" },
  facebook: { light: "#1877F2", dark: "#4A9EFF" },
  messenger: { light: "#006AFF", dark: "#3B8BFF" },
  telegram: { light: "#229ED9", dark: "#4DB8E8" },
  tiktok: { light: "#FE2C55", dark: "#25F4EE" },
  x: { light: "#0F1419", dark: "#F4F4F5" },
  discord: { light: "#5865F2", dark: "#7C8CFF" },
  snapchat: { light: "#FFCC00", dark: "#FFE135" },
  linkedin: { light: "#0A66C2", dark: "#5CB3FF" },
};

export function isSocialPlatformId(id: string | undefined): id is SocialPlatformId {
  return (
    id != null &&
    (SOCIAL_PLATFORM_IDS as readonly string[]).includes(id)
  );
}

export function socialBrandHex(
  id: string | undefined,
  isDark: boolean,
): string | undefined {
  if (!isSocialPlatformId(id)) return undefined;
  const row = BRAND_HEX[id];
  return isDark ? row.dark : row.light;
}

type Props = {
  platformId: string;
  size: number;
  isDark: boolean;
  showPlate?: boolean;
  style?: StyleProp<ViewStyle>;
};

function centerWrap(
  children: ReactNode,
  diameter: number,
  style?: StyleProp<ViewStyle>,
) {
  const r = diameter / 2;
  return (
    <View
      style={[
        {
          width: diameter,
          height: diameter,
          borderRadius: r,
          overflow: "hidden",
          alignItems: "center",
          justifyContent: "center",
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export const SocialBrandIcon = memo(function SocialBrandIcon({
  platformId,
  size,
  isDark,
  showPlate = true,
  style,
}: Props) {
  if (!isSocialPlatformId(platformId)) {
    return null;
  }

  const hex = BRAND_HEX[platformId][isDark ? "dark" : "light"];

  /** Board nodes use `showPlate: false` and want the mark to fill the bubble. */
  const innerSize = Math.round(size * (showPlate ? 0.72 : 1));

  let markBg: string | undefined;
  let markFg: string | undefined;
  if (platformId === "x") {
    markBg = hex;
    markFg = isDark ? "#121018" : "#FFFFFF";
  } else if (platformId === "tiktok" && isDark) {
    markBg = "#E8E8ED";
    markFg = "#0D0D0F";
  } else if (platformId === "messenger") {
    markBg = hex;
  }

  const mark = (
    <ReactSocialIconMark
      network={platformId}
      size={innerSize}
      bgColor={markBg}
      fgColor={markFg}
    />
  );

  if (!showPlate) {
    return centerWrap(mark, innerSize, style);
  }

  const plateBg = withAlpha(hex, isDark ? 0.22 : 0.12);
  const plateBorder = withAlpha(hex, isDark ? 0.45 : 0.28);

  return (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          overflow: "hidden",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: plateBg,
          borderWidth: 1,
          borderColor: plateBorder,
        },
        style,
      ]}
    >
      {mark}
    </View>
  );
});
