import React, { useEffect, useState } from "react";
import { Alert, Image, Modal, ScrollView, Text, TextInput, TouchableOpacity, View } from "react-native";
import { getPropertyForEdit, removePropertyImage, updateProperty, uploadPropertyImages } from "../services/propertyImages";
import { SERVICE_CATEGORIES } from "../config/sectors";
import Chips from "./Chips";
import PhotoPicker from "./PhotoPicker";
import styles from "../styles/componentStyles";
import shared from "../screens/listingStyles";

const NUMBERS = ["price", "area_sqft", "bedrooms"];
const FIELDS = [["title", "Title"], ["location_text", "Location"], ["price", "Price in rupees"],
  ["area_sqft", "Area in sq. ft."], ["bedrooms", "Bedrooms"], ["description", "Description"]];
const CATEGORIES = ["apartment", "independent_house", "villa", "plot", "commercial", "under_construction", "completed_apartment"];
const MODES = { sale: "for_sale", rent: "for_rent" };

export default function EditProperty({ propertyId, isAdmin, onClose }) {
  const [form, setForm] = useState(null);
  const [images, setImages] = useState([]);
  const [removed, setRemoved] = useState([]);
  const [photos, setPhotos] = useState([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getPropertyForEdit(propertyId).then(({ property, images }) => {
      setImages(images);
      setForm({ ...property, ...Object.fromEntries(FIELDS.map(([k]) => [k, String(property[k] ?? "")])) });
    }).catch((e) => { Alert.alert("Error", e.message); onClose(); });
  }, [propertyId]);

  const service = form && SERVICE_CATEGORIES.includes(form.category);
  const kept = images.filter((i) => !removed.includes(i.id));
  const save = async () => {
    if (!form.title.trim() || !form.location_text.trim()) return Alert.alert("Details required", "Title and location are required.");
    const changes = { listing_status: form.listing_status, category: form.category };
    for (const [key] of FIELDS) {
      const value = form[key].trim();
      if (!NUMBERS.includes(key)) changes[key] = value || null;
      else {
        const n = value ? Number(value.replace(/[,\s₹]/g, "")) : null;
        if (Number.isNaN(n)) return Alert.alert("Check numbers", "Price, area and bedrooms must be numbers only.");
        changes[key] = n;
      }
    }
    setBusy(true);
    try {
      // Save first: an owner's edit makes the listing pending, which allows new photos.
      await updateProperty(propertyId, changes);
      for (const image of images.filter((i) => removed.includes(i.id))) await removePropertyImage(image);
      await uploadPropertyImages(form, photos);
      Alert.alert("Saved", isAdmin ? "Property updated." : "Sent to Admin for approval again.");
      onClose(true);
    } catch (e) { Alert.alert("Not fully saved", e.message); setBusy(false); }
  };

  return (
    <Modal visible animationType="slide" onRequestClose={() => onClose()}>
      <ScrollView contentContainerStyle={styles.sheet} keyboardShouldPersistTaps="handled">
        <TouchableOpacity style={shared.chip} onPress={() => onClose(true)}><Text style={shared.chipText}>← CANCEL</Text></TouchableOpacity>
        <Text style={shared.heading}>Edit property</Text>
        {!form ? <Text style={shared.muted}>Loading…</Text> : (
          <View>
            {!isAdmin ? <Text style={shared.reason}>Saving hides the listing until Admin approves it again.</Text> : null}
            {FIELDS.filter(([key]) => !service || !["area_sqft", "bedrooms"].includes(key)).map(([key, name]) => (
              <View key={key}>
                <Text style={shared.muted}>{name}</Text>
                <TextInput placeholderTextColor="#7A857F" style={shared.input} value={form[key]} multiline={key === "description"}
                  keyboardType={NUMBERS.includes(key) ? "numeric" : "default"}
                  onChangeText={(v) => setForm((f) => ({ ...f, [key]: v }))} />
              </View>
            ))}
            {service ? null : <Chips options={CATEGORIES} value={form.category} onPick={(category) => setForm((f) => ({ ...f, category }))} />}
            {service ? null : <Chips options={Object.keys(MODES)} value={form.listing_status === "for_rent" ? "rent" : "sale"}
              onPick={(m) => setForm((f) => ({ ...f, listing_status: MODES[m] }))} />}
            <Text style={shared.title}>Property photos (tap a photo to remove it)</Text>
            <View style={styles.wrap}>
              {kept.map((i) => (
                <TouchableOpacity key={i.id} onPress={() => setRemoved((r) => [...r, i.id])}>
                  <Image source={{ uri: i.url }} style={styles.thumb} />
                </TouchableOpacity>
              ))}
            </View>
            <PhotoPicker photos={photos} onChange={setPhotos} max={10 - kept.length} />
            <TouchableOpacity style={shared.approve} disabled={busy} onPress={save}>
              <Text style={shared.approveText}>{busy ? "SAVING…" : "SAVE CHANGES"}</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </Modal>
  );
}
