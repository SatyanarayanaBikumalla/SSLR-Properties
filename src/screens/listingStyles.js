import { StyleSheet } from "react-native";

import { SERVICE_CATEGORIES } from "../config/sectors";

export const listingFacts = (p) => [
  String(p.category || "").replace(/_/g, " "),
  SERVICE_CATEGORIES.includes(p.category) ? null : p.listing_status === "for_rent" ? "for rent" : "for sale",
  p.price ? "₹" + Number(p.price).toLocaleString("en-IN") : "Price on request",
  p.area_sqft ? p.area_sqft + " sq. ft." : null,
  p.bedrooms ? p.bedrooms + " BHK" : null,
].filter(Boolean).join("  •  ");

export default StyleSheet.create({
  page: { padding: 17, paddingBottom: 25 },
  heading: { color: "#183B32", fontSize: 21, fontWeight: "800" },
  row: { flexDirection: "row", gap: 9, marginTop: 10 },
  chip: { borderWidth: 1, borderColor: "#D9DED7", borderRadius: 20, paddingVertical: 8, paddingHorizontal: 12, backgroundColor: "#FFFFFF" },
  chipActive: { backgroundColor: "#123B32", borderColor: "#123B32" },
  chipText: { color: "#123B32", fontSize: 10, fontWeight: "700" },
  chipTextActive: { color: "#FFFFFF" },
  card: { backgroundColor: "#FFFFFF", borderRadius: 14, padding: 14, marginTop: 12, borderWidth: 1, borderColor: "#E8E7E0" },
  status: { color: "#A57A30", fontSize: 9, fontWeight: "800", letterSpacing: 1 },
  title: { color: "#123B32", fontSize: 17, fontWeight: "800", marginTop: 4 },
  muted: { color: "#778079", fontSize: 12, marginTop: 6, lineHeight: 17 },
  facts: { color: "#52645B", fontSize: 11, marginTop: 8 },
  reason: { color: "#9B2C2C", fontSize: 12, marginTop: 8 },
  input: { borderWidth: 1, borderColor: "#E2E5DE", borderRadius: 9, padding: 10, marginTop: 10, color: "#243C33", fontSize: 13 },
  approve: { flex: 1, alignItems: "center", backgroundColor: "#123B32", borderRadius: 9, padding: 13 },
  approveText: { color: "#FFFFFF", fontWeight: "800", fontSize: 11 },
  reject: { flex: 1, alignItems: "center", borderWidth: 1, borderColor: "#9B2C2C", borderRadius: 9, padding: 13 },
  rejectText: { color: "#9B2C2C", fontWeight: "800", fontSize: 11 },
});
