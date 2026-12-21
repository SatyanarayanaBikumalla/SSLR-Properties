import React, { useState } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import AdminPage from "./AdminPage";
import AdminContactRequests from "./AdminContactRequests";
import AdminLocationRequests from "./AdminLocationRequests";
import AdminEnquiries from "./AdminEnquiries";
import AdminProperties from "./AdminProperties";
import styles from "./listingStyles";

export default function AdminDashboard({ onChanged }) {
  const [section, setSection] = useState("listings");
  const sections = [
    ["listings", "APPROVALS"], ["requests", "NUMBERS"], ["locations", "LOCATIONS"], ["enquiries", "ENQUIRIES"], ["all", "ALL PROPERTIES"],
  ];
  return (
    <View style={{ flex: 1 }}>
      <View style={[styles.row, { paddingHorizontal: 17, flexWrap: "wrap" }]}>
        {sections.map(([id, label]) => (
          <TouchableOpacity key={id} style={[styles.chip, section === id && styles.chipActive]} onPress={() => setSection(id)}>
            <Text style={[styles.chipText, section === id && styles.chipTextActive]}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {section === "listings" ? <AdminPage /> : null}
      {section === "requests" ? <AdminContactRequests onChanged={onChanged} /> : null}
      {section === "locations" ? <AdminLocationRequests onChanged={onChanged} /> : null}
      {section === "enquiries" ? <AdminEnquiries /> : null}
      {section === "all" ? <AdminProperties /> : null}
    </View>
  );
}
