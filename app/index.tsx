import { Redirect } from "expo-router";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { useAuth } from "@/app/context/AuthContext";
import { usePalette } from "@/app/hooks/usePalette";

export default function Index() {
  const { ready, user } = useAuth();
  const { palette } = usePalette();

  if (!ready) {
    return (
      <View style={styles.fill}>
        <ActivityIndicator color={palette.accent.pinkDark} />
      </View>
    );
  }

  if (!user) {
    return <Redirect href="/(auth)/login" />;
  }

  return <Redirect href="/(tabs)/main" />;
}

const styles = StyleSheet.create({
  fill: { flex: 1, alignItems: "center", justifyContent: "center" },
});
