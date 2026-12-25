import React, { useEffect, useState } from "react";
import { Alert, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { getEnquiries, shareOwnerContact, updateEnquiryStatus } from "../services/sslrApi";
import { label, open } from "./shared";
import Chips from "../components/Chips";
import styles from "./listingStyles";

const STATUSES = ["new", "contacted", "site_visit_scheduled", "site_visited", "negotiation", "deal_closed_admin_verified", "not_interested", "no_response"];
const money = (n) => (n ? "₹" + Number(n).toLocaleString("en-IN") : "Price on request");

export default function AdminEnquiries() {
  const [items, setItems] = useState(null);
  const [tab, setTab] = useState("pending");
  const list = (items || []).filter((e) => Boolean(e.approved_at) === (tab === "approved"));
  const fail = (e) => Alert.alert("Error", e.message);
  const load = () => getEnquiries().then(setItems).catch((e) => { setItems([]); fail(e); });
  useEffect(() => { load(); }, []);
  const share = (e) => shareOwnerContact(e.property_id, e.customer_id)
    .then(() => { load(); Alert.alert("Approved", `${e.customer?.full_name || "The customer"} can now see the owner's phone and email.`); }).catch(fail);

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={styles.heading}>Enquiries</Text>
      <TouchableOpacity onPress={load}><Text style={styles.facts}>↻  Refresh</Text></TouchableOpacity>
      <Chips options={["pending", "approved"]} value={tab} onPick={setTab} />
      {items && !list.length ? <Text style={styles.muted}>No {tab} enquiries.</Text> : null}
      {list.map((e) => (
        <View key={e.id} style={styles.card}>
          <Text style={styles.status}>{label(e.status)}</Text>
          <Text style={styles.title}>{e.property?.title}  •  {money(e.property?.price)}</Text>
          <TouchableOpacity onPress={() => open(`tel:${e.customer?.phone}`)}>
            <Text style={styles.facts}>Enquired by {e.customer?.full_name || "Unknown"}  •  {e.customer?.phone || "No number"}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => open(`tel:${e.property?.owner?.phone}`)}>
            <Text style={styles.facts}>Owner {e.property?.owner?.full_name || "Unknown"}  •  {e.property?.owner?.phone || "No number"}</Text>
          </TouchableOpacity>
          <Text style={styles.muted}>{new Date(e.created_at).toLocaleString("en-IN")}</Text>
          {tab === "pending" ? <TouchableOpacity style={styles.approve} onPress={() => share(e)}><Text style={styles.approveText}>APPROVE AND SHARE OWNER CONTACT</Text></TouchableOpacity> : null}
          <View style={[styles.row, { flexWrap: "wrap" }]}>
            {STATUSES.filter((s) => s !== e.status).map((s) => (
              <TouchableOpacity key={s} style={styles.chip} onPress={() => updateEnquiryStatus(e.id, s).then(load).catch(fail)}>
                <Text style={styles.chipText}>{label(s)}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}
