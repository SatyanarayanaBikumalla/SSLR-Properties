import { Alert, Linking } from "react-native";

export const open = (url) => Linking.openURL(url).catch(() => Alert.alert("Unable to open", url));
export const mapUrl = (r) => `https://www.google.com/maps/search/?api=1&query=${r.exact_latitude},${r.exact_longitude}`;
export const label = (s) => String(s).replace(/_/g, " ").toUpperCase();
// Opens Google Maps on the listing's area. Exact coordinates stay admin-controlled.
export const mapSearchUrl = (p) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.location_text || "")}`;
