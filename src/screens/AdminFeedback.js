import React, { useEffect, useState } from "react";
import { ScrollView, Text, TouchableOpacity, View } from "react-native";
import { getFeedback } from "../services/sslrApi";
import { open } from "./shared";
import styles from "./listingStyles";

export default function AdminFeedback() {
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => { getFeedback().then(setItems).catch((e) => setError(e.message)); }, []);
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={styles.heading}>Feedback</Text>
      {error ? <Text style={styles.reason}>{error}</Text> : null}
      {items && !items.length ? <Text style={styles.muted}>No feedback yet.</Text> : null}
      {(items || []).map((f) => (
        <View key={f.id} style={styles.card}>
          <Text style={styles.status}>{"★".repeat(f.rating)}{"☆".repeat(5 - f.rating)}  •  {String(f.user?.role || "").toUpperCase()}</Text>
          <Text style={styles.title}>{f.message}</Text>
          <TouchableOpacity onPress={() => open(`tel:${f.user?.phone}`)}><Text style={styles.facts}>{f.user?.full_name}  •  {f.user?.phone}</Text></TouchableOpacity>
          <Text style={styles.muted}>{new Date(f.created_at).toLocaleString("en-IN")}</Text>
        </View>
      ))}
    </ScrollView>
  );
}
