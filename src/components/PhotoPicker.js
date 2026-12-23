import React from "react";
import { Alert, Image, Text, TouchableOpacity, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import styles from "../styles/componentStyles";
import shared from "../screens/listingStyles";

// New picks are added to the earlier ones (never replace them). Tap a photo to remove it.
export default function PhotoPicker({ photos, onChange, max = 10 }) {
  const left = max - photos.length;
  const pick = async () => {
    if (left < 1) return Alert.alert("Photo limit", `You can add up to ${max} photos.`);
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsMultipleSelection: true, selectionLimit: left, quality: 0.5 });
    if (result.canceled) return;
    const known = new Set(photos.map((p) => p.uri));
    onChange([...photos, ...result.assets.filter((a) => !known.has(a.uri))].slice(0, max));
  };
  return (
    <View>
      <Text style={shared.title}>Upload property images</Text>
      <TouchableOpacity style={shared.chip} onPress={pick}><Text style={shared.chipText}>ADD PHOTOS ({photos.length}/{max})</Text></TouchableOpacity>
      {photos.length ? <Text style={shared.muted}>Tap a photo to remove it.</Text> : null}
      <View style={styles.wrap}>
        {photos.map((p) => (
          <TouchableOpacity key={p.uri} onPress={() => onChange(photos.filter((x) => x.uri !== p.uri))}>
            <Image source={{ uri: p.uri }} style={styles.thumb} />
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}
