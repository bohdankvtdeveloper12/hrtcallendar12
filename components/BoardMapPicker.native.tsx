import MapView, { Marker } from "react-native-maps";
import { useMemo } from "react";
import { StyleSheet, View } from "react-native";

import type { BoardMapPickerProps } from "./BoardMapPicker.types";

const DEFAULT_LAT = 50.06;
const DEFAULT_LNG = 19.94;
const DELTA = 0.06;

/**
 * Tap the map or drag the marker to set a real pin (native iOS / Android).
 * Add a Google Maps API key under `expo.android.config.googleMaps.apiKey` for Android tiles.
 */
export default function BoardMapPicker({
  latitude,
  longitude,
  onChange,
}: BoardMapPickerProps) {
  const lat = latitude ?? DEFAULT_LAT;
  const lng = longitude ?? DEFAULT_LNG;

  const initialRegion = useMemo(
    () => ({
      latitude: lat,
      longitude: lng,
      latitudeDelta: DELTA,
      longitudeDelta: DELTA,
    }),
    [lat, lng],
  );

  return (
    <View style={styles.wrap}>
      <MapView
        key={`${lat.toFixed(5)}-${lng.toFixed(5)}`}
        style={StyleSheet.absoluteFill}
        initialRegion={initialRegion}
        onPress={(e) => {
          const c = e.nativeEvent.coordinate;
          onChange(c.latitude, c.longitude);
        }}
      >
        <Marker
          coordinate={{ latitude: lat, longitude: lng }}
          draggable
          onDragEnd={(e) => {
            const c = e.nativeEvent.coordinate;
            onChange(c.latitude, c.longitude);
          }}
        />
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    height: 220,
    borderRadius: 14,
    overflow: "hidden",
  },
});
