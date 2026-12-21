import React, { useEffect, useState } from "react";
import { Alert, ScrollView, Text, TextInput, TouchableOpacity, View } from "react-native";
import { getLocationRequestsForReview, reviewLocationRequest } from "../services/sslrApi";
import { label, mapUrl, open } from "./shared";
import styles from "./listingStyles";

export default function AdminLocationRequests({ onChanged }) {
  const [status, setStatus] = useState("pending");
  const [items, setItems] = useState(null);
  const [coords, setCoords] = useState({});

  const load = () => getLocationRequestsForReview(status)
    .then((data) => { setItems(data); onChanged?.(); })
    .catch((e) => { setItems([]); Alert.alert("Error", e.message); });
  useEffect(() => { setItems(null); load(); }, [status]);

  const decide = (r, decision, point) => reviewLocationRequest(r.id, decision, point).then(load).catch((e) => Alert.alert("Error", e.message));
  const share = (r) => {
    const m = (coords[r.id] || "").trim().match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
    if (!m) return Alert.alert("Coordinates needed", "Paste latitude, longitude from Google Maps, for example 17.3297, 78.6052");
    decide(r, "shared", { lat: Number(m[1]), lng: Number(m[2]) });
  };

  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <Text style={styles.heading}>Exact location requests</Text>
      <View style={styles.row}>
        {["pending", "shared", "rejected"].map((s) => (
          <TouchableOpacity key={s} style={[styles.chip, status === s && styles.chipActive]} onPress={() => setStatus(s)}>
            <Text style={[styles.chipText, status === s && styles.chipTextActive]}>{label(s)}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {items && !items.length ? <Text style={styles.muted}>No {status} requests.</Text> : null}
      {(items || []).map((r) => (
        <View key={r.id} style={styles.card}>
          <Text style={styles.title}>{r.property?.title}</Text>
          <Text style={styles.muted}>{r.property?.location_text}</Text>
          <TouchableOpacity onPress={() => open(`tel:${r.customer?.phone}`)}>
            <Text style={styles.facts}>{r.customer?.full_name || "Unknown"}  •  {r.customer?.phone || "No number"}</Text>
          </TouchableOpacity>
          {status === "shared" ? (
            <TouchableOpacity onPress={() => open(mapUrl(r))}><Text style={styles.facts}>Open shared location on map</Text></TouchableOpacity>
          ) : (
            <TextInput style={styles.input} placeholder="Latitude, longitude" value={coords[r.id] || ""}
              onChangeText={(v) => setCoords((c) => ({ ...c, [r.id]: v }))} />
          )}
          <View style={styles.row}>
            {status !== "shared" ? (
              <TouchableOpacity style={styles.approve} onPress={() => share(r)}><Text style={styles.approveText}>SHARE LOCATION</Text></TouchableOpacity>
            ) : null}
            {status !== "rejected" ? (
              <TouchableOpacity style={styles.reject} onPress={() => decide(r, "rejected")}>
                <Text style={styles.rejectText}>{status === "shared" ? "WITHDRAW" : "DECLINE"}</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}
