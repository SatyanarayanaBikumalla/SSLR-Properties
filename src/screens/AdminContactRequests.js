import React, { useEffect, useRef, useState } from "react";
import { Alert, Linking, RefreshControl, ScrollView, Text, TextInput, TouchableOpacity, View } from "react-native";
import { getContactRequestsForReview, isValidPhone, reviewContactRequest } from "../services/sslrApi";
import styles from "./listingStyles";

const STATUSES = ["pending", "shared", "rejected"];
const open = (url) => Linking.openURL(url).catch(() => Alert.alert("Unable to open", url));
// WhatsApp needs a country code; a 10-digit number is treated as Indian.
const whatsappNumber = (phone) => {
  const digits = String(phone || "").replace(/\D/g, "");
  return digits.length === 10 ? "91" + digits : digits;
};

export default function AdminContactRequests({ onChanged }) {
  const [status, setStatus] = useState("pending");
  const [items, setItems] = useState([]);
  const [numbers, setNumbers] = useState({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const latest = useRef(0);

  const load = async () => {
    const id = ++latest.current;
    setLoading(true);
    try {
      const data = await getContactRequestsForReview(status);
      if (id === latest.current) { setItems(data); onChanged?.(); }
    } catch (e) {
      if (id === latest.current) Alert.alert("Error", e.message);
    } finally {
      if (id === latest.current) setLoading(false);
    }
  };
  useEffect(() => { setItems([]); load(); }, [status]);

  const decide = async (r, decision, ownerPhone) => {
    setBusyId(r.id);
    try {
      await reviewContactRequest(r.id, decision, ownerPhone);
      setItems((list) => list.filter((x) => x.id !== r.id));
      onChanged?.();
    } catch (e) { Alert.alert("Error", e.message); }
    finally { setBusyId(null); }
  };
  const share = (r) => {
    const phone = (numbers[r.id] ?? r.property?.owner?.phone ?? "").trim();
    if (!isValidPhone(phone)) return Alert.alert("Owner number needed", "Enter a valid mobile number for the owner.");
    Alert.alert("Share owner number?", `${phone} will be visible to ${r.requester_name || r.requester_phone}.`,
      [{ text: "Cancel", style: "cancel" }, { text: "Share", onPress: () => decide(r, "shared", phone) }]);
  };

  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}>
      <Text style={styles.heading}>Owner number requests</Text>
      <View style={styles.row}>
        {STATUSES.map((s) => (
          <TouchableOpacity key={s} style={[styles.chip, status === s && styles.chipActive]} onPress={() => setStatus(s)}>
            <Text style={[styles.chipText, status === s && styles.chipTextActive]}>{s.toUpperCase()}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {!loading && !items.length ? <Text style={styles.muted}>No {status} requests.</Text> : null}
      {items.map((r) => (
        <View key={r.id} style={styles.card}>
          <Text style={styles.title}>{r.property?.title}</Text>
          <Text style={styles.muted}>{r.property?.location_text}</Text>
          <Text style={styles.facts}>Requested by {r.requester_name || "Unknown"}  •  {r.requester_phone}</Text>
          <Text style={styles.muted}>{new Date(r.created_at).toLocaleString("en-IN")}</Text>
          <View style={styles.row}>
            <TouchableOpacity style={styles.reject} onPress={() => open(`tel:${r.requester_phone}`)}>
              <Text style={styles.chipText}>CALL USER</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.reject} onPress={() => open(`https://wa.me/${whatsappNumber(r.requester_phone)}`)}>
              <Text style={styles.chipText}>WHATSAPP USER</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.facts}>Owner: {r.property?.owner?.full_name || "Unknown"}</Text>
          {status === "shared" ? <Text style={styles.facts}>Shared number: {r.owner_phone}</Text> : (
            <TextInput style={styles.input} placeholder="Owner mobile number" keyboardType="phone-pad"
              value={numbers[r.id] ?? r.property?.owner?.phone ?? ""}
              onChangeText={(v) => setNumbers((n) => ({ ...n, [r.id]: v }))} />
          )}
          <View style={styles.row}>
            {status !== "shared" ? (
              <TouchableOpacity style={styles.approve} disabled={busyId === r.id} onPress={() => share(r)}>
                <Text style={styles.approveText}>SHARE NUMBER</Text>
              </TouchableOpacity>
            ) : null}
            {status !== "rejected" ? (
              <TouchableOpacity style={styles.reject} disabled={busyId === r.id} onPress={() => decide(r, "rejected")}>
                <Text style={styles.rejectText}>{status === "shared" ? "WITHDRAW" : "DECLINE"}</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}
