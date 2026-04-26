import {
  Image,
  View,
  type ImageStyle,
  type StyleProp,
  type ViewStyle,
} from "react-native";

const SOURCE = require("@/assets/appicon.png");

type Props = {
  size?: number;
  style?: StyleProp<ViewStyle>;
  imageStyle?: StyleProp<ImageStyle>;
  /**
   * Transparent calendar art is often top-heavy (rings / padding), so the bitmap centers
   * low in the box. Use a small negative value to lift the artwork for optical balance.
   */
  opticalOffsetY?: number;
};

/** App mark from `assets/appicon.png` (transparent PNG). */
export default function AppBrandMark({
  size = 56,
  style,
  imageStyle,
  opticalOffsetY = 0,
}: Props) {
  const r = Math.round(size * 0.2237);
  return (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: r,
          overflow: "hidden",
          alignItems: "center",
          justifyContent: "center",
        },
        opticalOffsetY !== 0 ? { transform: [{ translateY: opticalOffsetY }] } : null,
        style,
      ]}
    >
      <Image
        source={SOURCE}
        resizeMode="contain"
        style={[{ width: size, height: size }, imageStyle]}
        accessibilityLabel="HRT Calendar"
        accessibilityRole="image"
      />
    </View>
  );
}
