import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator, Alert, Image, Linking, Platform, ScrollView, Share, StatusBar, StyleSheet,
  Text, TextInput, TouchableOpacity, View, Appearance } from "react-native";
import { isSupabaseConfigured } from "./src/lib/supabase";
import {
  registerUser, loginUser, logoutUser, getMyProfile, searchPublishedProperties,
  submitProperty, createEnquiry, requestExactLocation, searchWords,
  requestOwnerNumber, revealOwnerContact, getMyContactRequests, countPendingContactRequests, updateMyPhone, isValidPhone,
  getMyLocationRequests, closeMyRequests, setSold
} from "./src/services/sslrApi";
import AdminDashboard from "./src/screens/AdminDashboard";
import styles from "./src/styles/appStyles";
import { BRAND, ACCENT } from "./src/styles/theme";
import PropertyPhotos from "./src/components/PropertyPhotos";
import PhotoPicker from "./src/components/PhotoPicker";
import PropertyDetails from "./src/components/PropertyDetails";
import { uploadPropertyImages, getCoverUrls } from "./src/services/propertyImages";
import MyListings from "./src/screens/MyListings";
import MyContactRequests from "./src/screens/MyContactRequests";
import MyActivity from "./src/screens/MyActivity";
import { mapUrl, mapSearchUrl, open } from "./src/screens/shared";
import ApplyCode from "./src/components/ApplyCode";
import FeedbackForm from "./src/components/FeedbackForm";
import { SECTORS, DB_CATS, sectorOf, searchCategories, postOptions, resolvePost } from "./src/config/sectors";

const CONTACT_PHONE = "919704385122";
const CONTACT_EMAIL = "satyakdc@gmail.com";

const categories = [
  { title: "Independent Houses", subtitle: "Buy or rent a house", icon: "⌂" },
  { title: "Plots", subtitle: "Residential and open plots", icon: "▧" },
  { title: "Apartments", subtitle: "Flats and apartment projects", icon: "▥" },
  { title: "Commercial", subtitle: "Shops and office spaces", icon: "▤" },
];

// Accepts "5000000", "50,00,000", "50 lakh" or "1.5 crore".
const parseBudget = (text) => {
  const t = text.toLowerCase().replace(/[,₹\s]|rs\.?/g, "");
  const unit = /\d(cr|crores?)$/.test(t) ? 1e7 : /\d(l|lac|lacs|lakh|lakhs)$/.test(t) ? 1e5 : 1;
  return Math.round(parseFloat(t) * unit) || undefined;
};
const money = (n) => (n ? "₹" + Number(n).toLocaleString("en-IN") : "Price on request");

function App() {
  const [tab, setTab] = useState("HOME");
  const [category, setCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [profile, setProfile] = useState(null);
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState("Any");
  const [maxPrice, setMaxPrice] = useState("");
  const [isRegister, setIsRegister] = useState(false);
  const [auth, setAuth] = useState({ email: "", password: "", fullName: "", phone: "" });
  const emptyForm = { title: "", category: "Apartments", mode: "Sell", price: "", area: "", beds: "", location: "", description: "" };
  const [form, setForm] = useState(emptyForm);
  const setA = (k, v) => setAuth((a) => ({ ...a, [k]: v }));
  const setF = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const [busy, setBusy] = useState(false);
  const latestSearch = useRef(0);
  const [contactRequests, setContactRequests] = useState([]);
  const [pendingRequests, setPendingRequests] = useState(0);
  const [newPhone, setNewPhone] = useState("");
  const [photos, setPhotos] = useState([]);
  const [selected, setSelected] = useState(null);
  const [sector, setSector] = useState("property");
  const [covers, setCovers] = useState({});
  const [bhk, setBhk] = useState("Any");
  const [minPrice, setMinPrice] = useState("");
  const [want, setWant] = useState("Available");
  const blocked = Boolean(profile) && profile.is_active === false;
  const blockedAlert = () => Alert.alert("Account blocked", "Your account is blocked. Please contact SSLR Properties.");
  useEffect(() => { setSelected(null); }, [tab]);
  const [locationRequests, setLocationRequests] = useState([]);
  const isAdmin = profile?.role === "admin";
  const fail = (e) => Alert.alert("Error", (e && e.message) || "Something went wrong. Please try again.");

  useEffect(() => { if (isSupabaseConfigured) getMyProfile().then(setProfile).catch(() => {}); }, []);
  useEffect(() => { if (tab === "PROPERTY") runSearch(); }, [tab, category, mode, sector, want, bhk]);
  // Re-read the profile on Account, so a newly granted Admin role appears without signing out.
  useEffect(() => { if (tab === "ACCOUNT" && profile) getMyProfile().then(setProfile).catch(() => {}); }, [tab]);
  useEffect(() => { if ((tab === "PROPERTY" || tab === "ACCOUNT") && profile) loadContactRequests(); }, [tab, profile?.id]);
  const loadContactRequests = () => {
    getMyContactRequests().then(setContactRequests).catch(() => {});
    getMyLocationRequests().then(setLocationRequests).catch(() => {});
  };
  const closeShared = async () => {
    const ids = (list) => list.filter((r) => r.status !== "pending").map((r) => r.id);
    const contacts = ids(contactRequests), locations = ids(locationRequests);
    if (!contacts.length && !locations.length) return;
    await closeMyRequests(contacts, locations);
    setContactRequests((l) => l.filter((r) => r.status === "pending"));
    setLocationRequests((l) => l.filter((r) => r.status === "pending"));
  };
  useEffect(() => { if (tab === "HOME" && profile) closeShared().catch(() => {}); }, [tab]);
  const loadPending = () => countPendingContactRequests().then(setPendingRequests).catch(() => {});
  useEffect(() => { if (isAdmin) loadPending(); }, [tab, isAdmin]);

  const runSearch = async () => {
    if (!isSupabaseConfigured) { setResults([]); return; }
    const id = ++latestSearch.current;
    setLoading(true);
    if (profile) loadContactRequests();
    try {
      const data = await searchPublishedProperties({
        categories: searchCategories(sector, category), location: search, maxPrice: parseBudget(maxPrice), minPrice: parseBudget(minPrice), includeSold: isAdmin,
        bhk: sector === "property" ? parseInt(bhk, 10) || undefined : undefined,
        offerType: sector === "property" && mode === "Sell" ? "need" : sector === "property" && mode === "Buy" ? "offer" : want === "Wanted" ? "need" : "offer",
        listingStatus: sector !== "property" ? undefined : mode === "Buy" || mode === "Sell" ? "for_sale" : mode === "Rent" ? "for_rent" : undefined,
      });
      if (id === latestSearch.current) { setResults(data); getCoverUrls(data.map((p) => p.id)).then((c) => id === latestSearch.current && setCovers(c)).catch(() => setCovers({})); }
    } catch (e) {
      if (id === latestSearch.current) { setResults([]); fail(e); }
    } finally {
      if (id === latestSearch.current) setLoading(false);
    }
  };

  // A search from Home looks across everything, not the filters left over from last time.
  const searchFromHome = () => { setSector("property"); setCategory("All"); setWant("Available"); setTab("PROPERTY"); };

  const needLogin = () => { Alert.alert("Sign in required", "Please sign in or register first."); setTab("ACCOUNT"); };
  const enquire = (p) => {
    if (!profile) return needLogin();
    if (blocked) return blockedAlert();
    if (p.owner_id === profile.id) return Alert.alert("Your listing", "You cannot enquire about your own listing.");
    revealOwnerContact(p.id)
      .then((r) => { loadContactRequests(); Alert.alert("Owner details", `${r.owner_name || "Owner"}\n${r.owner_phone}${r.owner_email ? "\n" + r.owner_email : ""}`); })
      .catch(fail);
  };
  const askLocation = (p) => {
    if (!profile) return needLogin();
    requestExactLocation(p.id, "Please share the exact location.")
      .then(() => { loadContactRequests(); Alert.alert("Request sent", "The exact location is shared after admin review."); }).catch(fail);
  };
  const askOwnerNumber = (p) => {
    if (!profile) return needLogin();
    if (!isValidPhone(profile.phone)) { setTab("ACCOUNT"); return Alert.alert("Mobile number needed", "Save your mobile number, then request again."); }
    Alert.alert("Request contact details?", "Your name and mobile number (" + profile.phone + ") will be sent to SSLR admin.", [
      { text: "Cancel", style: "cancel" },
      { text: "Send request", onPress: () => requestOwnerNumber(p.id)
        .then(() => { loadContactRequests(); Alert.alert("Request sent", "The owner's phone and email will appear here after admin approval."); })
        .catch(fail) },
    ]);
  };
  const savePhone = () => {
    const value = newPhone.replace(/[\s-]/g, "");
    if (!isValidPhone(value)) return Alert.alert("Check number", "Enter a valid mobile number.");
    updateMyPhone(value).then(() => { setProfile((x) => ({ ...x, phone: value })); setNewPhone(""); }).catch(fail);
  };
  const doAuth = async () => {
    const email = auth.email.trim();
    if (!email || !auth.password) return Alert.alert("Details required", "Enter email and password.");
    if (isRegister && (!auth.fullName.trim() || !auth.phone.trim())) return Alert.alert("Details required", "Enter your name and mobile number.");
    if (isRegister && !isValidPhone(auth.phone)) return Alert.alert("Check number", "Enter a valid mobile number.");
    if (isRegister && auth.password.length < 6) return Alert.alert("Weak password", "Use at least 6 characters.");
    setBusy(true);
    try {
      if (isRegister) {
        const data = await registerUser({ email, password: auth.password, fullName: auth.fullName.trim(), phone: auth.phone.trim() });
        // No session means "Confirm email" is still switched on in Supabase.
        if (!data.session) { setIsRegister(false); return Alert.alert("Check your email", "Confirm your email address, then sign in."); }
      } else await loginUser({ email, password: auth.password });
      setProfile(await getMyProfile());
      setAuth({ email: "", password: "", fullName: "", phone: "" });
      setTab("HOME");
    } catch (e) { fail(e); } finally { setBusy(false); }
  };
  const doLogout = () => closeShared().catch(() => {}).then(logoutUser).then(() => { setProfile(null); setContactRequests([]); setLocationRequests([]); setPhotos([]); setPendingRequests(0); setNewPhone(""); setTab("ACCOUNT"); }).catch(fail);
  const submitListing = async () => {
    if (blocked) return blockedAlert();
    if (!form.title.trim() || !form.location.trim()) return Alert.alert("Details required", "Title and location are required.");
    const number = (v) => Number(v.replace(/[,\s₹]/g, "")) || null;
    if ([form.price, form.area, form.beds].some((v) => v.trim() && number(v) === null)) return Alert.alert("Check numbers", "Price, area and bedrooms must be numbers only, for example 4500000.");
    setBusy(true);
    try {
      const created = await submitProperty({
        title: form.title.trim(), description: form.description.trim() || null, category: sector === "property" ? DB_CATS[form.category] : SECTORS[sector].category,
        listing_status: resolvePost(sector, form.mode).listing_status, offer_type: resolvePost(sector, form.mode).offer_type, price: number(form.price),
        area_sqft: number(form.area), bedrooms: number(form.beds), location_text: form.location.trim(),
      });
      let photoError = "";
      await uploadPropertyImages(created, photos).catch((e) => { photoError = e.message; });
      setPhotos([]);
      setForm(emptyForm);
      setTab("ACCOUNT");
      Alert.alert("Submitted", photoError ? "Listing sent for approval, but some photos failed: " + photoError : "Your listing was sent for admin approval. You can follow its status under My listings.");
    } catch (e) { fail(e); } finally { setBusy(false); }
  };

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

  const goSector = (key, categoryName = "All", listingMode = "Any") => {
    setSector(key); setCategory(categoryName); setMode(listingMode); setWant("Available"); setSelected(null); setMaxPrice(""); setMinPrice(""); setBhk("Any"); setSearch(""); setTab("PROPERTY");
  };
  const goToProperty = (item) => {
    setSector("property");
    setCategory(item);
    setTab("PROPERTY");
  };

  const Header = () => (
    <View style={styles.header}>
      <TouchableOpacity onPress={() => setTab("HOME")}><Image source={require("./assets/sslr-logo.png")} style={styles.headerLogo} resizeMode="contain" /></TouchableOpacity>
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
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <View style={styles.hero}>
        <Text style={styles.eyebrow}>WELCOME TO SSLR PROPERTIES</Text>
        <Text style={styles.heroTitle}>Find a place to call your own.</Text>
        <Text style={styles.heroSub}>Search for a home, plot or apartment that suits your needs.</Text>
        <View style={styles.searchRow}>
          <TextInput placeholderTextColor="#7A857F" style={[styles.input, styles.searchInput]} placeholder="Location or property name" value={search} onChangeText={setSearch} returnKeyType="search" onSubmitEditing={searchFromHome} />
          <TouchableOpacity style={styles.searchBtn} onPress={searchFromHome}><Text style={styles.searchBtnText}>SEARCH</Text></TouchableOpacity>
        </View>
        <View style={styles.filterRow}>
          {["Any", "Buy", "Sell", "Rent"].map((o) => (
            <TouchableOpacity key={o} style={[styles.filterChip, mode === o && styles.filterChipActive]} onPress={() => setMode(o)}>
              <Text style={[styles.filterText, mode === o && styles.filterTextActive]}>{o}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <View style={styles.filterRow}>
          {["Any", "1 BHK", "2 BHK", "3 BHK", "4+ BHK"].map((o) => (
            <TouchableOpacity key={o} style={[styles.filterChip, bhk === o && styles.filterChipActive]} onPress={() => setBhk(o)}>
              <Text style={[styles.filterText, bhk === o && styles.filterTextActive]}>{o}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <TextInput placeholderTextColor="#7A857F" style={styles.input} placeholder="Budget in ₹ (e.g. 50 lakh)" value={maxPrice} onChangeText={setMaxPrice} onSubmitEditing={searchFromHome} />
      </View>
      <TouchableOpacity style={styles.outlineButton} onPress={() => { setSector("property"); setTab("ADD"); }}><Text style={styles.outlineButtonText}>＋  POST YOUR PROPERTY/SERVICE</Text></TouchableOpacity>
      <SectionTitle label="TO-LET" title="Homes and spaces for rent" />
      <View style={styles.categoryGrid}>
        {["Independent Houses", "Apartments", "Villas", "Commercial"].map((title) => (
          <TouchableOpacity key={title} style={styles.categoryCard} onPress={() => goSector("property", title, "Rent")}>
            <Text style={styles.categoryIcon}>⚿</Text>
            <Text style={styles.categoryTitle}>{title}</Text>
            <Text style={styles.muted}>For rent</Text>
          </TouchableOpacity>
        ))}
      </View>
      <SectionTitle label="EXPLORE" title="Find properties by category" />
      <View style={styles.categoryGrid}>
        {categories.map((item) => <CategoryCard key={item.title} item={item} />)}
      </View>
      <TouchableOpacity style={styles.outlineButton} onPress={() => goSector("property", "Independent Houses", "Rent")}><Text style={styles.outlineButtonText}>RENT HOUSES  ›</Text></TouchableOpacity>
      <SectionTitle label="FEATURED PROJECT" title="Recommended for you" />
      <SuprabathamCard />
      {Object.entries({
        legal: ["Document verification", "Registration help", "Property legal advice", "Agreements"],
        interior: ["Full home interiors", "Modular kitchen", "Wardrobes", "False ceiling"],
        movers: ["House shifting", "Office shifting", "Packing", "Vehicle transport"],
      }).map(([key, list]) => (
        <View key={key}>
          <SectionTitle label={SECTORS[key].label.toUpperCase()} title={"Explore " + SECTORS[key].label} />
          <View style={styles.categoryGrid}>
            {list.map((title) => (
              <TouchableOpacity key={title} style={styles.categoryCard} onPress={() => goSector(key)}>
                <Text style={styles.categoryIcon}>{SECTORS[key].icon}</Text>
                <Text style={styles.categoryTitle}>{title}</Text>
                <Text style={styles.muted}>{SECTORS[key].subtitle}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      ))}
      <Text style={styles.disclaimerMini}>Verify property details, approvals, documents, pricing and availability independently before making a decision.</Text>
    </ScrollView>
  );

  const OwnerNumberButton = (p) => {
    if (profile && p.owner_id === profile.id) return null;
    const r = profile ? contactRequests.find((x) => x.property_id === p.id) : null;
    if (r?.status === "shared") return (
      <View>
        <Text style={styles.cardTitle}>Owner: {r.owner_name}</Text>
        <TouchableOpacity style={styles.primaryButton} onPress={() => open(`tel:${r.owner_phone}`)}>
          <Text style={styles.primaryButtonText}>CALL OWNER: {r.owner_phone}</Text>
        </TouchableOpacity>
        {r.owner_email ? <TouchableOpacity style={styles.outlineButton} onPress={() => open(`mailto:${r.owner_email}`)}><Text style={styles.outlineButtonText}>{r.owner_email}</Text></TouchableOpacity> : null}
      </View>
    );
    return null;
  };

  const PropertyCard = (p) => (
    <View key={p.id} style={styles.listCard}>
      <TouchableOpacity onPress={() => setSelected(p)}>
      <PropertyPhotos propertyId={p.id} cover url={covers[p.id] ?? null} />
      <Text style={styles.projectTag}>{p.offer_type === "need" ? "WANTED  •  " : ""}{sectorOf(p.category) === "property" ? String(p.listing_status || "").replace("_", " ").toUpperCase() : SECTORS[sectorOf(p.category)].label.toUpperCase()}</Text>
      <Text style={styles.cardTitle}>{p.title}</Text>
      <Text style={styles.muted}>{p.location_text}</Text>
      <Text style={styles.projectFacts}>{money(p.price)}{p.area_sqft ? "  •  " + p.area_sqft + " sq. ft." : ""}{p.bedrooms ? "  •  " + p.bedrooms + " BHK" : ""}</Text>
      <Text style={styles.projectTag}>VIEW DETAILS ›</Text>
      </TouchableOpacity>
      <View style={styles.actionRow}>
        <TouchableOpacity style={styles.secondaryButton} onPress={() => enquire(p)}><Text style={styles.secondaryText}>{SECTORS[sectorOf(p.category)].request}</Text></TouchableOpacity>
      </View>
      {OwnerNumberButton(p)}
      {isAdmin && sectorOf(p.category) === "property" ? (
        <View style={styles.filterRow}>
          {[false, true].map((sold) => {
            const rent = ["for_rent", "rented"].includes(p.listing_status);
            const isSold = ["sold", "rented", "completed"].includes(p.listing_status);
            const next = sold ? (rent ? "rented" : "sold") : rent ? "for_rent" : "for_sale";
            return (
              <TouchableOpacity key={String(sold)} accessibilityRole="checkbox" accessibilityState={{ checked: isSold === sold }} disabled={isSold === sold}
                style={styles.filterChip} onPress={() => setSold(p.id, next).then(runSearch).catch((e) => Alert.alert("Error", e.message))}>
                <Text style={styles.filterText}>{isSold === sold ? "☑" : "☐"} {sold ? (rent ? "RENTED" : "SOLD") : "IS AVAILABLE"}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      ) : null}
    </View>
  );

  const Chips = ({ options, value, onPick }) => (
    <View style={styles.filterRow}>
      {options.map((o) => (
        <TouchableOpacity key={o} style={[styles.filterChip, value === o && styles.filterChipActive]} onPress={() => onPick(o)}>
          <Text style={[styles.filterText, value === o && styles.filterTextActive]}>{o}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );

  const PropertyPage = () => {
    const showDemo = sector === "property" && ["All", "Apartments"].includes(category) && mode !== "Rent" && mode !== "Sell" &&
      !maxPrice.trim() && !minPrice.trim() && bhk === "Any" && searchWords(search).every((w) => "suprabatham apartments surya vamshi colony hayath nagar".includes(w));
    const list = results || [];
    return (
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <SectionTitle label={toLet ? "TO-LET" : SECTORS[sector].label.toUpperCase()} title={toLet ? "To-Let: homes and spaces for rent" : sector === "property" ? "Explore properties" : "Find " + SECTORS[sector].label} />
        <TouchableOpacity style={styles.outlineButton} onPress={() => { if (toLet) setF("mode", "Rent out"); setTab("ADD"); }}><Text style={styles.outlineButtonText}>＋  {toLet ? "POST YOUR TO-LET" : SECTORS[sector].post.toUpperCase()}</Text></TouchableOpacity>
        <View style={styles.searchRow}>
          <TextInput placeholderTextColor="#7A857F" style={[styles.input, styles.searchInput]} placeholder="Search by name or location" value={search} onChangeText={setSearch} returnKeyType="search" onSubmitEditing={runSearch} />
          <TouchableOpacity style={styles.searchBtn} onPress={runSearch}><Text style={styles.searchBtnText}>SEARCH</Text></TouchableOpacity>
        </View>
        {sector === "property" ? Chips({ options: ["All", ...Object.keys(DB_CATS)], value: category, onPick: setCategory }) : null}
        {sector === "property" && !toLet ? Chips({ options: ["Any", "Buy", "Sell", "Rent"], value: mode, onPick: setMode }) : null}
        {sector === "property" ? Chips({ options: ["Any", "1 BHK", "2 BHK", "3 BHK", "4+ BHK"], value: bhk, onPick: setBhk }) : null}
        {sector === "property" && (mode === "Buy" || mode === "Sell") ? null : Chips({ options: ["Available", "Wanted"], value: want, onPick: setWant })}
        <TextInput placeholderTextColor="#7A857F" style={styles.input} placeholder="Minimum price (optional)" value={minPrice} onChangeText={setMinPrice} onSubmitEditing={runSearch} />
        <TextInput placeholderTextColor="#7A857F" style={styles.input} placeholder="Maximum budget in ₹ (optional)" keyboardType="numeric" value={maxPrice} onChangeText={setMaxPrice} onSubmitEditing={runSearch} />
        {loading ? <ActivityIndicator color={BRAND} style={{ margin: 12 }} /> : null}
        {showDemo ? <SuprabathamCard /> : null}
        {list.map(PropertyCard)}
        {selected ? (
          <PropertyDetails property={selected} onClose={() => setSelected(null)}>
            <TouchableOpacity style={styles.primaryButton} onPress={() => enquire(selected)}><Text style={styles.primaryButtonText}>{SECTORS[sectorOf(selected.category)].request}</Text></TouchableOpacity>
            {OwnerNumberButton(selected)}
            <ApplyCode adminPhone={CONTACT_PHONE} propertyId={selected.id} signedIn={Boolean(profile)} onNeedLogin={needLogin} />
          </PropertyDetails>
        ) : null}
        {!loading && !showDemo && !list.length ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>Nothing found</Text>
            <Text style={styles.muted}>{isSupabaseConfigured ? "Try different filters, or contact SSLR Properties." : "Online listings are not configured yet."}</Text>
            <TouchableOpacity style={styles.outlineButton} onPress={callNow}><Text style={styles.outlineButtonText}>CONTACT SSLR PROPERTIES</Text></TouchableOpacity>
          </View>
        ) : null}
        <Text style={styles.disclaimerMini}>Property listings and details should be verified before relying on them.</Text>
      </ScrollView>
    );
  };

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
      <TextInput placeholderTextColor="#7A857F" style={styles.input} placeholder="Your name *" value={name} onChangeText={setName} />
      <TextInput placeholderTextColor="#7A857F" style={styles.input} placeholder="Mobile number *" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
      <TextInput placeholderTextColor="#7A857F" style={[styles.input, styles.messageInput]} placeholder="Your message (optional)" value={message} onChangeText={setMessage} multiline />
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

  const Gate = (title, text, label, onPress) => (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.emptyCard}>
        <Text style={styles.emptyTitle}>{title}</Text>
        <Text style={styles.muted}>{text}</Text>
        {label ? <TouchableOpacity style={styles.primaryButton} onPress={onPress}><Text style={styles.primaryButtonText}>{label}</Text></TouchableOpacity> : null}
      </View>
    </ScrollView>
  );

  const AddPage = () => {
    if (!isSupabaseConfigured) return Gate("Listings not configured", "The Supabase keys are missing in this build. Add them in EAS environment variables and rebuild.");
    if (!profile) return Gate("Sign in to post a listing", "Create an account or sign in to submit your listing.", "SIGN IN / REGISTER", () => setTab("ACCOUNT"));
    return (
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        <SectionTitle label="NEW LISTING" title={SECTORS[sector].post} />
        {Chips({ options: Object.values(SECTORS).map((s) => s.label), value: SECTORS[sector].label, onPick: (l) => setSector(Object.keys(SECTORS).find((k) => SECTORS[k].label === l)) })}
        <TextInput placeholderTextColor="#7A857F" style={styles.input} placeholder={sector === "property" ? "Title * (e.g. 3 BHK flat in Hayath Nagar)" : "Service name *"} value={form.title} onChangeText={(v) => setF("title", v)} />
        <TextInput placeholderTextColor="#7A857F" style={styles.input} placeholder={sector === "property" ? "Location * (area, city)" : "Service area * (area, city)"} value={form.location} onChangeText={(v) => setF("location", v)} />
        {sector === "property" ? Chips({ options: Object.keys(DB_CATS), value: form.category, onPick: (v) => setF("category", v) }) : null}
        {Chips({ options: Object.keys(postOptions(sector)), value: resolvePost(sector, form.mode).mode, onPick: (v) => setF("mode", v) })}
        <TextInput placeholderTextColor="#7A857F" style={styles.input} placeholder={sector === "property" ? "Price in ₹" : "Starting price in ₹"} keyboardType="numeric" value={form.price} onChangeText={(v) => setF("price", v)} />
        {sector === "property" ? <TextInput placeholderTextColor="#7A857F" style={styles.input} placeholder="Area (sq. ft.)" keyboardType="numeric" value={form.area} onChangeText={(v) => setF("area", v)} /> : null}
        {sector === "property" ? <TextInput placeholderTextColor="#7A857F" style={styles.input} placeholder="Bedrooms" keyboardType="numeric" value={form.beds} onChangeText={(v) => setF("beds", v)} /> : null}
        <TextInput placeholderTextColor="#7A857F" style={[styles.input, styles.messageInput]} placeholder="Description (optional)" value={form.description} onChangeText={(v) => setF("description", v)} multiline />
        <PhotoPicker photos={photos} onChange={setPhotos} />
        <TouchableOpacity style={styles.primaryButton} disabled={busy} onPress={submitListing}><Text style={styles.primaryButtonText}>{busy ? "PLEASE WAIT…" : "SUBMIT FOR APPROVAL"}</Text></TouchableOpacity>
        <Text style={styles.disclaimerMini}>New listings are published only after SSLR admin approval.</Text>
      </ScrollView>
    );
  };

  const AccountPage = () => (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <SectionTitle label="ACCOUNT" title={profile ? "Your account" : isRegister ? "Create account" : "Sign in"} />
      {!isSupabaseConfigured ? <Text style={styles.muted}>Accounts are not configured in this build.</Text> : profile ? (
        <View>
          <Text style={styles.body}>{profile.full_name || profile.email || "Signed in"}</Text>
          <Text style={styles.muted}>Role: {profile.role}</Text>
          {blocked ? <Text style={styles.reason}>Your account is blocked. Please contact SSLR Properties.</Text> : null}
          {!isValidPhone(profile.phone) ? (
            <View>
              <TextInput placeholderTextColor="#7A857F" style={styles.input} placeholder="Your mobile number" keyboardType="phone-pad" value={newPhone} onChangeText={setNewPhone} />
              <TouchableOpacity style={styles.primaryButton} onPress={savePhone}><Text style={styles.primaryButtonText}>SAVE MOBILE NUMBER</Text></TouchableOpacity>
            </View>
          ) : null}
          {isAdmin ? <TouchableOpacity style={styles.primaryButton} onPress={() => setTab("ADMIN")}><Text style={styles.primaryButtonText}>OPEN ADMIN DASHBOARD</Text></TouchableOpacity> : null}
          <TouchableOpacity style={styles.outlineButton} onPress={doLogout}><Text style={styles.outlineButtonText}>SIGN OUT</Text></TouchableOpacity>
          <MyContactRequests />
          <MyActivity />
          <FeedbackForm />
          <MyListings />
        </View>
      ) : (
        <View>
          {isRegister ? <TextInput placeholderTextColor="#7A857F" style={styles.input} placeholder="Full name" value={auth.fullName} onChangeText={(v) => setA("fullName", v)} /> : null}
          {isRegister ? <TextInput placeholderTextColor="#7A857F" style={styles.input} placeholder="Mobile number" keyboardType="phone-pad" value={auth.phone} onChangeText={(v) => setA("phone", v)} /> : null}
          <TextInput placeholderTextColor="#7A857F" style={styles.input} placeholder="Email" autoCapitalize="none" keyboardType="email-address" value={auth.email} onChangeText={(v) => setA("email", v)} />
          <TextInput placeholderTextColor="#7A857F" style={styles.input} placeholder="Password" secureTextEntry value={auth.password} onChangeText={(v) => setA("password", v)} />
          <TouchableOpacity style={styles.primaryButton} disabled={busy} onPress={doAuth}><Text style={styles.primaryButtonText}>{busy ? "PLEASE WAIT…" : isRegister ? "REGISTER" : "SIGN IN"}</Text></TouchableOpacity>
          <TouchableOpacity onPress={() => setIsRegister(!isRegister)}><Text style={styles.backLink}>{isRegister ? "Already have an account? Sign in" : "New here? Create an account"}</Text></TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );

  const navItems = [
    { id: "HOME", label: "HOME", icon: "⌂" },
    { id: "PROPERTY", label: "SEARCH", icon: "⌕" },
    { id: "TOLET", label: "TO-LET", icon: "⚿" },
    { id: "movers", label: "MOVERS", icon: "▣" },
    { id: "interior", label: "INTERIOR", icon: "✦" },
    { id: "legal", label: "LEGAL", icon: "⚖" },
    { id: "ADD", label: "ADD", icon: "＋" },
    { id: "ACCOUNT", label: "ACCOUNT", icon: "☺" },
    ...(isAdmin ? [{ id: "ADMIN", label: pendingRequests ? `ADMIN (${pendingRequests})` : "ADMIN", icon: "✓" }] : []),
  ];

  const toLet = tab === "PROPERTY" && sector === "property" && mode === "Rent";
  const activeNav = tab !== "PROPERTY" ? tab : toLet ? "TOLET" : sector === "property" ? "PROPERTY" : sector;
  const openNav = (id) => {
    if (id === "TOLET") goSector("property", "All", "Rent");
    else if (id === "PROPERTY") goSector("property");
    else if (SECTORS[id]) goSector(id);
    else setTab(id);
  };

  // Pages are called as plain functions (not <Page />) because they are defined inside App.
  // Using JSX here would remount the page on every keystroke and close the keyboard.
  let page;
  if (tab === "HOME") page = HomePage();
  else if (tab === "PROPERTY") page = PropertyPage();
  else if (tab === "ADD") page = AddPage();
  else if (tab === "ADMIN") page = isAdmin ? <AdminDashboard onChanged={loadPending} /> : AccountPage();
  else if (tab === "ACCOUNT") page = AccountPage();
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
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>
        {navItems.map((item) => (
          <TouchableOpacity key={item.id} style={[styles.navItem, { flex: 0, flexGrow: 1, minWidth: 68 }]} onPress={() => openNav(item.id)}>
            <Text style={[styles.navIcon, activeNav === item.id && styles.navActive]}>{item.icon}</Text>
            <Text numberOfLines={1} style={[styles.navLabel, activeNav === item.id && styles.navActive]}>{item.label}</Text>
          </TouchableOpacity>
        ))}
        </ScrollView>
      </View>
    </View>
  );
}

Appearance.setColorScheme?.("light");
export default App;

