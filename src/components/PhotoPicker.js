import React from "react";
import { Image, Text, TouchableOpacity, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import styles from "../styles/componentStyles";
import shared from "../screens/listingStyles";

export default function PhotoPicker({ photos, onChange, max = 6 }) {
  const pick = async () => {
    if (max < 1) return;
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsMultipleSelection: true, selectionLimit: max, quality: 0.5 });
    if (!result.canceled) onChange(result.assets.slice(0, max));
  };
  return (
    <View>
      <Text style={shared.title}>Upload property images</Text>
      <TouchableOpacity style={shared.chip} onPress={pick}><Text style={shared.chipText}>ADD PHOTOS ({photos.length}/{max})</Text></TouchableOpacity>
      <View style={styles.wrap}>{photos.map((p) => <Image key={p.uri} source={{ uri: p.uri }} style={styles.thumb} />)}</View>
    </View>
  );
}
