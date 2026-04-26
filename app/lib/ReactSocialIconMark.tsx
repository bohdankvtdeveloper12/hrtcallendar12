import { memo, useId } from "react";
import Svg, { Circle, ClipPath, Defs, G, Path } from "react-native-svg";

import "./ensureReactSocialIconsRegistered";
import { social_icons } from "react-social-icons/component";

/** Simple Icons path (24×24) — pack has no `messenger` network. */
const MESSENGER_SI_PATH =
  "M12 0C5.24 0 0 4.952 0 11.64c0 3.499 1.434 6.521 3.769 8.61a.96.96 0 0 1 .323.683l.065 2.135a.96.96 0 0 0 1.347.85l2.381-1.053a.96.96 0 0 1 .641-.046A13 13 0 0 0 12 23.28c6.76 0 12-4.952 12-11.64S18.76 0 12 0m6.806 7.44c.522-.03.971.567.63 1.094l-4.178 6.457a.707.707 0 0 1-.977.208l-3.87-2.504a.44.44 0 0 0-.49.007l-4.363 3.01c-.637.438-1.415-.317-.995-.966l4.179-6.457a.706.706 0 0 1 .977-.21l3.87 2.505c.15.097.344.094.491-.007l4.362-3.008a.7.7 0 0 1 .364-.13";

export type ReactSocialIconMarkProps = {
  network: string;
  size: number;
  /** Fill on the logo silhouette (library `bgColor` / brand). */
  bgColor?: string;
  /** Fill on the composite cutout layer (library `fgColor`, default white). */
  fgColor?: string;
};

/** Renders `react-social-icons` artwork with `react-native-svg` (same paths as the web package). */
export const ReactSocialIconMark = memo(function ReactSocialIconMark({
  network,
  size,
  bgColor,
  fgColor,
}: ReactSocialIconMarkProps) {
  const uid = useId().replace(/:/g, "");
  const clipId = `soc-clip-${uid}`;

  if (network === "messenger") {
    const fill = bgColor ?? "#0084FF";
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityRole="image">
        <Defs>
          <ClipPath id={clipId}>
            <Circle cx="12" cy="12" r="12" />
          </ClipPath>
        </Defs>
        <G clipPath={`url(#${clipId})`}>
          <Path d={MESSENGER_SI_PATH} fill={fill} />
        </G>
      </Svg>
    );
  }

  const entry = social_icons.get(network);
  if (!entry) {
    return null;
  }

  const { color, path } = entry;
  const bg = bgColor ?? color;
  const fg = fgColor ?? "#FFFFFF";

  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" accessibilityRole="image">
      <Defs>
        <ClipPath id={clipId}>
          <Circle cx="32" cy="32" r="32" />
        </ClipPath>
      </Defs>
      <G clipPath={`url(#${clipId})`}>
        <Path fillRule="evenodd" d={`M0,0H64V64H0Z${path}`} fill={fg} />
        <Path fillRule="evenodd" d={path} fill={bg} />
      </G>
    </Svg>
  );
});
