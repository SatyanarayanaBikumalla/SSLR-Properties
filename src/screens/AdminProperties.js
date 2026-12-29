import React, { useEffect, useState } from "react";
import { ScrollView, Text, TextInput, TouchableOpacity, View } from "react-native";
import { getAdminPropertyContacts } from "../services/propertyImages";
import { label, open } from "./shared";
import EditProperty from "../components/EditProperty";
import DangerActions from "../components/DangerActions";
import { setSold, getListingStatuses } from "../services/sslrApi";
import styles from "./listingStyles";

export default function AdminProperties() {
  const [items, setItems] = useState(null);
  const [editing, setEditing] = useState(null);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [sale, setSale] = useState({});
  const loadSale = () => getListingStatuses().then(setSale).catch((e) => setError(e.message));
  useEffect(() => { loadSale(); }, []);
  const load = () => getAdminPropertyContacts().then(setItems).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);
  const q = query.trim().toLowerCase();
  const list = (items || []).filter((p) => [p.title, p.location_text, p.owner_name, p.owner_phone].join(" ").toLowerCase().includes(q));
  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <Text style={styles.heading}>All properties</Text>
      <TextInput placeholderTextColor="#7A857F" style={styles.input} placeholder="Search property, place, owner or number" value={query} onChangeText={setQuery} />
      {error ? <Text style={styles.reason}>{error}</Text> : null}
      {list.map((p) => (
        <View key={p.id} style={styles.card}>
          <Text style={styles.status}>{label(p.approval_status)}</Text>
          <Text style={styles.title}>{p.title}</Text>
          <Text style={styles.muted}>{p.location_text}</Text>
          <TouchableOpacity onPress={() => open(`tel:${p.owner_phone}`)}><Text style={styles.facts}>{p.owner_name}  •  {p.owner_phone || "No number"}</Text></TouchableOpacity>
          <TouchableOpacity onPress={() => open(`mailto:${p.owner_email}`)}><Text style={styles.facts}>{p.owner_email}</Text></TouchableOpacity>
          <TouchableOpacity style={styles.chip} onPress={() => setEditing(p.id)}><Text style={styles.chipText}>✎ EDIT</Text></TouchableOpacity>
          {sale[p.id] ? (
            <View style={styles.row}>
              {[["IS AVAILABLE", false], ["SOLD", true]].map(([text, sold]) => {
                const isSold = ["sold", "rented", "completed"].includes(sale[p.id]);
                const rent = ["for_rent", "rented"].includes(sale[p.id]);
                const next = sold ? (rent ? "rented" : "sold") : rent ? "for_rent" : "for_sale";
                return (
                  <TouchableOpacity key={text} accessibilityRole="checkbox" accessibilityState={{ checked: isSold === sold }} style={styles.chip} disabled={isSold === sold}
                    onPress={() => setSold(p.id, next).then(loadSale).catch((e) => setError(e.message))}>
                    <Text style={styles.chipText}>{isSold === sold ? "☑" : "☐"} {text}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : null}
          <DangerActions property={p} onChanged={load} />
        </View>
      ))}
      {editing ? <EditProperty propertyId={editing} isAdmin onClose={(changed) => { setEditing(null); if (changed) load(); }} /> : null}
    </ScrollView>
  );
}
