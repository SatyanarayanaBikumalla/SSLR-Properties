import { requireSupabase } from '../lib/supabase';

// Returns the signed-in user's id, or throws if nobody is signed in.
async function currentUserId() {
  const { data: { user } } = await requireSupabase().auth.getUser();
  if (!user) throw new Error('Please sign in first.');
  return user.id;
}

// Authentication
export async function registerUser({ email, password, fullName, phone }) {
  const db = requireSupabase();
  const { data, error } = await db.auth.signUp({
    email, password,
    options: { data: { full_name: fullName, phone } },
  });
  if (error) throw error;
  return data;
}
export async function loginUser({ email, password }) {
  const { data, error } = await requireSupabase().auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}
export async function logoutUser() {
  const { error } = await requireSupabase().auth.signOut();
  if (error) throw error;
}

// Profiles and language preferences
export async function getMyProfile() {
  const { data: { user } } = await requireSupabase().auth.getUser();
  if (!user) return null;
  const { data, error } = await requireSupabase().from('profiles').select('*').eq('id', user.id).single();
  if (error) throw error;
  return data;
}
export async function saveLanguagePreference(language) {
  const { data: { user } } = await requireSupabase().auth.getUser();
  if (!user) throw new Error('Please sign in first.');
  const { error } = await requireSupabase().from('profiles').update({ preferred_language: language }).eq('id', user.id);
  if (error) throw error;
}

// Property listings: new listings are submitted as pending; Admin must approve.
export async function submitProperty(property) {
  // owner_id is required by the schema and by RLS. approval_status defaults to 'pending'.
  const ownerId = await currentUserId();
  const { data, error } = await requireSupabase().from('properties').insert({ ...property, owner_id: ownerId }).select().single();
  if (error) throw error;
  return data;
}
export async function searchPublishedProperties({ categories, location, maxPrice, listingStatus } = {}) {
  let query = requireSupabase().from('properties').select('*').eq('approval_status', 'approved').eq('is_active', true);
  if (categories) query = query.in('category', categories);
  if (listingStatus) query = query.eq('listing_status', listingStatus);
  // Every word must appear in the title, location or description, in any order.
  for (const word of searchWords(location)) {
    query = query.or(['title', 'location_text', 'description'].map((c) => `${c}.ilike."%${word}%"`).join(','));
  }
  if (maxPrice) query = query.lte('price', maxPrice);
  const { data, error } = await query.order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}
export function searchWords(text) {
  return (text || '').toLowerCase().replace(/[,()%*_"\\]/g, ' ').split(/\s+/).filter(Boolean).slice(0, 6);
}
export async function getMyProperties() {
  const ownerId = await currentUserId();
  const { data, error } = await requireSupabase().from('properties').select('*').eq('owner_id', ownerId).order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

// Admin review. Row Level Security rejects these changes from anyone who is not an Admin.
export async function getPropertiesForReview(status) {
  const { data, error } = await requireSupabase().from('properties')
    .select('*, owner:profiles!properties_owner_id_fkey(full_name, phone)')
    .eq('approval_status', status).order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}
export async function reviewProperty(propertyId, status, reason = '') {
  const adminId = await currentUserId();
  const approved = status === 'approved';
  const { error } = await requireSupabase().from('properties').update({
    approval_status: status,
    rejection_reason: approved ? null : reason.trim() || null,
    verified_at: approved ? new Date().toISOString() : null,
    verified_by: approved ? adminId : null,
  }).eq('id', propertyId).select('id').single();
  if (error) throw error;
}
export async function updateMyProperty(propertyId, changes) {
  const { data, error } = await requireSupabase().from('properties').update(changes).eq('id', propertyId).select().single();
  if (error) throw error;
  return data;
}

// Enquiries and follow-up status. Customer creates; Admin/assigned staff update workflow.
export async function createEnquiry({ propertyId, message }) {
  // customer_id is NOT NULL with no default in the schema, so it must be sent.
  const customerId = await currentUserId();
  const { data, error } = await requireSupabase().from('enquiries').insert({ property_id: propertyId, customer_id: customerId, message }).select().single();
  if (error) throw error;
  return data;
}
export async function updateEnquiryStatus(enquiryId, status, note = '') {
  const { data, error } = await requireSupabase().from('enquiry_events').insert({ enquiry_id: enquiryId, status, note }).select().single();
  if (error) throw error;
  return data;
}

// Exact coordinates are only readable after Admin shares the location request.
export async function requestExactLocation(propertyId, message = '') {
  // No .select() here: customers may only read 'shared' rows, so reading back a new
  // 'pending' row would fail the RLS check even though the insert itself is allowed.
  const { error } = await requireSupabase().from('location_requests').insert({ property_id: propertyId, message });
  if (error) throw error;
  return { property_id: propertyId, status: 'pending' };
}
export async function getMySharedLocations() {
  const { data, error } = await requireSupabase().from('location_requests').select('id,property_id,status,shared_at,exact_latitude,exact_longitude,properties(title,location_text)').eq('status', 'shared').order('shared_at', { ascending: false });
  if (error) throw error;
  return data;
}

// Service workflow
export async function createServiceRequest({ service_type, description, preferred_date }) {
  const { data, error } = await requireSupabase().from('service_requests').insert({ service_type, description, preferred_date }).select().single();
  if (error) throw error;
  return data;
}
export async function addServiceUpdate(requestId, status, customerMessage) {
  const { data, error } = await requireSupabase().from('service_updates').insert({ request_id: requestId, status, customer_message: customerMessage }).select().single();
  if (error) throw error;
  return data;
}

// Favorites
export async function setFavorite(propertyId, isFavorite) {
  const db = requireSupabase();
  if (isFavorite) {
    const { error } = await db.from('favorites').insert({ property_id: propertyId });
    if (error && error.code !== '23505') throw error;
  } else {
    const { error } = await db.from('favorites').delete().eq('property_id', propertyId);
    if (error) throw error;
  }
}
