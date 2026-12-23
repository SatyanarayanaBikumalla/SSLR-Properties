import React, { useEffect, useState } from "react";
import { Alert, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { getBlockedUsers, unblockUser } from "../services/sslrApi";
import { open } from "./shared";
import styles from "./listingStyles";

export default function AdminBlocked() {
  const [items, setItems] = useState(null);
  const fail = (e) => Alert.alert("Error", e.message);
  const load = () => getBlockedUsers().then(setItems).catch((e) => { setItems([]); fail(e); });
  useEffect(() => { load(); }, []);
  const unblock = (b) => Alert.alert("Unblock?", `${b.full_name || b.phone} can post again. Their rejected listings stay rejected.`,
    [{ text: "Cancel", style: "cancel" }, { text: "Unblock", onPress: () => unblockUser(b.id).then(load).catch(fail) }]);
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={styles.heading}>Blocked users</Text>
      {items && !items.length ? <Text style={styles.muted}>Nobody is blocked.</Text> : null}
      {(items || []).map((b) => (
        <View key={b.id} style={styles.card}>
          <Text style={styles.status}>{b.is_active ? "BLOCKED" : "UNBLOCKED"}</Text>
          <Text style={styles.title}>{b.full_name || "Unknown"}</Text>
          <TouchableOpacity onPress={() => open(`tel:${b.phone}`)}><Text style={styles.facts}>{b.phone || "No number"}  •  {b.email}</Text></TouchableOpacity>
          <Text style={styles.reason}>Reason: {b.reason || "Not given"}</Text>
          <Text style={styles.muted}>Blocked {new Date(b.created_at).toLocaleString("en-IN")} by {b.blocker?.full_name || "Admin"}</Text>
          {b.unblocked_at ? <Text style={styles.muted}>Unblocked {new Date(b.unblocked_at).toLocaleString("en-IN")}</Text> : null}
          {b.is_active ? <TouchableOpacity style={styles.chip} onPress={() => unblock(b)}><Text style={styles.chipText}>UNBLOCK</Text></TouchableOpacity> : null}
        </View>
      ))}
    </ScrollView>
  );
}
