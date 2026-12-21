import React, { useEffect, useState } from "react";
import { Alert, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { getEnquiries, updateEnquiryStatus } from "../services/sslrApi";
import { label, open } from "./shared";
import styles from "./listingStyles";

const STATUSES = ["new", "contacted", "site_visit_scheduled", "site_visited", "negotiation", "deal_closed_admin_verified", "not_interested", "no_response"];

export default function AdminEnquiries() {
  const [items, setItems] = useState(null);
  const load = () => getEnquiries().then(setItems).catch((e) => { setItems([]); Alert.alert("Error", e.message); });
  useEffect(() => { load(); }, []);
  const setStatus = (e, status) => updateEnquiryStatus(e.id, status).then(load).catch((x) => Alert.alert("Error", x.message));

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={styles.heading}>Enquiries</Text>
      <TouchableOpacity onPress={load}><Text style={styles.facts}>↻  Refresh</Text></TouchableOpacity>
      {items && !items.length ? <Text style={styles.muted}>No enquiries yet.</Text> : null}
      {(items || []).map((e) => (
        <View key={e.id} style={styles.card}>
          <Text style={styles.status}>{label(e.status)}</Text>
          <Text style={styles.title}>{e.property?.title}</Text>
          <Text style={styles.muted}>{e.message}</Text>
          <TouchableOpacity onPress={() => open(`tel:${e.customer?.phone}`)}>
            <Text style={styles.facts}>{e.customer?.full_name || "Unknown"}  •  {e.customer?.phone || "No number"}</Text>
          </TouchableOpacity>
          <View style={[styles.row, { flexWrap: "wrap" }]}>
            {STATUSES.filter((s) => s !== e.status).map((s) => (
              <TouchableOpacity key={s} style={styles.chip} onPress={() => setStatus(e, s)}>
                <Text style={styles.chipText}>{label(s)}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}
