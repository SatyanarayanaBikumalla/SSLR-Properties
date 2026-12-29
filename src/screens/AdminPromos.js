import React, { useEffect, useState } from "react";
import { Alert, ScrollView, Text, TextInput, TouchableOpacity, View } from "react-native";
import { completeRedemption, createPromoCode, getPromoCodes, getRedemptions, setPromoActive } from "../services/sslrApi";
import styles from "./listingStyles";

const money = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");

export default function AdminPromos() {
  const [codes, setCodes] = useState([]);
  const [redemptions, setRedemptions] = useState([]);
  const [form, setForm] = useState({ code: "", discount: "", commission: "" });
  const [amounts, setAmounts] = useState({});
  const fail = (e) => Alert.alert("Error", e.message);
  const load = () => Promise.all([getPromoCodes(), getRedemptions()]).then(([c, r]) => { setCodes(c); setRedemptions(r); }).catch(fail);
  useEffect(() => { load(); }, []);

  const create = () => {
    const discount = Number(form.discount), commission = Number(form.commission);
    if (form.code.trim().length < 3 || !(discount >= 0 && discount <= 100) || !(commission >= 0 && commission <= 100) || form.discount === "" || form.commission === "")
      return Alert.alert("Check details", "Code needs 3+ letters; discount and commission are percentages from 0 to 100.");
    createPromoCode({ code: form.code, discount, commission }).then(() => { setForm({ code: "", discount: "", commission: "" }); load(); }).catch(fail);
  };
  const complete = (r) => {
    const amount = Number((amounts[r.id] || "").replace(/[,\s₹]/g, ""));
    if (!(amount > 0)) return Alert.alert("Amount needed", "Enter the final deal amount.");
    completeRedemption(r.id, amount).then(load).catch(fail);
  };

  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <Text style={styles.heading}>Promo codes</Text>
      <TextInput placeholderTextColor="#7A857F" style={styles.input} placeholder="New code, e.g. WELCOME10" autoCapitalize="characters" value={form.code} onChangeText={(v) => setForm((f) => ({ ...f, code: v }))} />
      <TextInput placeholderTextColor="#7A857F" style={styles.input} placeholder="Customer discount %" keyboardType="numeric" value={form.discount} onChangeText={(v) => setForm((f) => ({ ...f, discount: v }))} />
      <TextInput placeholderTextColor="#7A857F" style={styles.input} placeholder="Admin commission %" keyboardType="numeric" value={form.commission} onChangeText={(v) => setForm((f) => ({ ...f, commission: v }))} />
      <TouchableOpacity style={styles.approve} onPress={create}><Text style={styles.approveText}>CREATE CODE</Text></TouchableOpacity>
      {codes.map((c) => (
        <View key={c.code} style={styles.card}>
          <Text style={styles.title}>{c.code}  •  {c.discount_percent}% off  •  {c.commission_percent}% commission</Text>
          <TouchableOpacity style={styles.chip} onPress={() => setPromoActive(c.code, !c.is_active).then(load).catch(fail)}>
            <Text style={styles.chipText}>{c.is_active ? "ACTIVE (tap to stop)" : "STOPPED (tap to start)"}</Text>
          </TouchableOpacity>
        </View>
      ))}
      <Text style={[styles.heading, { marginTop: 22 }]}>Code usage</Text>
      {!redemptions.length ? <Text style={styles.muted}>No code has been used yet.</Text> : null}
      {redemptions.map((r) => (
        <View key={r.id} style={styles.card}>
          <Text style={styles.status}>{r.code}  •  {r.status.toUpperCase()}</Text>
          <Text style={styles.title}>{r.property?.title}</Text>
          <Text style={styles.facts}>{r.customer?.full_name}  •  {r.customer?.phone}</Text>
          {r.status === "completed" ? (
            <Text style={styles.facts}>Deal {money(r.deal_amount)}  •  Discount {money(r.discount_amount)}  •  Your commission {money(r.commission_amount)}</Text>
          ) : (
            <View>
              <TextInput placeholderTextColor="#7A857F" style={styles.input} placeholder="Final deal amount in ₹" keyboardType="numeric" value={amounts[r.id] || ""} onChangeText={(v) => setAmounts((a) => ({ ...a, [r.id]: v }))} />
              <TouchableOpacity style={styles.approve} onPress={() => complete(r)}><Text style={styles.approveText}>COMPLETE DEAL</Text></TouchableOpacity>
            </View>
          )}
        </View>
      ))}
    </ScrollView>
  );
}
