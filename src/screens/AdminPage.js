import React, { useEffect, useRef, useState } from "react";
import { Alert, RefreshControl, ScrollView, Text, TextInput, TouchableOpacity, View } from "react-native";
import { getPropertiesForReview, reviewProperty } from "../services/sslrApi";
import Chips from "../components/Chips";
import PropertyPhotos from "../components/PropertyPhotos";
import EditProperty from "../components/EditProperty";
import DangerActions from "../components/DangerActions";
import styles, { listingFacts } from "./listingStyles";

const STATUSES = ["pending", "approved", "rejected"];

export default function AdminPage() {
  const [status, setStatus] = useState("pending");
  const [items, setItems] = useState([]);
  const [editing, setEditing] = useState(null);
  const [reasons, setReasons] = useState({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const latest = useRef(0);

  const load = async () => {
    const id = ++latest.current;
    setLoading(true);
    try {
      const data = await getPropertiesForReview(status);
      if (id === latest.current) setItems(data);
    } catch (e) {
      if (id === latest.current) Alert.alert("Error", e.message);
    } finally {
      if (id === latest.current) setLoading(false);
    }
  };
  useEffect(() => { setItems([]); load(); }, [status]);

  const decide = async (p, decision) => {
    setBusyId(p.id);
    try {
      await reviewProperty(p.id, decision, reasons[p.id]);
      setItems((list) => list.filter((x) => x.id !== p.id));
    } catch (e) { Alert.alert("Error", e.message); }
    finally { setBusyId(null); }
  };
  const confirm = (p, decision) => Alert.alert(
    decision === "approved" ? "Approve listing?" : "Reject listing?", p.title,
    [{ text: "Cancel", style: "cancel" }, { text: decision === "approved" ? "Approve" : "Reject", onPress: () => decide(p, decision) }]
  );

  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}>
      <Text style={styles.heading}>Property approvals</Text>
      <Chips options={STATUSES} value={status} onPick={setStatus} />
      {!loading && !items.length ? <Text style={styles.muted}>No {status} listings.</Text> : null}
      {items.map((p) => (
        <View key={p.id} style={styles.card}>
          <PropertyPhotos key={p.updated_at} propertyId={p.id} />
          <TouchableOpacity style={styles.chip} onPress={() => setEditing(p.id)}><Text style={styles.chipText}>✎ EDIT</Text></TouchableOpacity>
          <Text style={styles.title}>{p.title}</Text>
          <Text style={styles.muted}>{p.location_text}</Text>
          <Text style={styles.facts}>{listingFacts(p)}</Text>
          {p.description ? <Text style={styles.muted}>{p.description}</Text> : null}
          <Text style={styles.facts}>Posted by {p.owner?.full_name || "Unknown"}{p.owner?.phone ? "  •  " + p.owner.phone : ""}</Text>
          {p.rejection_reason ? <Text style={styles.reason}>Reason: {p.rejection_reason}</Text> : null}
          {status !== "rejected" ? (
            <TextInput placeholderTextColor="#7A857F" style={styles.input} placeholder="Rejection reason (optional)" value={reasons[p.id] || ""}
              onChangeText={(v) => setReasons((r) => ({ ...r, [p.id]: v }))} />
          ) : null}
          <View style={styles.row}>
            {status !== "approved" ? (
              <TouchableOpacity style={styles.approve} disabled={busyId === p.id} onPress={() => confirm(p, "approved")}>
                <Text style={styles.approveText}>APPROVE</Text>
              </TouchableOpacity>
            ) : null}
            {status !== "rejected" ? (
              <TouchableOpacity style={styles.reject} disabled={busyId === p.id} onPress={() => confirm(p, "rejected")}>
                <Text style={styles.rejectText}>REJECT</Text>
              </TouchableOpacity>
            ) : null}
          </View>
          <DangerActions property={p} onChanged={load} />
        </View>
      ))}
      {editing ? <EditProperty propertyId={editing} isAdmin onClose={(changed) => { setEditing(null); if (changed) load(); }} /> : null}
    </ScrollView>
  );
}
