import React, { useEffect, useState } from "react";
import { Image, ScrollView } from "react-native";
import { getPropertyImageUrls } from "../services/propertyImages";
import styles from "../styles/componentStyles";

export default function PropertyPhotos({ propertyId, cover, url }) {
  const preloaded = cover && url !== undefined;
  const [urls, setUrls] = useState([]);
  useEffect(() => {
    if (preloaded) return undefined;
    let active = true;
    getPropertyImageUrls(propertyId, cover ? 1 : 10).then((u) => active && setUrls(u)).catch(() => {});
    return () => { active = false; };
  }, [propertyId]);
  if (preloaded) return url ? <Image source={{ uri: url }} style={styles.cover} /> : null;
  if (!urls.length) return null;
  if (cover) return <Image source={{ uri: urls[0] }} style={styles.cover} />;
  return <ScrollView horizontal>{urls.map((uri) => <Image key={uri} source={{ uri }} style={styles.photo} />)}</ScrollView>;
}
