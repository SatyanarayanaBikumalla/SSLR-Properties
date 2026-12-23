import React from "react";
import { Text, TouchableOpacity, View } from "react-native";
import styles from "../screens/listingStyles";

export default function Chips({ options, value, onPick }) {
  return (
    <View style={[styles.row, { flexWrap: "wrap" }]}>
      {options.map((o) => (
        <TouchableOpacity key={o} style={[styles.chip, value === o && styles.chipActive]} onPress={() => onPick(o)}>
          <Text style={[styles.chipText, value === o && styles.chipTextActive]}>{o.replace(/_/g, " ").toUpperCase()}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}
