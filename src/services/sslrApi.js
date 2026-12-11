import { requireSupabase } from '../lib/supabase';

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
  const { data, error } = await requireSupabase().from('properties').insert({ ...property, status: 'pending_approval' }).select().single();
  if (error) throw error;
  return data;
}
export async function searchPublishedProperties({ category, location, maxPrice } = {}) {
  let query = requireSupabase().from('properties').select('*').eq('approval_status', 'approved').eq('is_active', true);
  if (category) query = query.eq('category', category);
  if (location) query = query.ilike('location_text', `%${location}%`);
  if (maxPrice) query = query.lte('price', maxPrice);
  const { data, error } = await query.order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}
export async function updateMyProperty(propertyId, changes) {
  const { data, error } = await requireSupabase().from('properties').update(changes).eq('id', propertyId).select().single();
  if (error) throw error;
  return data;
}

// Enquiries and follow-up status. Customer creates; Admin/assigned staff update workflow.
export async function createEnquiry({ propertyId, message }) {
  const { data, error } = await requireSupabase().from('enquiries').insert({ property_id: propertyId, message }).select().single();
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
  const { data, error } = await requireSupabase().from('location_requests').insert({ property_id: propertyId, message }).select('id,property_id,status,created_at').single();
  if (error) throw error;
  return data;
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
