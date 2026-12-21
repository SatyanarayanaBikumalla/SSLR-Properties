import React, { useEffect, useState } from "react";
import { Linking, Text, TouchableOpacity, View } from "react-native";
import { getMyContactRequests } from "../services/sslrApi";
import styles from "./listingStyles";

export default function MyContactRequests() {
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");

  const load = () => {
    setError("");
    getMyContactRequests().then(setItems).catch((e) => setError(e.message));
  };
  useEffect(load, []);

  return (
    <View>
      <Text style={[styles.heading, { marginTop: 22 }]}>My owner number requests</Text>
      <TouchableOpacity onPress={load}><Text style={styles.facts}>↻  Refresh status</Text></TouchableOpacity>
      {error ? <Text style={styles.reason}>{error}</Text> : null}
      {!items && !error ? <Text style={styles.muted}>Loading…</Text> : null}
      {items && !items.length ? <Text style={styles.muted}>No requests yet.</Text> : null}
      {(items || []).map((r) => (
        <View key={r.id} style={styles.card}>
          <Text style={styles.status}>{r.status === "pending" ? "WAITING FOR ADMIN" : r.status === "shared" ? "NUMBER SHARED" : "DECLINED"}</Text>
          <Text style={styles.title}>{r.property?.title || "Listing no longer available"}</Text>
          <Text style={styles.muted}>{r.property?.location_text}</Text>
          {r.status === "shared" ? (
            <TouchableOpacity onPress={() => Linking.openURL(`tel:${r.owner_phone}`).catch(() => {})}>
              <Text style={styles.facts}>Call {r.owner_name || "owner"}: {r.owner_phone}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ))}
    </View>
  );
}
