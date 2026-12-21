import { requireSupabase } from "../lib/supabase";

const BUCKET = "property-images";

export async function uploadPropertyImages(property, assets) {
  const db = requireSupabase();
  for (const [i, asset] of assets.entries()) {
    const type = ["image/png", "image/webp"].includes(asset.mimeType) ? asset.mimeType : "image/jpeg";
    const path = `${property.owner_id}/${property.id}/${Date.now()}-${i}.${type.split("/")[1]}`;
    const body = await (await fetch(asset.uri)).arrayBuffer();
    const upload = await db.storage.from(BUCKET).upload(path, body, { contentType: type });
    if (upload.error) throw upload.error;
    const { error } = await db.from("property_images").insert({ property_id: property.id, storage_path: path });
    if (error) throw error;
  }
}

// The bucket is private, so photos are shown through links that expire after an hour.
export async function getPropertyImageUrls(propertyId, limit = 6) {
  const db = requireSupabase();
  const rows = await db.from("property_images").select("storage_path").eq("property_id", propertyId).order("created_at").limit(limit);
  if (rows.error) throw rows.error;
  if (!rows.data.length) return [];
  const links = await db.storage.from(BUCKET).createSignedUrls(rows.data.map((r) => r.storage_path), 3600);
  if (links.error) throw links.error;
  return links.data.map((l) => l.signedUrl).filter(Boolean);
}

export async function getAdminPropertyContacts() {
  const { data, error } = await requireSupabase().rpc("admin_property_contacts");
  if (error) throw error;
  return data;
}
