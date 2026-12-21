import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator, Alert, Image, Linking, Platform, ScrollView, Share, StatusBar, StyleSheet,
  Text, TextInput, TouchableOpacity, View
} from "react-native";
import { isSupabaseConfigured } from "./src/lib/supabase";
import {
  registerUser, loginUser, logoutUser, getMyProfile, searchPublishedProperties,
  submitProperty, createEnquiry, requestExactLocation, searchWords,
  requestOwnerNumber, getMyContactRequests, countPendingContactRequests, updateMyPhone, isValidPhone,
  getMyLocationRequests
} from "./src/services/sslrApi";
import AdminDashboard from "./src/screens/AdminDashboard";
import MyListings from "./src/screens/MyListings";
import MyContactRequests from "./src/screens/MyContactRequests";
import MyActivity from "./src/screens/MyActivity";
import { mapUrl, open } from "./src/screens/shared";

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

const DB_CATS = {
  "Independent Houses": "independent_house", Plots: "plot", Apartments: "apartment", Commercial: "commercial",
  Villas: "villa", "Under Construction": "under_construction", "Completed Apartments": "completed_apartment",
};
// The "Apartments" filter also covers under-construction and completed apartments.
const searchCategories = (name) => name === "All" ? undefined
  : name === "Apartments" ? ["apartment", "under_construction", "completed_apartment"] : [DB_CATS[name]];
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
  const emptyForm = { title: "", category: "Apartments", mode: "Buy", price: "", area: "", beds: "", location: "", description: "" };
  const [form, setForm] = useState(emptyForm);
  const setA = (k, v) => setAuth((a) => ({ ...a, [k]: v }));
  const setF = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const [busy, setBusy] = useState(false);
  const latestSearch = useRef(0);
  const [contactRequests, setContactRequests] = useState([]);
  const [pendingRequests, setPendingRequests] = useState(0);
  const [newPhone, setNewPhone] = useState("");
  const [locationRequests, setLocationRequests] = useState([]);
  const isAdmin = profile?.role === "admin";
  const fail = (e) => Alert.alert("Error", (e && e.message) || "Something went wrong. Please try again.");

  useEffect(() => { if (isSupabaseConfigured) getMyProfile().then(setProfile).catch(() => {}); }, []);
  useEffect(() => { if (tab === "PROPERTY") runSearch(); }, [tab, category, mode]);
  // Re-read the profile on Account, so a newly granted Admin role appears without signing out.
  useEffect(() => { if (tab === "ACCOUNT" && profile) getMyProfile().then(setProfile).catch(() => {}); }, [tab]);
  useEffect(() => { if (tab === "PROPERTY" && profile) loadContactRequests(); }, [tab, profile?.id]);
  const loadContactRequests = () => {
    getMyContactRequests().then(setContactRequests).catch(() => {});
    getMyLocationRequests().then(setLocationRequests).catch(() => {});
  };
  const loadPending = () => countPendingContactRequests().then(setPendingRequests).catch(() => {});
  useEffect(() => { if (isAdmin) loadPending(); }, [tab, isAdmin]);

  const runSearch = async () => {
    if (!isSupabaseConfigured) { setResults([]); return; }
    const id = ++latestSearch.current;
    setLoading(true);
    if (profile) loadContactRequests();
    try {
      const data = await searchPublishedProperties({
        categories: searchCategories(category), location: search, maxPrice: Number(maxPrice.replace(/\D/g, "")) || undefined,
        listingStatus: mode === "Buy" ? "for_sale" : mode === "Rent" ? "for_rent" : undefined,
      });
      if (id === latestSearch.current) setResults(data);
    } catch (e) {
      if (id === latestSearch.current) { setResults([]); fail(e); }
    } finally {
      if (id === latestSearch.current) setLoading(false);
    }
  };

  // A search from Home looks across everything, not the filters left over from last time.
  const searchFromHome = () => { setCategory("All"); setMode("Any"); setMaxPrice(""); setTab("PROPERTY"); };

  const needLogin = () => { Alert.alert("Sign in required", "Please sign in or register first."); setTab("ACCOUNT"); };
  const enquire = (p) => {
    if (!profile) return needLogin();
    createEnquiry({ propertyId: p.id, message: "I am interested in " + p.title })
      .then(() => Alert.alert("Enquiry sent", "Our team will contact you soon.")).catch(fail);
  };
  const askLocation = (p) => {
    if (!profile) return needLogin();
    requestExactLocation(p.id, "Please share the exact location.")
      .then(() => { loadContactRequests(); Alert.alert("Request sent", "The exact location is shared after admin review."); }).catch(fail);
  };
  const askOwnerNumber = (p) => {
    if (!profile) return needLogin();
    if (!isValidPhone(profile.phone)) { setTab("ACCOUNT"); return Alert.alert("Mobile number needed", "Save your mobile number, then request again."); }
    Alert.alert("Request owner number?", "Your name and mobile number (" + profile.phone + ") will be sent to SSLR admin.", [
      { text: "Cancel", style: "cancel" },
      { text: "Send request", onPress: () => requestOwnerNumber(p.id)
        .then(() => { loadContactRequests(); Alert.alert("Request sent", "The owner's number will appear here after admin approval."); })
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
  const doLogout = () => logoutUser().then(() => { setProfile(null); setContactRequests([]); setLocationRequests([]); setPendingRequests(0); setNewPhone(""); setTab("ACCOUNT"); }).catch(fail);
  const submitListing = async () => {
    if (!form.title.trim() || !form.location.trim()) return Alert.alert("Details required", "Title and location are required.");
    const number = (v) => Number(v.replace(/[,\s₹]/g, "")) || null;
    if ([form.price, form.area, form.beds].some((v) => v.trim() && number(v) === null)) return Alert.alert("Check numbers", "Price, area and bedrooms must be numbers only, for example 4500000.");
    setBusy(true);
    try {
      await submitProperty({
        title: form.title.trim(), description: form.description.trim() || null, category: DB_CATS[form.category],
        listing_status: form.mode === "Rent" ? "for_rent" : "for_sale", price: number(form.price),
        area_sqft: number(form.area), bedrooms: number(form.beds), location_text: form.location.trim(),
      });
      setForm(emptyForm);
      setTab("ACCOUNT");
      Alert.alert("Submitted", "Your listing was sent for admin approval. You can follow its status under My listings.");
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

  const goToProperty = (item) => {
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
          <TextInput style={[styles.input, styles.searchInput]} placeholder="Location or property name" value={search} onChangeText={setSearch} returnKeyType="search" onSubmitEditing={searchFromHome} />
          <TouchableOpacity style={styles.searchBtn} onPress={searchFromHome}><Text style={styles.searchBtnText}>SEARCH</Text></TouchableOpacity>
        </View>
      </View>
      <TouchableOpacity style={styles.outlineButton} onPress={() => setTab("ADD")}><Text style={styles.outlineButtonText}>＋  POST YOUR PROPERTY</Text></TouchableOpacity>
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

  const OwnerNumberButton = (p) => {
    if (profile && p.owner_id === profile.id) return null;
    const r = profile ? contactRequests.find((x) => x.property_id === p.id) : null;
    if (r?.status === "shared") return (
      <TouchableOpacity style={styles.primaryButton} onPress={() => Linking.openURL(`tel:${r.owner_phone}`).catch(() => {})}>
        <Text style={styles.primaryButtonText}>CALL OWNER: {r.owner_phone}</Text>
      </TouchableOpacity>
    );
    return (
      <TouchableOpacity style={styles.outlineButton} disabled={Boolean(r)} onPress={() => askOwnerNumber(p)}>
        <Text style={styles.outlineButtonText}>{!r ? "REQUEST OWNER NUMBER" : r.status === "pending" ? "OWNER NUMBER REQUESTED" : "OWNER NUMBER REQUEST DECLINED"}</Text>
      </TouchableOpacity>
    );
  };

  const LocationButton = (p) => {
    const mine = profile ? locationRequests.filter((x) => x.property_id === p.id) : [];
    const r = mine.find((x) => x.status === "shared") || mine[0];
    const text = !r ? "EXACT LOCATION" : r.status === "shared" ? "OPEN MAP" : r.status === "pending" ? "LOCATION REQUESTED" : "LOCATION DECLINED";
    return (
      <TouchableOpacity style={styles.secondaryButton} disabled={Boolean(r) && r.status !== "shared"} onPress={() => r ? open(mapUrl(r)) : askLocation(p)}>
        <Text style={styles.secondaryText}>{text}</Text>
      </TouchableOpacity>
    );
  };

  const PropertyCard = (p) => (
    <View key={p.id} style={styles.listCard}>
      <Text style={styles.projectTag}>{String(p.listing_status || "").replace("_", " ").toUpperCase()}</Text>
      <Text style={styles.cardTitle}>{p.title}</Text>
      <Text style={styles.muted}>{p.location_text}</Text>
      <Text style={styles.projectFacts}>{money(p.price)}{p.area_sqft ? "  •  " + p.area_sqft + " sq. ft." : ""}{p.bedrooms ? "  •  " + p.bedrooms + " BHK" : ""}</Text>
      {p.description ? <Text style={styles.body}>{p.description}</Text> : null}
      <View style={styles.actionRow}>
        <TouchableOpacity style={styles.secondaryButton} onPress={() => enquire(p)}><Text style={styles.secondaryText}>ENQUIRE</Text></TouchableOpacity>
        {LocationButton(p)}
      </View>
      {OwnerNumberButton(p)}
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
    const showDemo = ["All", "Apartments"].includes(category) && mode !== "Rent" &&
      !maxPrice.trim() && searchWords(search).every((w) => "suprabatham apartments surya vamshi colony hayath nagar".includes(w));
    const list = results || [];
    return (
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <SectionTitle label="PROPERTY SEARCH" title="Explore properties" />
        <View style={styles.searchRow}>
          <TextInput style={[styles.input, styles.searchInput]} placeholder="Search by name or location" value={search} onChangeText={setSearch} returnKeyType="search" onSubmitEditing={runSearch} />
          <TouchableOpacity style={styles.searchBtn} onPress={runSearch}><Text style={styles.searchBtnText}>SEARCH</Text></TouchableOpacity>
        </View>
        {Chips({ options: ["All", ...Object.keys(DB_CATS)], value: category, onPick: setCategory })}
        {Chips({ options: ["Any", "Buy", "Rent"], value: mode, onPick: setMode })}
        <TextInput style={styles.input} placeholder="Maximum budget in ₹ (optional)" keyboardType="numeric" value={maxPrice} onChangeText={setMaxPrice} onSubmitEditing={runSearch} />
        {loading ? <ActivityIndicator color={BRAND} style={{ margin: 12 }} /> : null}
        {showDemo ? <SuprabathamCard /> : null}
        {list.map(PropertyCard)}
        {!loading && !showDemo && !list.length ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No properties found</Text>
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
    if (!profile) return Gate("Sign in to post a property", "Create an account or sign in to submit your listing.", "SIGN IN / REGISTER", () => setTab("ACCOUNT"));
    return (
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        <SectionTitle label="NEW LISTING" title="Post your property" />
        <TextInput style={styles.input} placeholder="Title * (e.g. 3 BHK flat in Hayath Nagar)" value={form.title} onChangeText={(v) => setF("title", v)} />
        <TextInput style={styles.input} placeholder="Location * (area, city)" value={form.location} onChangeText={(v) => setF("location", v)} />
        {Chips({ options: Object.keys(DB_CATS), value: form.category, onPick: (v) => setF("category", v) })}
        {Chips({ options: ["Buy", "Rent"], value: form.mode, onPick: (v) => setF("mode", v) })}
        <TextInput style={styles.input} placeholder="Price in ₹" keyboardType="numeric" value={form.price} onChangeText={(v) => setF("price", v)} />
        <TextInput style={styles.input} placeholder="Area (sq. ft.)" keyboardType="numeric" value={form.area} onChangeText={(v) => setF("area", v)} />
        <TextInput style={styles.input} placeholder="Bedrooms" keyboardType="numeric" value={form.beds} onChangeText={(v) => setF("beds", v)} />
        <TextInput style={[styles.input, styles.messageInput]} placeholder="Description (optional)" value={form.description} onChangeText={(v) => setF("description", v)} multiline />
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
          {!isValidPhone(profile.phone) ? (
            <View>
              <TextInput style={styles.input} placeholder="Your mobile number" keyboardType="phone-pad" value={newPhone} onChangeText={setNewPhone} />
              <TouchableOpacity style={styles.primaryButton} onPress={savePhone}><Text style={styles.primaryButtonText}>SAVE MOBILE NUMBER</Text></TouchableOpacity>
            </View>
          ) : null}
          {isAdmin ? <TouchableOpacity style={styles.primaryButton} onPress={() => setTab("ADMIN")}><Text style={styles.primaryButtonText}>OPEN ADMIN DASHBOARD</Text></TouchableOpacity> : null}
          <TouchableOpacity style={styles.outlineButton} onPress={doLogout}><Text style={styles.outlineButtonText}>SIGN OUT</Text></TouchableOpacity>
          <MyContactRequests />
          <MyActivity />
          <MyListings />
        </View>
      ) : (
        <View>
          {isRegister ? <TextInput style={styles.input} placeholder="Full name" value={auth.fullName} onChangeText={(v) => setA("fullName", v)} /> : null}
          {isRegister ? <TextInput style={styles.input} placeholder="Mobile number" keyboardType="phone-pad" value={auth.phone} onChangeText={(v) => setA("phone", v)} /> : null}
          <TextInput style={styles.input} placeholder="Email" autoCapitalize="none" keyboardType="email-address" value={auth.email} onChangeText={(v) => setA("email", v)} />
          <TextInput style={styles.input} placeholder="Password" secureTextEntry value={auth.password} onChangeText={(v) => setA("password", v)} />
          <TouchableOpacity style={styles.primaryButton} disabled={busy} onPress={doAuth}><Text style={styles.primaryButtonText}>{busy ? "PLEASE WAIT…" : isRegister ? "REGISTER" : "SIGN IN"}</Text></TouchableOpacity>
          <TouchableOpacity onPress={() => setIsRegister(!isRegister)}><Text style={styles.backLink}>{isRegister ? "Already have an account? Sign in" : "New here? Create an account"}</Text></TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );

  const navItems = [
    { id: "HOME", label: "HOME", icon: "⌂" },
    { id: "PROPERTY", label: "SEARCH", icon: "⌕" },
    { id: "ADD", label: "ADD", icon: "＋" },
    { id: "SERVICES", label: "SERVICES", icon: "◇" },
    { id: "ACCOUNT", label: "ACCOUNT", icon: "☺" },
    ...(isAdmin ? [{ id: "ADMIN", label: pendingRequests ? `ADMIN (${pendingRequests})` : "ADMIN", icon: "✓" }] : []),
  ];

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
  header: { backgroundColor: BRAND, paddingTop: 7 + (Platform.OS === "android" ? StatusBar.currentHeight || 24 : 0), paddingBottom: 9, paddingHorizontal: 18, alignItems: "center" },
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
  bottomNav: { flexDirection: "row", backgroundColor: "#FFFFFF", borderTopWidth: 1, borderTopColor: "#E8E7E0", paddingTop: 7, paddingBottom: 7 + (Platform.OS === "android" ? 34 : 0), paddingHorizontal: 3 },
  navItem: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 1 },
  navIcon: { color: "#7C8981", fontSize: 18, fontWeight: "800" },
  navLabel: { color: "#7C8981", fontSize: 10, fontWeight: "800", marginTop: 3, textAlign: "center" },
  navActive: { color: "#1D7656" },
  searchRow: { flexDirection: "row", alignItems: "center", marginTop: 8 },
  searchInput: { flex: 1, marginBottom: 0, marginRight: 8 },
  searchBtn: { backgroundColor: ACCENT, borderRadius: 10, paddingVertical: 13, paddingHorizontal: 16 },
  searchBtnText: { color: "#FFFFFF", fontWeight: "800", fontSize: 12 },
  listCard: { backgroundColor: "#FFFFFF", borderRadius: 14, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: "#E8E7E0" },
});
