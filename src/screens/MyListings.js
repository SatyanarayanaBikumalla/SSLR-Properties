import React, { useEffect, useState } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { getMyProperties } from "../services/sslrApi";
import EditProperty from "../components/EditProperty";
import PropertyPhotos from "../components/PropertyPhotos";
import styles, { listingFacts } from "./listingStyles";

export default function MyListings() {
  const [items, setItems] = useState(null);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState("");

  const load = () => {
    setError("");
    getMyProperties().then(setItems).catch((e) => setError(e.message));
  };
  useEffect(load, []);

  return (
    <View>
      <Text style={[styles.heading, { marginTop: 22 }]}>My listings</Text>
      <TouchableOpacity onPress={load}><Text style={styles.facts}>↻  Refresh status</Text></TouchableOpacity>
      {error ? <Text style={styles.reason}>{error}</Text> : null}
      {!items && !error ? <Text style={styles.muted}>Loading…</Text> : null}
      {items && !items.length ? <Text style={styles.muted}>You have not posted a property yet.</Text> : null}
      {(items || []).map((p) => (
        <View key={p.id} style={styles.card}>
          <Text style={styles.status}>{p.approval_status === "pending" ? "WAITING FOR APPROVAL" : p.approval_status.toUpperCase()}</Text>
          <PropertyPhotos key={p.updated_at} propertyId={p.id} />
          <Text style={styles.title}>{p.title}</Text>
          <Text style={styles.muted}>{p.location_text}</Text>
          <Text style={styles.facts}>{listingFacts(p)}</Text>
          {p.rejection_reason ? <Text style={styles.reason}>Reason: {p.rejection_reason}</Text> : null}
          <TouchableOpacity style={styles.chip} onPress={() => setEditing(p.id)}><Text style={styles.chipText}>✎ EDIT</Text></TouchableOpacity>
        </View>
      ))}
      {editing ? <EditProperty propertyId={editing} onClose={(changed) => { setEditing(null); if (changed) load(); }} /> : null}
    </View>
  );
}
