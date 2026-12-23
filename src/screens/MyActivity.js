import React, { useEffect, useState } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { getEnquiries, getMyLocationRequests, getMyRedemptions } from "../services/sslrApi";
import { label, mapUrl, open } from "./shared";
import styles from "./listingStyles";

export default function MyActivity() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const load = () => {
    setError("");
    Promise.all([getMyLocationRequests(), getEnquiries({ customerOnly: true }), getMyRedemptions()]).then(setData).catch((e) => setError(e.message));
  };
  useEffect(load, []);
  const [locations, enquiries, codes] = data || [[], [], []];

  return (
    <View>
      <Text style={[styles.heading, { marginTop: 22 }]}>My location requests and enquiries</Text>
      <TouchableOpacity onPress={load}><Text style={styles.facts}>↻  Refresh status</Text></TouchableOpacity>
      {error ? <Text style={styles.reason}>{error}</Text> : null}
      {data && !locations.length && !enquiries.length && !codes.length ? <Text style={styles.muted}>Nothing yet.</Text> : null}
      {locations.map((r) => (
        <View key={r.id} style={styles.card}>
          <Text style={styles.status}>LOCATION {label(r.status === "rejected" ? "declined" : r.status)}</Text>
          <Text style={styles.title}>{r.property?.title}</Text>
          {r.status === "shared" ? <TouchableOpacity onPress={() => open(mapUrl(r))}><Text style={styles.facts}>Open on map</Text></TouchableOpacity> : null}
        </View>
      ))}
      {codes.map((c) => (
        <View key={c.id} style={styles.card}>
          <Text style={styles.status}>CODE {c.code}: {c.status === "completed" ? "DISCOUNT ₹" + Number(c.discount_amount).toLocaleString("en-IN") : c.discount_percent + "% OFF, WAITING FOR DEAL"}</Text>
          <Text style={styles.title}>{c.property?.title}</Text>
        </View>
      ))}
      {enquiries.map((e) => (
        <View key={e.id} style={styles.card}>
          <Text style={styles.status}>ENQUIRY: {label(e.status)}</Text>
          <Text style={styles.title}>{e.property?.title}</Text>
        </View>
      ))}
    </View>
  );
}
