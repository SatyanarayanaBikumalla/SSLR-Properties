import React, { useEffect, useState } from "react";
import { Alert, Text, TextInput, TouchableOpacity, View } from "react-native";
import { applyPromoCode, getMyRedemptionFor } from "../services/sslrApi";
import { open } from "../screens/shared";
import shared from "../screens/listingStyles";

const applied = (r) => r.status === "completed"
  ? `✔ Code ${r.code} used. You saved ₹${Number(r.discount_amount).toLocaleString("en-IN")}.`
  : `✔ Code ${r.code} applied: you get ${r.discount_percent}% discount on the final amount.`;

export default function ApplyCode({ propertyId, signedIn, onNeedLogin, adminPhone }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  useEffect(() => {
    setDone(null);
    if (signedIn) getMyRedemptionFor(propertyId).then(setDone).catch(() => {});
  }, [propertyId, signedIn]);

  const apply = async () => {
    if (!signedIn) return onNeedLogin();
    if (!code.trim()) return Alert.alert("Enter a code", "Type your promo code first.");
    setBusy(true);
    try {
      const percent = await applyPromoCode(code, propertyId);
      setDone({ code: code.trim().toUpperCase(), discount_percent: percent, status: "applied" });
      setCode("");
    } catch (e) { Alert.alert("Code not applied", e.message); }
    finally { setBusy(false); }
  };
  const askAdmin = () => open(`https://wa.me/${adminPhone}?text=${encodeURIComponent("Hello SSLR Properties, please share a promo code for a discount.")}`);

  return (
    <View>
      {done ? <Text style={[shared.title, { color: "#1E7B34" }]}>{applied(done)}</Text> : (
        <View>
          <Text style={shared.muted}>Have a promo code? Enter it to get a discount on this service.</Text>
          <TextInput placeholderTextColor="#7A857F" style={shared.input} placeholder="Promo code" autoCapitalize="characters" value={code} onChangeText={setCode} />
          <View style={shared.row}>
            <TouchableOpacity style={shared.chip} disabled={busy} onPress={apply}><Text style={shared.chipText}>{busy ? "CHECKING…" : "APPLY CODE"}</Text></TouchableOpacity>
            <TouchableOpacity style={shared.chip} onPress={askAdmin}><Text style={shared.chipText}>CONTACT ADMIN FOR PROMO CODE</Text></TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}
