import React, { useEffect, useState } from "react";
import { Image, ScrollView } from "react-native";
import { getPropertyImageUrls } from "../services/propertyImages";
import styles from "../styles/componentStyles";

export default function PropertyPhotos({ propertyId, cover }) {
  const [urls, setUrls] = useState([]);
  useEffect(() => {
    let active = true;
    getPropertyImageUrls(propertyId, cover ? 1 : 6).then((u) => active && setUrls(u)).catch(() => {});
    return () => { active = false; };
  }, [propertyId]);
  if (!urls.length) return null;
  if (cover) return <Image source={{ uri: urls[0] }} style={styles.cover} />;
  return <ScrollView horizontal>{urls.map((uri) => <Image key={uri} source={{ uri }} style={styles.photo} />)}</ScrollView>;
}
