import React, { useEffect, useState } from "react";
import { Alert, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { getEnquiries, updateEnquiryStatus } from "../services/sslrApi";
import { label, open } from "./shared";
import styles from "./listingStyles";

const STATUSES = ["new", "contacted", "site_visit_scheduled", "site_visited", "negotiation", "deal_closed_admin_verified", "not_interested", "no_response"];
const money = (n) => (n ? "₹" + Number(n).toLocaleString("en-IN") : "Price on request");

export default function AdminEnquiries() {
  const [items, setItems] = useState(null);
  const list = items || [];
  const fail = (e) => Alert.alert("Error", e.message);
  const load = () => getEnquiries().then(setItems).catch((e) => { setItems([]); fail(e); });
  useEffect(() => { load(); }, []);

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={styles.heading}>Enquiries</Text>
      <TouchableOpacity onPress={load}><Text style={styles.facts}>↻  Refresh</Text></TouchableOpacity>
      {items && !list.length ? <Text style={styles.muted}>No enquiries yet.</Text> : null}
      {list.map((e) => (
        <View key={e.id} style={styles.card}>
          <Text style={styles.status}>{label(e.status)}</Text>
          <Text style={styles.title}>{e.property?.title}  •  {money(e.property?.price)}</Text>
          <TouchableOpacity onPress={() => open(`tel:${e.customer_phone || e.customer?.phone}`)}>
            <Text style={styles.facts}>Enquired by {e.customer_name || e.customer?.full_name || "Unknown"}  •  {e.customer_phone || e.customer?.phone || "No number"}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => open(`tel:${e.property?.owner?.phone}`)}>
            <Text style={styles.facts}>Owner {e.property?.owner?.full_name || "Unknown"}  •  {e.property?.owner?.phone || "No number"}</Text>
          </TouchableOpacity>
          <Text style={styles.muted}>{new Date(e.created_at).toLocaleString("en-IN")}</Text>
          <View style={[styles.row, { flexWrap: "wrap" }]}>
            {STATUSES.filter((s) => s !== e.status).map((s) => (
              <TouchableOpacity key={s} style={styles.chip} onPress={() => updateEnquiryStatus(e.id, s).then(load).catch(fail)}>
                <Text style={styles.chipText}>{label(s)}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}
