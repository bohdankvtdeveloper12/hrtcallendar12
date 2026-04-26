import {
  Modal,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { EMOJI_CATEGORIES } from "../lib/emojiCatalog";
import { usePalette } from "../hooks/usePalette";

const COLS = 8;

type Props = {
  visible: boolean;
  onClose: () => void;
  onPick: (emoji: string) => void;
};

export default function BoardEmojiPickerModal({
  visible,
  onClose,
  onPick,
}: Props) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { palette } = usePalette();
  const cellW = (width - 32) / COLS;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
    >
      <View
        style={{
          flex: 1,
          backgroundColor: palette.surface.cream,
          paddingTop: insets.top + 8,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingHorizontal: 16,
            marginBottom: 6,
          }}
        >
          <Pressable onPress={onClose} hitSlop={12}>
            <Text style={{ color: palette.inkMuted, fontSize: 16 }}>Cancel</Text>
          </Pressable>
          <Text
            style={{ color: palette.ink, fontSize: 17, fontWeight: "700" }}
          >
            Emoji
          </Text>
          <View style={{ width: 56 }} />
        </View>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: insets.bottom + 24, paddingHorizontal: 8 }}
        >
          {EMOJI_CATEGORIES.map((cat) => (
            <View key={cat.id} style={{ marginBottom: 14 }}>
              <Text
                style={{
                  color: palette.inkMuted,
                  fontSize: 12,
                  fontWeight: "700",
                  textTransform: "uppercase",
                  marginLeft: 8,
                  marginBottom: 4,
                  letterSpacing: 0.4,
                }}
              >
                {cat.label}
              </Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
                {cat.emojis.map((e, i) => (
                  <Pressable
                    key={`${cat.id}-${i}`}
                    onPress={() => {
                      onPick(e);
                      onClose();
                    }}
                    style={{
                      width: cellW,
                      height: cellW * 0.95,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Text allowFontScaling={false} style={{ fontSize: 30 }}>
                      {e}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ))}
        </ScrollView>
      </View>
    </Modal>
  );
}
