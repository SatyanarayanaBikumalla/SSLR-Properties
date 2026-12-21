import React from "react";
import { Modal, ScrollView, Text, TouchableOpacity } from "react-native";
import PropertyPhotos from "./PropertyPhotos";
import styles from "../styles/componentStyles";
import shared, { listingFacts } from "../screens/listingStyles";

// Owner phone and email are deliberately not shown; the Admin shares them on request.
export default function PropertyDetails({ property: p, onClose, children }) {
  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <ScrollView contentContainerStyle={styles.sheet}>
        <TouchableOpacity style={shared.chip} onPress={onClose}><Text style={shared.chipText}>← BACK</Text></TouchableOpacity>
        <PropertyPhotos propertyId={p.id} />
        <Text style={shared.heading}>{p.title}</Text>
        <Text style={shared.muted}>{p.location_text}</Text>
        <Text style={shared.facts}>{listingFacts(p)}</Text>
        <Text style={shared.muted}>{p.description || "No description given."}</Text>
        {children}
      </ScrollView>
    </Modal>
  );
}
