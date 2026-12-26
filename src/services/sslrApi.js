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
export async function searchPublishedProperties({ categories, location, maxPrice, listingStatus, offerType, bhk, minPrice, includeSold } = {}) {
  let query = requireSupabase().from('properties').select('*').eq('approval_status', 'approved').eq('is_active', true);
  if (categories) query = query.in('category', categories);
  if (listingStatus) query = query.eq('listing_status', listingStatus);
  if (offerType) query = query.eq('offer_type', offerType);
  // Every word must appear in the title, location or description, in any order.
  for (const word of searchWords(location)) {
    query = query.or(['title', 'location_text', 'description'].map((c) => `${c}.ilike."%${word}%"`).join(','));
  }
  if (!includeSold) query = query.not('listing_status', 'in', '(sold,rented,completed)');
  if (bhk) query = bhk >= 4 ? query.gte('bedrooms', 4) : query.eq('bedrooms', bhk);
  if (minPrice) query = query.gte('price', minPrice);
  if (maxPrice) query = query.lte('price', maxPrice);
  const { data, error } = await query.order('created_at', { ascending: false }).limit(60);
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
  // Asking twice about the same listing returns the first enquiry instead of creating a duplicate.
  const existing = await requireSupabase().from('enquiries').select('*').eq('property_id', propertyId).eq('customer_id', customerId).is('closed_at', null).limit(1);
  if (existing.error) throw existing.error;
  if (existing.data.length) return existing.data[0];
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

// Owner number requests. The database fills in the requester's and owner's numbers.
export const isValidPhone = (phone) => /^\+?\d{10,13}$/.test(String(phone || '').replace(/[\s-]/g, ''));

export async function updateMyPhone(phone) {
  const id = await currentUserId();
  const { error } = await requireSupabase().from('profiles').update({ phone }).eq('id', id);
  if (error) throw error;
}
export async function requestOwnerNumber(propertyId) {
  const { error } = await requireSupabase().from('owner_contact_requests').insert({ property_id: propertyId });
  // 23505: this user has already asked about this property.
  if (error && error.code !== '23505') throw error;
}
export async function getMyContactRequests() {
  // Filter by user so an Admin does not see everyone's requests here.
  const customerId = await currentUserId();
  const { data, error } = await requireSupabase().from('owner_contact_requests')
    .select('*, property:properties(title, location_text)')
    .eq('customer_id', customerId).is('closed_at', null).order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}
export async function getContactRequestsForReview(status) {
  const { data, error } = await requireSupabase().from('owner_contact_requests')
    .select('*, property:properties(title, location_text, owner:profiles!properties_owner_id_fkey(full_name, phone))')
    .eq('status', status).order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}
export async function reviewContactRequest(requestId, status, ownerPhone) {
  const changes = ownerPhone ? { status, owner_phone: ownerPhone } : { status };
  const { error } = await requireSupabase().from('owner_contact_requests')
    .update(changes).eq('id', requestId).select('id').single();
  if (error) throw error;
}
export async function countPendingContactRequests() {
  const counts = await Promise.all(['owner_contact_requests', 'location_requests'].map(async (table) => {
    const { count, error } = await requireSupabase().from(table)
      .select('id', { count: 'exact', head: true }).eq('status', 'pending');
    if (error) throw error;
    return count || 0;
  }));
  return counts[0] + counts[1];
}

// Location requests and enquiries: customer status and Admin follow-up.
export async function getMyLocationRequests() {
  const customerId = await currentUserId();
  const { data, error } = await requireSupabase().from('location_requests')
    .select('*, property:properties(title)').eq('customer_id', customerId).is('closed_at', null).order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}
export async function getLocationRequestsForReview(status) {
  const { data, error } = await requireSupabase().from('location_requests')
    .select('*, property:properties(title, location_text), customer:profiles!location_requests_customer_id_fkey(full_name, phone)')
    .eq('status', status).order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}
export async function reviewLocationRequest(id, status, coords) {
  const { error } = await requireSupabase().from('location_requests')
    .update({ status, exact_latitude: coords?.lat ?? null, exact_longitude: coords?.lng ?? null })
    .eq('id', id).select('id').single();
  if (error) throw error;
}
// Row Level Security returns all enquiries to Admin; customerOnly limits to the signed-in user's own.
export async function getEnquiries({ customerOnly } = {}) {
  let query = requireSupabase().from('enquiries')
    .select('*, property:properties(title, price, owner:profiles!properties_owner_id_fkey(full_name, phone)), customer:profiles!enquiries_customer_id_fkey(full_name, phone), events:enquiry_events(status, created_at)')
    .order('created_at', { ascending: false });
  if (customerOnly) query = query.eq('customer_id', await currentUserId()).is('closed_at', null);
  const { data, error } = await query;
  if (error) throw error;
  return data.map((e) => ({
    ...e,
    status: [...(e.events || [])].sort((a, b) => b.created_at.localeCompare(a.created_at))[0]?.status || 'new',
  }));
}

// Promo codes
export async function applyPromoCode(code, propertyId) {
  const { data, error } = await requireSupabase().rpc('apply_promo_code', { p_code: code, p_property: propertyId });
  if (error) throw error;
  return data;
}
export async function getMyRedemptions() {
  const customerId = await currentUserId();
  const { data, error } = await requireSupabase().from('promo_redemptions')
    .select('*, property:properties(title)').eq('customer_id', customerId).order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}
export async function getPromoCodes() {
  const { data, error } = await requireSupabase().from('promo_codes').select('*').order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}
export async function createPromoCode({ code, discount, commission }) {
  const { error } = await requireSupabase().from('promo_codes')
    .insert({ code: code.trim().toUpperCase(), discount_percent: discount, commission_percent: commission });
  if (error) throw error;
}
export async function setPromoActive(code, isActive) {
  const { error } = await requireSupabase().from('promo_codes').update({ is_active: isActive }).eq('code', code);
  if (error) throw error;
}
export async function getRedemptions() {
  const { data, error } = await requireSupabase().from('promo_redemptions')
    .select('*, property:properties(title), customer:profiles!promo_redemptions_customer_id_fkey(full_name, phone)')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}
export async function completeRedemption(id, amount) {
  const { error } = await requireSupabase().rpc('complete_promo_redemption', { p_id: id, p_amount: amount });
  if (error) throw error;
}

// Feedback
export async function sendFeedback(rating, message) {
  const { error } = await requireSupabase().from('feedback').insert({ rating, message });
  if (error) throw error;
}
export async function getFeedback() {
  const { data, error } = await requireSupabase().from('feedback')
    .select('*, user:profiles!feedback_user_id_fkey(full_name, phone, role)').order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

// Admin: share the owner's contact with the person who enquired (uses the request the enquiry created).
export async function shareOwnerContact(propertyId, customerId) {
  const { data, error } = await requireSupabase().from('owner_contact_requests').select('id')
    .eq('property_id', propertyId).eq('customer_id', customerId).is('closed_at', null).maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('No contact request exists for this enquiry. The customer may need to add a mobile number.');
  await reviewContactRequest(data.id, 'shared');
}

// Fraud control (Admin only; the database refuses anyone else)
export async function blockUser(userId, reason) {
  const { error } = await requireSupabase().rpc('admin_block_user', { p_user: userId, p_reason: reason || '' });
  if (error) throw error;
}
export async function unblockUser(blockId) {
  const { error } = await requireSupabase().rpc('admin_unblock_user', { p_block: blockId });
  if (error) throw error;
}
export async function getBlockedUsers() {
  const { data, error } = await requireSupabase().from('blocked_users')
    .select('*, blocker:profiles!blocked_users_blocked_by_fkey(full_name)').order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}
export async function getMyRedemptionFor(propertyId) {
  const customerId = await currentUserId();
  const { data, error } = await requireSupabase().from('promo_redemptions').select('code, discount_percent, status, discount_amount')
    .eq('property_id', propertyId).eq('customer_id', customerId).maybeSingle();
  if (error) throw error;
  return data;
}

// One-time access: shared details are closed once the customer goes Home or signs out.
export async function closeMyRequests(contacts, locations) {
  const { error } = await requireSupabase().rpc('close_my_requests', { p_contacts: contacts, p_locations: locations });
  if (error) throw error;
}
export async function setSold(id, listingStatus) {
  const { error } = await requireSupabase().from('properties').update({ listing_status: listingStatus }).eq('id', id).select('id').single();
  if (error) throw error;
}
export async function getListingStatuses() {
  const { data, error } = await requireSupabase().from('properties').select('id,listing_status');
  if (error) throw error;
  return Object.fromEntries(data.map((p) => [p.id, p.listing_status]));
}

// Enquiry shows the owner's details at once, without Admin approval.
export async function revealOwnerContact(propertyId) {
  const { data, error } = await requireSupabase().rpc('reveal_owner_contact', { p_property: propertyId });
  if (error) throw error;
  return data;
}
