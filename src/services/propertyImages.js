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
export async function getPropertyImageUrls(propertyId, limit = 10) {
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

export async function getPropertyForEdit(id) {
  const db = requireSupabase();
  const property = await db.from("properties").select("*").eq("id", id).single();
  if (property.error) throw property.error;
  const rows = await db.from("property_images").select("id, storage_path").eq("property_id", id).order("created_at");
  if (rows.error) throw rows.error;
  let urls = [];
  if (rows.data.length) {
    const links = await db.storage.from(BUCKET).createSignedUrls(rows.data.map((r) => r.storage_path), 3600);
    if (links.error) throw links.error;
    urls = links.data.map((l) => l.signedUrl);
  }
  return { property: property.data, images: rows.data.map((r, i) => ({ ...r, url: urls[i] })) };
}

export async function updateProperty(id, changes) {
  const { error } = await requireSupabase().from("properties").update(changes).eq("id", id).select("id").single();
  if (error) throw error;
}

export async function removePropertyImage(image) {
  const db = requireSupabase();
  // The file goes first: its access rules depend on the database row.
  const file = await db.storage.from(BUCKET).remove([image.storage_path]);
  if (file.error) throw file.error;
  const { error } = await db.from("property_images").delete().eq("id", image.id);
  if (error) throw error;
}

// One request for all search results, instead of two requests per card.
export async function getCoverUrls(propertyIds) {
  if (!propertyIds.length) return {};
  const db = requireSupabase();
  const rows = await db.from("property_images").select("property_id, storage_path").in("property_id", propertyIds).order("created_at");
  if (rows.error) throw rows.error;
  const first = {};
  for (const r of rows.data) if (!first[r.property_id]) first[r.property_id] = r.storage_path;
  const paths = Object.values(first);
  if (!paths.length) return {};
  const links = await db.storage.from(BUCKET).createSignedUrls(paths, 3600);
  if (links.error) throw links.error;
  const urlByPath = Object.fromEntries(links.data.map((l) => [l.path, l.signedUrl]));
  return Object.fromEntries(Object.entries(first).map(([id, path]) => [id, urlByPath[path]]));
}

// Admin: delete a listing. Photo files go first, then the row (which removes its enquiries and requests too).
export async function deleteListing(id) {
  const db = requireSupabase();
  const rows = await db.from("property_images").select("storage_path").eq("property_id", id);
  if (rows.error) throw rows.error;
  if (rows.data.length) {
    const files = await db.storage.from(BUCKET).remove(rows.data.map((r) => r.storage_path));
    if (files.error) throw files.error;
  }
  const { error } = await db.from("properties").delete().eq("id", id);
  if (error) throw error;
}
