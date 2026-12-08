import React, { useState } from "react";
import {
  Alert, Image, Linking, ScrollView, Share, StatusBar, StyleSheet,
  Text, TextInput, TouchableOpacity, View
} from "react-native";

const BRAND = "#123B32";
const ACCENT = "#C99A45";

// Replace these sample contact details before publishing.
const CONTACT_PHONE = "919704385122"; // SSLR Properties WhatsApp/call number
const CONTACT_EMAIL = "your-email@example.com"; // Replace with business email

export default function App() {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");

  const projectText =
    "SUPRABATHAM APARTMENTS by SSLR Properties\n" +
    "Plot area: 333 sq. yards | East-facing site\n" +
    "4 floors | East- and West-facing flats\n" +
    "Flat area: 1,170 sq. ft.\n" +
    "Contact SSLR Properties for details and a site visit.";

  const shareProject = async () => {
    try {
      await Share.share({ message: projectText });
    } catch (e) {
      Alert.alert("Sharing unavailable", "Please try again.");
    }
  };

  const submitEnquiry = () => {
    if (!name.trim() || !phone.trim()) {
      Alert.alert("Details required", "Please enter your name and phone number.");
      return;
    }
    const text = `New enquiry - SUPRABATHAM APARTMENTS\nName: ${name}\nPhone: ${phone}\nMessage: ${message || "Please contact me with project details."}`;
    const url = `https://wa.me/${CONTACT_PHONE}?text=${encodeURIComponent(text)}`;
    Linking.openURL(url).catch(() =>
      Alert.alert("Unable to open WhatsApp", "Please check that WhatsApp is installed and the contact number is configured.")
    );
  };

  const callNow = () => {
    Linking.openURL(`tel:+${CONTACT_PHONE}`).catch(() =>
      Alert.alert("Call unavailable", "Please configure the contact number.")
    );
  };

  const emailUs = () => {
    Linking.openURL(`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Enquiry for Suprabatham Apartments")}`)
      .catch(() => Alert.alert("Email unavailable", "Please configure the contact email."));
  };

  return (
    <View style={styles.screen}>
      <StatusBar barStyle="light-content" backgroundColor={BRAND} />
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.brand}>SSLR PROPERTIES</Text>
          <Text style={styles.tagline}>A place to call your own</Text>
        </View>

        <View style={styles.hero}>
          <Text style={styles.eyebrow}>PRESENTING</Text>
          <Text style={styles.heroTitle}>SUPRABATHAM APARTMENTS</Text>
          <Text style={styles.heroSub}>Thoughtfully planned homes for better living</Text>
          <View style={styles.heroRule} />
          <Text style={styles.heroFact}>333 SQ. YARDS  •  EAST FACING</Text>
        </View>

        <View style={styles.content}>
          <Text style={styles.sectionLabel}>THE PROJECT</Text>
          <Text style={styles.heading}>Welcome to Suprabatham Apartments</Text>
          <Text style={styles.body}>
            Discover Suprabatham Apartments, a residential project presented by SSLR Properties.
            Located at Surya Vamshi Colony, Hayath Nagar. Explore the project details and
            contact our team to enquire about availability and arrange a visit.
          </Text>


          <Text style={styles.sectionLabel}>PROJECT GALLERY</Text>
          <Text style={styles.heading}>Explore Suprabatham</Text>
          <Text style={styles.body}>
            Visual concepts of the proposed four-floor apartment building. Images are
            illustrative and may differ from the final approved construction.
          </Text>
          <View style={styles.galleryCard}>
            <Image
              source={require("./assets/suprabatham-building.png")}
              style={styles.galleryImage}
              resizeMode="contain"
              accessibilityLabel="Conceptual 3D exterior view of Suprabatham Apartments"
            />
            <Text style={styles.galleryCaption}>3D BUILDING CONCEPT</Text>
          </View>
          <View style={styles.galleryCard}>
            <Image
              source={require("./assets/suprabatham-poster.png")}
              style={styles.galleryImage}
              resizeMode="contain"
              accessibilityLabel="Suprabatham Apartments promotional project poster"
            />
            <Text style={styles.galleryCaption}>PROJECT PROMOTIONAL DESIGN</Text>
          </View>

          <View style={styles.stats}>
            <View style={styles.stat}>
              <Text style={styles.statNumber}>333</Text>
              <Text style={styles.statLabel}>SQ. YARDS</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.stat}>
              <Text style={styles.statNumber}>4</Text>
              <Text style={styles.statLabel}>FLOORS</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.stat}>
              <Text style={styles.statNumber}>1,170</Text>
              <Text style={styles.statLabel}>SQ. FT. FLAT</Text>
            </View>
          </View>

          <Text style={styles.sectionLabel}>PROJECT HIGHLIGHTS</Text>
          <View style={styles.highlight}>
            <Text style={styles.highlightIcon}>E</Text>
            <View style={styles.highlightText}>
              <Text style={styles.highlightTitle}>East-facing site</Text>
              <Text style={styles.highlightBody}>East-facing site area of 333 square yards</Text>
            </View>
          </View>
          <View style={styles.highlight}>
            <Text style={styles.highlightIcon}>4F</Text>
            <View style={styles.highlightText}>
              <Text style={styles.highlightTitle}>Four-floor building</Text>
              <Text style={styles.highlightBody}>Residential building planned across 4 floors</Text>
            </View>
          </View>
          <View style={styles.highlight}>
            <Text style={styles.highlightIcon}>EW</Text>
            <View style={styles.highlightText}>
              <Text style={styles.highlightTitle}>East and West-facing flats</Text>
              <Text style={styles.highlightBody}>Flat area: 1,170 square feet</Text>
            </View>
          </View>

          <View style={styles.enquiryCard}>
            <Text style={styles.sectionLabel}>GET IN TOUCH</Text>
            <Text style={styles.heading}>Enquire about Suprabatham Apartments</Text>
            <Text style={styles.body}>Leave your details and our team can get in touch with you.</Text>
            <TextInput style={styles.input} placeholder="Your name *" value={name} onChangeText={setName} />
            <TextInput style={styles.input} placeholder="Mobile number *" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
            <TextInput style={[styles.input, styles.messageInput]} placeholder="Your message (optional)" value={message} onChangeText={setMessage} multiline />
            <TouchableOpacity style={styles.primaryButton} onPress={submitEnquiry}>
              <Text style={styles.primaryButtonText}>SEND ENQUIRY ON WHATSAPP</Text>
            </TouchableOpacity>
            <Text style={styles.smallNote}>Your WhatsApp app will open with your enquiry ready to send.</Text>
          </View>

          <Text style={styles.sectionLabel}>CONNECT WITH US</Text>
          <View style={styles.actionRow}>
            <TouchableOpacity style={styles.actionButton} onPress={callNow}>
              <Text style={styles.actionText}>CALL US</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionButton} onPress={shareProject}>
              <Text style={styles.actionText}>SHARE PROJECT</Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity style={styles.emailButton} onPress={emailUs}>
            <Text style={styles.emailText}>EMAIL SSLR PROPERTIES</Text>
          </TouchableOpacity>
          <View style={styles.disclaimerCard}>
            <Text style={styles.disclaimerTitle}>IMPORTANT DISCLAIMER</Text>
            <Text style={styles.disclaimer}>
              This app is provided for general information and convenience only. SSLR
              Properties does not guarantee that the app will be uninterrupted, secure,
              accurate, complete or free from errors, bugs or technical issues. Users must
              independently verify all project details, measurements, flat specifications,
              approvals, legal documents, pricing and availability directly with SSLR
              Properties and the relevant authorities before relying on the information,
              making a payment or taking any property-related decision. To the fullest extent
              permitted by applicable law, SSLR Properties shall not be responsible for losses,
              claims or damages arising from app errors, omissions, technical problems,
              service interruptions or reliance on unverified information. Please verify
              everything carefully and proceed at your own discretion.
            </Text>
          </View>
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerBrand}>SSLR PROPERTIES</Text>
          <Text style={styles.footerText}>SUPRABATHAM APARTMENTS • Residential Project</Text>
          <Text style={styles.footerText}>Surya Vamshi Colony, Hayath Nagar</Text>
          <Text style={styles.footerText}>Call / WhatsApp: +91 97043 85122</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F7F5F0" },
  header: { backgroundColor: BRAND, paddingTop: 22, paddingBottom: 20, paddingHorizontal: 22 },
  brand: { color: "#FFFFFF", fontSize: 21, fontWeight: "800", letterSpacing: 2 },
  tagline: { color: "#D9D7C9", marginTop: 5, letterSpacing: 1, fontSize: 11 },
  hero: { backgroundColor: "#1D5145", paddingHorizontal: 24, paddingVertical: 42 },
  eyebrow: { color: ACCENT, letterSpacing: 3, fontSize: 11, fontWeight: "700" },
  heroTitle: { color: "#FFFFFF", fontSize: 34, fontWeight: "900", letterSpacing: 1, marginTop: 10 },
  heroSub: { color: "#E6E9E3", fontSize: 14, marginTop: 10, lineHeight: 21 },
  heroRule: { height: 2, width: 48, backgroundColor: ACCENT, marginVertical: 22 },
  heroFact: { color: "#FFFFFF", fontSize: 11, fontWeight: "700", letterSpacing: 1 },
  content: { padding: 20 },
  sectionLabel: { color: "#A57A30", fontSize: 10, fontWeight: "800", letterSpacing: 2, marginTop: 15 },
  heading: { color: "#183B32", fontSize: 23, fontWeight: "800", marginTop: 8 },
  body: { color: "#66716B", fontSize: 14, lineHeight: 22, marginTop: 9 },
  galleryCard: { backgroundColor: "#FFFFFF", borderRadius: 14, padding: 10, marginTop: 14, overflow: "hidden" },
  galleryImage: { width: "100%", height: 245, backgroundColor: "#F4F3EF", borderRadius: 9 },
  galleryCaption: { color: "#7B6A4B", fontSize: 10, fontWeight: "800", letterSpacing: 1, marginTop: 10, marginBottom: 3, textAlign: "center" },
  stats: { backgroundColor: "#FFFFFF", borderRadius: 14, paddingVertical: 20, paddingHorizontal: 8, marginVertical: 24, flexDirection: "row", alignItems: "center", justifyContent: "space-around" },
  stat: { alignItems: "center", flex: 1 },
  statNumber: { color: BRAND, fontSize: 22, fontWeight: "800" },
  statLabel: { color: "#78827B", fontSize: 9, fontWeight: "700", marginTop: 5, letterSpacing: 0.6 },
  statDivider: { width: 1, height: 35, backgroundColor: "#E8E6DF" },
  highlight: { flexDirection: "row", alignItems: "center", backgroundColor: "#FFFFFF", padding: 15, borderRadius: 12, marginTop: 10 },
  highlightIcon: { width: 43, height: 43, borderRadius: 22, overflow: "hidden", textAlign: "center", textAlignVertical: "center", color: BRAND, backgroundColor: "#E9EFEA", fontWeight: "800", fontSize: 13 },
  highlightText: { marginLeft: 13, flex: 1 },
  highlightTitle: { color: "#203D34", fontSize: 14, fontWeight: "700" },
  highlightBody: { color: "#778079", fontSize: 12, marginTop: 4 },
  enquiryCard: { backgroundColor: "#FFFFFF", borderRadius: 16, padding: 18, marginTop: 28, marginBottom: 25 },
  input: { borderWidth: 1, borderColor: "#E5E7E1", borderRadius: 9, paddingHorizontal: 13, paddingVertical: 12, marginTop: 12, color: "#243C33", fontSize: 14, backgroundColor: "#FCFCFA" },
  messageInput: { minHeight: 85, textAlignVertical: "top" },
  primaryButton: { backgroundColor: BRAND, padding: 16, borderRadius: 9, alignItems: "center", marginTop: 15 },
  primaryButtonText: { color: "#FFFFFF", fontWeight: "800", fontSize: 12, letterSpacing: 0.6 },
  smallNote: { color: "#89918B", fontSize: 10, marginTop: 9, lineHeight: 15 },
  actionRow: { flexDirection: "row", gap: 10, marginTop: 14 },
  actionButton: { backgroundColor: "#E8EEE8", borderRadius: 9, padding: 15, flex: 1, alignItems: "center" },
  actionText: { color: BRAND, fontWeight: "800", fontSize: 11 },
  emailButton: { padding: 15, alignItems: "center", borderWidth: 1, borderColor: "#D7DDD5", borderRadius: 9, marginTop: 10 },
  emailText: { color: BRAND, fontWeight: "700", fontSize: 11 },
  disclaimerCard: { backgroundColor: "#F0EEE8", borderWidth: 1, borderColor: "#DDD8CC", borderRadius: 10, padding: 14, marginTop: 22 },
  disclaimerTitle: { color: "#6E5124", fontSize: 11, fontWeight: "800", letterSpacing: 1, marginBottom: 7 },
  disclaimer: { color: "#73766F", fontSize: 10, lineHeight: 16 },
  footer: { backgroundColor: BRAND, padding: 24, alignItems: "center", marginTop: 10 },
  footerBrand: { color: "#FFFFFF", fontWeight: "800", letterSpacing: 2, fontSize: 15 },
  footerText: { color: "#D6DED8", fontSize: 11, marginTop: 7 }
});