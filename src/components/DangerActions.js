import React, { useState } from "react";
import { Alert, Text, TextInput, TouchableOpacity, View } from "react-native";
import { blockUser } from "../services/sslrApi";
import { deleteListing } from "../services/propertyImages";
import shared from "../screens/listingStyles";

// Admin only: delete a listing, or block its owner for fraud (rejects all their listings).
export default function DangerActions({ property, onChanged }) {
  const [reason, setReason] = useState("");
  const [asking, setAsking] = useState(false);
  const fail = (e) => Alert.alert("Error", e.message);
  const remove = () => Alert.alert("Delete permanently?", `${property.title}\nIts photos, enquiries and requests are deleted too.`,
    [{ text: "Cancel", style: "cancel" }, { text: "Delete", style: "destructive", onPress: () => deleteListing(property.id).then(onChanged).catch(fail) }]);
  const block = () => {
    if (reason.trim().length < 3) return Alert.alert("Reason needed", "Write why this owner is being blocked.");
    Alert.alert("Block this owner?", "Their account is blocked, all their listings are rejected, and their number cannot be used to register again.",
      [{ text: "Cancel", style: "cancel" }, { text: "Block", style: "destructive", onPress: () => blockUser(property.owner_id, reason).then(() => { setAsking(false); setReason(""); onChanged(); }).catch(fail) }]);
  };
  return (
    <View>
      <View style={shared.row}>
        <TouchableOpacity style={shared.reject} onPress={remove}><Text style={shared.rejectText}>DELETE</Text></TouchableOpacity>
        <TouchableOpacity style={shared.reject} onPress={() => setAsking(!asking)}><Text style={shared.rejectText}>BLOCK OWNER (FRAUD)</Text></TouchableOpacity>
      </View>
      {asking ? (
        <View>
          <TextInput placeholderTextColor="#7A857F" style={shared.input} placeholder="Reason for blocking" value={reason} onChangeText={setReason} />
          <TouchableOpacity style={shared.reject} onPress={block}><Text style={shared.rejectText}>CONFIRM BLOCK</Text></TouchableOpacity>
        </View>
      ) : null}
    </View>
  );
}
