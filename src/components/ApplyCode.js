import React, { useState } from "react";
import { Alert, Text, TextInput, TouchableOpacity, View } from "react-native";
import { applyPromoCode } from "../services/sslrApi";
import shared from "../screens/listingStyles";

export default function ApplyCode({ propertyId, signedIn, onNeedLogin }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const apply = async () => {
    if (!signedIn) return onNeedLogin();
    if (!code.trim()) return Alert.alert("Enter a code", "Type your promo code first.");
    setBusy(true);
    try {
      const percent = await applyPromoCode(code, propertyId);
      setCode("");
      Alert.alert("Code applied", `${percent}% discount will be applied on the final amount. Admin confirms it when the deal is done.`);
    } catch (e) { Alert.alert("Code not applied", e.message); }
    finally { setBusy(false); }
  };
  return (
    <View>
      <TextInput style={shared.input} placeholder="Promo code" autoCapitalize="characters" value={code} onChangeText={setCode} />
      <TouchableOpacity style={shared.chip} disabled={busy} onPress={apply}><Text style={shared.chipText}>{busy ? "CHECKING…" : "APPLY CODE"}</Text></TouchableOpacity>
    </View>
  );
}
