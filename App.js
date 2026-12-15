import React, { useState } from "react";
import {
  Alert, Image, Linking, ScrollView, Share, StatusBar, StyleSheet,
  Text, TextInput, TouchableOpacity, View
} from "react-native";

const BRAND = "#123B32";
const ACCENT = "#C99A45";
const CONTACT_PHONE = "919704385122";
const CONTACT_EMAIL = "satyakdc@gmail.com";

const categories = [
  { title: "Independent Houses", subtitle: "Buy or rent a house", icon: "⌂" },
  { title: "Plots", subtitle: "Residential and open plots", icon: "▧" },
  { title: "Apartments", subtitle: "Flats and apartment projects", icon: "▥" },
  { title: "Commercial", subtitle: "Shops and office spaces", icon: "▤" },
];

function App() {
  const [tab, setTab] = useState("HOME");
  const [category, setCategory] = useState("Apartments");
  const [search, setSearch] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");

  const projectText =
    "SUPRABATHAM APARTMENTS by SSLR Properties\n" +
    "Plot area: 333 sq. yards | East-facing site\n" +
    "4 floors | East- and West-facing flats\n" +
    "Flat area: 1,170 sq. ft.\n" +
    "Location: Surya Vamshi Colony, Hayath Nagar\n" +
    "Contact SSLR Properties for details and a site visit.";

  const shareProject = async () => {
    try { await Share.share({ message: projectText }); }
    catch (e) { Alert.alert("Sharing unavailable", "Please try again."); }
  };

  const submitEnquiry = () => {
    if (!name.trim() || !phone.trim()) {
      Alert.alert("Details required", "Please enter your name and phone number.");
      return;
    }
    const text = `New enquiry - SUPRABATHAM APARTMENTS\nName: ${name}\nPhone: ${phone}\nMessage: ${message || "Please contact me with project details."}`;
    Linking.openURL(`https://wa.me/${CONTACT_PHONE}?text=${encodeURIComponent(text)}`)
      .catch(() => Alert.alert("Unable to open WhatsApp", "Please check WhatsApp and the contact number."));
  };

  const callNow = () => Linking.openURL(`tel:+${CONTACT_PHONE}`)
    .catch(() => Alert.alert("Call unavailable", "Please configure the contact number."));
  const emailUs = () => Linking.openURL(`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Enquiry for SSLR Properties")}`)
    .catch(() => Alert.alert("Email unavailable", "Please configure the contact email."));

  const goToProperty = (item) => {
    setCategory(item);
    setTab("PROPERTY");
  };

  const Header = () => (
    <View style={styles.header}>
      <Image source={require("./assets/sslr-logo.png")} style={styles.headerLogo} resizeMode="contain" />
      <Text style={styles.tagline}>Build Dreams.. Live Better...</Text>
    </View>
  );

  const SectionTitle = ({ label, title }) => (
    <View style={styles.sectionTitle}>
      <Text style={styles.sectionLabel}>{label}</Text>
      <Text style={styles.heading}>{title}</Text>
    </View>
  );

  const CategoryCard = ({ item }) => (
    <TouchableOpacity style={styles.categoryCard} onPress={() => goToProperty(item.title)}>
      <Text style={styles.categoryIcon}>{item.icon}</Text>
      <Text style={styles.categoryTitle}>{item.title}</Text>
      <Text style={styles.muted}>{item.subtitle}</Text>
    </TouchableOpacity>
  );

  const SuprabathamCard = () => (
    <TouchableOpacity style={styles.projectCard} onPress={() => setTab("SUPRABATHAM")}>
      <Image source={require("./assets/suprabatham-building.png")} style={styles.projectThumb} resizeMode="cover" />
      <View style={styles.projectInfo}>
        <Text style={styles.projectTag}>FEATURED APARTMENT PROJECT</Text>
        <Text style={styles.cardTitle}>Suprabatham Apartments</Text>
        <Text style={styles.muted}>Surya Vamshi Colony, Hayath Nagar</Text>
        <Text style={styles.projectFacts}>333 sq. yd.  •  4 floors  •  1,170 sq. ft.</Text>
        <Text style={styles.linkText}>View project details  ›</Text>
      </View>
    </TouchableOpacity>
  );

  const HomePage = () => (
    <ScrollView contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
      <View style={styles.hero}>
        <Text style={styles.eyebrow}>WELCOME TO SSLR PROPERTIES</Text>
        <Text style={styles.heroTitle}>Find a place to call your own.</Text>
        <Text style={styles.heroSub}>Search for a home, plot or apartment that suits your needs.</Text>
        <TouchableOpacity style={styles.searchBox} onPress={() => setTab("PROPERTY")}>
          <Text style={styles.searchHint}>⌕  Search by location, property or budget</Text>
        </TouchableOpacity>
      </View>
      <SectionTitle label="EXPLORE" title="Find properties by category" />
      <View style={styles.categoryGrid}>
        {categories.map((item) => <CategoryCard key={item.title} item={item} />)}
      </View>
      <SectionTitle label="FEATURED PROJECT" title="Recommended for you" />
      <SuprabathamCard />
      <SectionTitle label="OUR SERVICES" title="More than property search" />
      <View style={styles.quickLinks}>
        {["Property Services", "Packers & Movers", "Interiors"].map((x) => (
          <TouchableOpacity key={x} style={styles.quickLink} onPress={() => setTab(x === "Packers & Movers" ? "PACKERS" : x === "Interiors" ? "INTERIORS" : "SERVICES")}>
            <Text style={styles.quickLinkText}>{x}  ›</Text>
          </TouchableOpacity>
        ))}
      </View>
      <Text style={styles.disclaimerMini}>Verify property details, approvals, documents, pricing and availability independently before making a decision.</Text>
    </ScrollView>
  );

  const PropertyPage = () => (
    <ScrollView contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
      <SectionTitle label="PROPERTY SEARCH" title="Explore properties" />
      <TextInput style={styles.input} placeholder="Search by name, location or mobile" value={search} onChangeText={setSearch} />
      <View style={styles.filterRow}>
        {categories.map((item) => (
          <TouchableOpacity key={item.title} style={[styles.filterChip, category === item.title && styles.filterChipActive]} onPress={() => setCategory(item.title)}>
            <Text style={[styles.filterText, category === item.title && styles.filterTextActive]}>{item.title}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <Text style={styles.resultLabel}>{category.toUpperCase()}</Text>
      {category === "Apartments" && (!search.trim() || "suprabatham apartments surya vamshi colony hayath nagar".includes(search.toLowerCase())) ? (
        <SuprabathamCard />
      ) : (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>Properties coming soon</Text>
          <Text style={styles.muted}>There are no published listings in this category yet. Please contact SSLR Properties for assistance.</Text>
          <TouchableOpacity style={styles.outlineButton} onPress={callNow}><Text style={styles.outlineButtonText}>CONTACT SSLR PROPERTIES</Text></TouchableOpacity>
        </View>
      )}
      <Text style={styles.disclaimerMini}>Property listings and details should be verified before relying on them.</Text>
    </ScrollView>
  );

  const SuprabathamPage = () => (
    <ScrollView contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
      <TouchableOpacity onPress={() => { setTab("PROPERTY"); setCategory("Apartments"); }}><Text style={styles.backLink}>‹  Back to Apartments</Text></TouchableOpacity>
      <View style={styles.projectHero}>
        <Text style={styles.eyebrow}>SSLR PROPERTIES PRESENTS</Text>
        <Text style={styles.heroTitle}>Suprabatham Apartments</Text>
        <Text style={styles.heroSub}>Surya Vamshi Colony, Hayath Nagar</Text>
      </View>
      <Image source={require("./assets/suprabatham-building.png")} style={styles.detailImage} resizeMode="contain" />
      <Text style={styles.caption}>3D BUILDING CONCEPT — illustrative image</Text>
      <Image source={require("./assets/suprabatham-poster.png")} style={styles.detailImage} resizeMode="contain" />
      <Text style={styles.caption}>PROJECT PROMOTIONAL DESIGN</Text>
      <SectionTitle label="PROJECT OVERVIEW" title="Project highlights" />
      <View style={styles.stats}>
        <View style={styles.stat}><Text style={styles.statNumber}>333</Text><Text style={styles.statLabel}>SQ. YARDS</Text></View>
        <View style={styles.stat}><Text style={styles.statNumber}>4</Text><Text style={styles.statLabel}>FLOORS</Text></View>
        <View style={styles.stat}><Text style={styles.statNumber}>1,170</Text><Text style={styles.statLabel}>SQ. FT. FLAT</Text></View>
      </View>
      <View style={styles.detailPanel}>
        <Text style={styles.detailLine}>• East-facing site</Text>
        <Text style={styles.detailLine}>• East- and West-facing flats</Text>
        <Text style={styles.detailLine}>• Residential building planned across 4 floors</Text>
        <Text style={styles.detailLine}>• Flat area: 1,170 square feet</Text>
        <Text style={styles.detailLine}>• Location: Surya Vamshi Colony, Hayath Nagar</Text>
      </View>
      <SectionTitle label="ENQUIRY" title="Interested in this project?" />
      <TextInput style={styles.input} placeholder="Your name *" value={name} onChangeText={setName} />
      <TextInput style={styles.input} placeholder="Mobile number *" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
      <TextInput style={[styles.input, styles.messageInput]} placeholder="Your message (optional)" value={message} onChangeText={setMessage} multiline />
      <TouchableOpacity style={styles.primaryButton} onPress={submitEnquiry}><Text style={styles.primaryButtonText}>SEND ENQUIRY ON WHATSAPP</Text></TouchableOpacity>
      <View style={styles.actionRow}>
        <TouchableOpacity style={styles.secondaryButton} onPress={callNow}><Text style={styles.secondaryText}>CALL US</Text></TouchableOpacity>
        <TouchableOpacity style={styles.secondaryButton} onPress={shareProject}><Text style={styles.secondaryText}>SHARE PROJECT</Text></TouchableOpacity>
      </View>
      <TouchableOpacity style={styles.outlineButton} onPress={emailUs}><Text style={styles.outlineButtonText}>EMAIL SSLR PROPERTIES</Text></TouchableOpacity>
      <View style={styles.disclaimerCard}>
        <Text style={styles.disclaimerTitle}>IMPORTANT DISCLAIMER</Text>
        <Text style={styles.disclaimer}>This app is provided for general information and convenience only. Users must independently verify all project details, measurements, flat specifications, approvals, legal documents, pricing and availability directly with SSLR Properties and relevant authorities before relying on the information or taking a property-related decision. Illustrative images may differ from final approved construction. Please verify everything carefully and proceed at your own discretion.</Text>
      </View>
    </ScrollView>
  );

  const ServicePage = ({ kind }) => {
    const data = kind === "PACKERS" ? {
      title: "Packers & Movers", intro: "Moving home or office? Tell us what you need and request a quotation.",
      items: ["House shifting", "Office relocation", "Packing and unpacking", "Loading and unloading", "Local and intercity moving", "Vehicle transportation"]
    } : kind === "INTERIORS" ? {
      title: "Interior Design Services", intro: "Explore design and furnishing services for your home or workplace.",
      items: ["Complete home interiors", "Modular kitchens", "Bedroom and living room designs", "Wardrobes and storage", "False ceilings and lighting", "Office interiors"]
    } : {
      title: "Property Services", intro: "Support for your property journey, from search to site visit.",
      items: ["Buying assistance", "Selling assistance", "Rental assistance", "Site visit coordination", "Documentation guidance", "Construction consultation"]
    };
    return (
      <ScrollView contentContainerStyle={styles.page}>
        <View style={styles.serviceHero}>
          <Text style={styles.eyebrow}>SSLR PROPERTIES</Text>
          <Text style={styles.heroTitle}>{data.title}</Text>
          <Text style={styles.heroSub}>{data.intro}</Text>
        </View>
        <SectionTitle label="WHAT WE OFFER" title="Available services" />
        {data.items.map((item) => <View key={item} style={styles.serviceItem}><Text style={styles.serviceBullet}>✓</Text><Text style={styles.serviceText}>{item}</Text></View>)}
        <View style={styles.enquiryCard}>
          <Text style={styles.heading}>Request a call back</Text>
          <Text style={styles.body}>Contact our team to discuss your requirements and request a quotation.</Text>
          <TouchableOpacity style={styles.primaryButton} onPress={callNow}><Text style={styles.primaryButtonText}>CALL SSLR PROPERTIES</Text></TouchableOpacity>
          <TouchableOpacity style={styles.outlineButton} onPress={() => Linking.openURL(`https://wa.me/${CONTACT_PHONE}?text=${encodeURIComponent("Hello SSLR Properties, I would like to know more about " + data.title + ".")}`)}><Text style={styles.outlineButtonText}>ENQUIRE ON WHATSAPP</Text></TouchableOpacity>
        </View>
        <Text style={styles.disclaimerMini}>Service availability, provider details and quotations will be confirmed by SSLR Properties.</Text>
      </ScrollView>
    );
  };

  const navItems = [
    { id: "HOME", label: "HOME", icon: "⌂" },
    { id: "PROPERTY", label: "PROPERTY", icon: "▥" },
    { id: "SERVICES", label: "SERVICES", icon: "◇" },
    { id: "PACKERS", label: "PACKERS & MOVERS", icon: "⇢" },
    { id: "INTERIORS", label: "INTERIORS", icon: "▦" },
  ];

  // Pages are called as plain functions (not <Page />) because they are defined inside App.
  // Using JSX here would remount the page on every keystroke and close the keyboard.
  let page;
  if (tab === "HOME") page = HomePage();
  else if (tab === "PROPERTY") page = PropertyPage();
  else if (tab === "SUPRABATHAM") page = SuprabathamPage();
  else if (tab === "SERVICES") page = ServicePage({ kind: "SERVICES" });
  else if (tab === "PACKERS") page = ServicePage({ kind: "PACKERS" });
  else page = ServicePage({ kind: "INTERIORS" });

  return (
    <View style={styles.screen}>
      <StatusBar barStyle="light-content" backgroundColor={BRAND} />
      {Header()}
      <View style={styles.main}>{page}</View>
      <View style={styles.bottomNav}>
        {navItems.map((item) => (
          <TouchableOpacity key={item.id} style={styles.navItem} onPress={() => setTab(item.id)}>
            <Text style={[styles.navIcon, tab === item.id && styles.navActive]}>{item.icon}</Text>
            <Text numberOfLines={1} style={[styles.navLabel, tab === item.id && styles.navActive]}>{item.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

export default App;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F7F5F0" },
  header: { backgroundColor: BRAND, paddingTop: 7, paddingBottom: 9, paddingHorizontal: 18, alignItems: "center" },
  headerLogo: { width: 174, height: 76, backgroundColor: "#FFFFFF", borderRadius: 8 },
  tagline: { color: "#F0E6CF", marginTop: 5, fontSize: 10, fontWeight: "700", textAlign: "center" },
  main: { flex: 1 },
  page: { padding: 17, paddingBottom: 25 },
  hero: { backgroundColor: "#1D5145", marginHorizontal: -17, marginTop: -17, padding: 23, paddingVertical: 28 },
  projectHero: { backgroundColor: "#1D5145", marginHorizontal: -17, marginTop: 10, padding: 23, paddingVertical: 25, borderRadius: 14 },
  serviceHero: { backgroundColor: "#1D5145", marginHorizontal: -17, marginTop: -17, padding: 23, paddingVertical: 30 },
  eyebrow: { color: ACCENT, letterSpacing: 2, fontSize: 10, fontWeight: "800" },
  heroTitle: { color: "#FFFFFF", fontSize: 27, fontWeight: "900", marginTop: 10 },
  heroSub: { color: "#E6E9E3", fontSize: 13, marginTop: 9, lineHeight: 20 },
  searchBox: { backgroundColor: "#FFFFFF", borderRadius: 10, padding: 14, marginTop: 20 },
  searchHint: { color: "#78827B", fontSize: 12 },
  sectionTitle: { marginTop: 20, marginBottom: 10 },
  sectionLabel: { color: "#A57A30", fontSize: 10, fontWeight: "800", letterSpacing: 1.6 },
  heading: { color: "#183B32", fontSize: 21, fontWeight: "800", marginTop: 6 },
  categoryGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" },
  categoryCard: { width: "48.5%", backgroundColor: "#FFFFFF", borderRadius: 12, padding: 13, marginBottom: 10, minHeight: 112 },
  categoryIcon: { color: BRAND, fontSize: 25, fontWeight: "800" },
  categoryTitle: { color: "#203D34", fontSize: 13, fontWeight: "800", marginTop: 5 },
  muted: { color: "#778079", fontSize: 11, marginTop: 5, lineHeight: 16 },
  projectCard: { backgroundColor: "#FFFFFF", borderRadius: 13, overflow: "hidden", marginTop: 8, borderWidth: 1, borderColor: "#EEECE5" },
  projectThumb: { width: "100%", height: 150, backgroundColor: "#F1F0EB" },
  projectInfo: { padding: 13 },
  projectTag: { color: "#A57A30", fontSize: 9, fontWeight: "800", letterSpacing: 1 },
  cardTitle: { color: BRAND, fontSize: 17, fontWeight: "800", marginTop: 5 },
  projectFacts: { color: "#52645B", fontSize: 11, marginTop: 8 },
  linkText: { color: "#1D6A50", fontSize: 12, fontWeight: "800", marginTop: 10 },
  quickLinks: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  quickLink: { backgroundColor: "#E8EEE8", borderRadius: 9, padding: 12 },
  quickLinkText: { color: BRAND, fontSize: 11, fontWeight: "700" },
  disclaimerMini: { color: "#858A83", fontSize: 10, lineHeight: 15, marginTop: 20 },
  input: { borderWidth: 1, borderColor: "#E2E5DE", borderRadius: 9, paddingHorizontal: 12, paddingVertical: 12, marginTop: 10, color: "#243C33", fontSize: 13, backgroundColor: "#FFFFFF" },
  filterRow: { flexDirection: "row", flexWrap: "wrap", gap: 7, marginTop: 12 },
  filterChip: { borderWidth: 1, borderColor: "#D9DED7", borderRadius: 20, paddingVertical: 8, paddingHorizontal: 11, backgroundColor: "#FFFFFF" },
  filterChipActive: { backgroundColor: BRAND, borderColor: BRAND },
  filterText: { color: BRAND, fontSize: 10, fontWeight: "700" },
  filterTextActive: { color: "#FFFFFF" },
  resultLabel: { color: "#A57A30", fontWeight: "800", fontSize: 10, letterSpacing: 1.5, marginTop: 22 },
  emptyCard: { backgroundColor: "#FFFFFF", padding: 18, borderRadius: 12, marginTop: 10 },
  emptyTitle: { color: BRAND, fontSize: 16, fontWeight: "800" },
  outlineButton: { borderWidth: 1, borderColor: "#D7DDD5", borderRadius: 9, padding: 13, alignItems: "center", marginTop: 12 },
  outlineButtonText: { color: BRAND, fontSize: 10, fontWeight: "800", letterSpacing: 0.4 },
  backLink: { color: BRAND, fontSize: 12, fontWeight: "800", marginBottom: 8 },
  detailImage: { width: "100%", height: 230, backgroundColor: "#F1F0EB", marginTop: 12, borderRadius: 12 },
  caption: { color: "#7B6A4B", textAlign: "center", fontSize: 9, fontWeight: "800", marginTop: 6, letterSpacing: 0.8 },
  stats: { backgroundColor: "#FFFFFF", borderRadius: 13, paddingVertical: 18, marginTop: 12, flexDirection: "row", justifyContent: "space-around" },
  stat: { alignItems: "center", flex: 1 },
  statNumber: { color: BRAND, fontSize: 20, fontWeight: "900" },
  statLabel: { color: "#78827B", fontSize: 9, fontWeight: "700", marginTop: 4 },
  detailPanel: { backgroundColor: "#FFFFFF", borderRadius: 12, padding: 15, marginTop: 12 },
  detailLine: { color: "#52645B", fontSize: 12, lineHeight: 24 },
  messageInput: { minHeight: 75, textAlignVertical: "top" },
  primaryButton: { backgroundColor: BRAND, padding: 15, borderRadius: 9, alignItems: "center", marginTop: 13 },
  primaryButtonText: { color: "#FFFFFF", fontWeight: "800", fontSize: 11 },
  actionRow: { flexDirection: "row", gap: 9, marginTop: 10 },
  secondaryButton: { backgroundColor: "#E8EEE8", borderRadius: 9, padding: 14, flex: 1, alignItems: "center" },
  secondaryText: { color: BRAND, fontWeight: "800", fontSize: 10 },
  disclaimerCard: { backgroundColor: "#F0EEE8", borderWidth: 1, borderColor: "#DDD8CC", borderRadius: 10, padding: 13, marginTop: 20 },
  disclaimerTitle: { color: "#6E5124", fontSize: 10, fontWeight: "800", marginBottom: 7 },
  disclaimer: { color: "#73766F", fontSize: 10, lineHeight: 16 },
  serviceItem: { flexDirection: "row", alignItems: "center", backgroundColor: "#FFFFFF", borderRadius: 10, padding: 14, marginTop: 8 },
  serviceBullet: { color: "#1D7656", fontSize: 17, fontWeight: "900", marginRight: 12 },
  serviceText: { color: "#29463A", fontSize: 13, fontWeight: "700", flex: 1 },
  enquiryCard: { backgroundColor: "#FFFFFF", borderRadius: 13, padding: 15, marginTop: 22 },
  body: { color: "#66716B", fontSize: 12, lineHeight: 19, marginTop: 7 },
  bottomNav: { flexDirection: "row", backgroundColor: "#FFFFFF", borderTopWidth: 1, borderTopColor: "#E8E7E0", paddingTop: 7, paddingBottom: 7, paddingHorizontal: 3 },
  navItem: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 1 },
  navIcon: { color: "#7C8981", fontSize: 18, fontWeight: "800" },
  navLabel: { color: "#7C8981", fontSize: 7, fontWeight: "800", marginTop: 3, textAlign: "center" },
  navActive: { color: "#1D7656" },
});
