import React, { useState } from "react";
import { Alert, Text, TextInput, TouchableOpacity, View } from "react-native";
import { sendFeedback } from "../services/sslrApi";
import Chips from "./Chips";
import shared from "../screens/listingStyles";

export default function FeedbackForm() {
  const [rating, setRating] = useState("5");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (!message.trim()) return Alert.alert("Feedback needed", "Please write a few words.");
    setBusy(true);
    try {
      await sendFeedback(Number(rating), message.trim());
      setMessage("");
      Alert.alert("Thank you", "Your feedback was sent to SSLR.");
    } catch (e) { Alert.alert("Error", e.message); }
    finally { setBusy(false); }
  };
  return (
    <View>
      <Text style={[shared.heading, { marginTop: 22 }]}>Send feedback</Text>
      <Chips options={["1", "2", "3", "4", "5"]} value={rating} onPick={setRating} />
      <TextInput placeholderTextColor="#7A857F" style={shared.input} placeholder="Tell us about your experience" multiline value={message} onChangeText={setMessage} maxLength={1000} />
      <TouchableOpacity style={shared.approve} disabled={busy} onPress={submit}><Text style={shared.approveText}>{busy ? "SENDING…" : "SEND FEEDBACK"}</Text></TouchableOpacity>
    </View>
  );
}
