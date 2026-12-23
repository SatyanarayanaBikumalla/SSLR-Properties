-- ===== 002_listing_approval.sql =====
-- Run once in the Supabase SQL Editor, AFTER schema.sql. Safe to run again.

alter table public.properties add column if not exists rejection_reason text;

-- Create profiles for any accounts that do not have one.
insert into public.profiles (id, full_name, phone)
select u.id, u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'phone'
from auth.users u
on conflict (id) do nothing;

-- Any active signed-in user may submit a listing, but only as 'pending'.
drop policy if exists "providers create own property" on public.properties;
drop policy if exists "users create own pending property" on public.properties;
create policy "users create own pending property" on public.properties
  for insert to authenticated
  with check (owner_id = auth.uid() and public.current_role() is not null and approval_status = 'pending');

-- Only an Admin can approve, reject, verify or give a rejection reason.
create or replace function public.guard_property_review()
returns trigger language plpgsql set search_path = '' as $$
begin
  -- auth.uid() is null in the SQL Editor, which is left unrestricted.
  if auth.uid() is not null and not public.is_admin() then
    if tg_op = 'INSERT' then
      new.approval_status := 'pending';
      new.rejection_reason := null;
      new.verified_at := null;
      new.verified_by := null;
    else
      -- An owner's edit sends the listing back for review.
      new.approval_status := 'pending';
      new.rejection_reason := null;
      new.verified_at := old.verified_at;
      new.verified_by := old.verified_by;
    end if;
  end if;
  new.updated_at := now();
  return new;
end; $$;
drop trigger if exists guard_property_review on public.properties;
create trigger guard_property_review before insert or update on public.properties
for each row execute procedure public.guard_property_review();

-- Customers may only create a 'pending' location request without coordinates.
drop policy if exists "customer requests own location" on public.location_requests;
create policy "customer requests own location" on public.location_requests
  for insert to authenticated
  with check (customer_id = auth.uid() and status = 'pending'
    and exact_latitude is null and exact_longitude is null);

-- ===== 003_owner_contact_requests.sql =====
-- Run once in the Supabase SQL Editor, AFTER schema.sql and 002_listing_approval.sql. Safe to run again.
-- A customer asks for a property owner's number; the Admin sees the customer's number and decides.

create table if not exists public.owner_contact_requests (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  customer_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  requester_name text,
  requester_phone text,
  status text not null default 'pending' check (status in ('pending','shared','rejected')),
  owner_name text,
  owner_phone text,
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (property_id, customer_id)
);

-- The database fills in names and numbers, so the app cannot fake them.
create or replace function public.guard_owner_contact_request()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  owner_record record;
begin
  if tg_op = 'INSERT' then
    new.customer_id := auth.uid();
    select full_name, phone into new.requester_name, new.requester_phone
      from public.profiles where id = new.customer_id;
    if length(regexp_replace(coalesce(new.requester_phone, ''), '\D', '', 'g')) < 10 then
      raise exception 'Add your mobile number on the Account tab first.';
    end if;
    new.status := 'pending';
    new.owner_name := null;
    new.owner_phone := null;
    new.reviewed_by := null;
    new.reviewed_at := null;
    new.created_at := now();
  else
    if new.status = 'shared' then
      select p.full_name, p.phone into owner_record
        from public.properties pr join public.profiles p on p.id = pr.owner_id
        where pr.id = new.property_id;
      new.owner_name := owner_record.full_name;
      new.owner_phone := coalesce(nullif(trim(new.owner_phone), ''), owner_record.phone);
      if length(regexp_replace(coalesce(new.owner_phone, ''), '\D', '', 'g')) < 10 then
        raise exception 'Enter a valid owner mobile number.';
      end if;
    else
      new.owner_name := null;
      new.owner_phone := null;
    end if;
    new.reviewed_by := auth.uid();
    new.reviewed_at := now();
  end if;
  return new;
end; $$;

drop trigger if exists guard_owner_contact_request on public.owner_contact_requests;
create trigger guard_owner_contact_request before insert or update on public.owner_contact_requests
for each row execute procedure public.guard_owner_contact_request();

alter table public.owner_contact_requests enable row level security;
grant select, insert, update on public.owner_contact_requests to authenticated;

drop policy if exists "customer requests owner number" on public.owner_contact_requests;
create policy "customer requests owner number" on public.owner_contact_requests
  for insert to authenticated
  with check (customer_id = auth.uid() and public.current_role() is not null and exists (
    select 1 from public.properties p where p.id = property_id
      and p.approval_status = 'approved' and p.is_active and p.owner_id <> auth.uid()));

drop policy if exists "read own or admin contact requests" on public.owner_contact_requests;
create policy "read own or admin contact requests" on public.owner_contact_requests
  for select to authenticated using (customer_id = auth.uid() or public.is_admin());

drop policy if exists "admin reviews contact requests" on public.owner_contact_requests;
create policy "admin reviews contact requests" on public.owner_contact_requests
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- ===== 004_location_and_enquiries.sql =====
-- Run once in the Supabase SQL Editor, after 003. Safe to run again.

-- Customers may see the status of their own location requests (coordinates exist only once shared).
drop policy if exists "customer reads own location requests" on public.location_requests;
create policy "customer reads own location requests" on public.location_requests
  for select to authenticated using (customer_id = auth.uid());

create or replace function public.guard_location_review()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status = 'shared' then
    if new.exact_latitude is null or new.exact_longitude is null
      or new.exact_latitude not between -90 and 90 or new.exact_longitude not between -180 and 180 then
      raise exception 'Enter valid coordinates.';
    end if;
    new.shared_at := now();
  else
    new.exact_latitude := null;
    new.exact_longitude := null;
    new.shared_at := null;
  end if;
  new.reviewed_by := auth.uid();
  return new;
end; $$;
drop trigger if exists guard_location_review on public.location_requests;
create trigger guard_location_review before update on public.location_requests
for each row execute procedure public.guard_location_review();

-- ===== 005_images_contacts.sql =====
-- Run once after 004. Safe to run again.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('property-images','property-images', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Owners add photos only while the listing is pending, and only inside their own folder.
drop policy if exists "owner adds images" on public.property_images;
create policy "owner adds images" on public.property_images for insert to authenticated with check (
  exists (select 1 from public.properties p where p.id = property_id and p.owner_id = auth.uid() and p.approval_status = 'pending')
  and storage_path like auth.uid()::text || '/' || property_id::text || '/%');

drop policy if exists "upload own property photo" on storage.objects;
create policy "upload own property photo" on storage.objects for insert to authenticated with check (
  bucket_id = 'property-images' and (storage.foldername(objects.name))[1] = auth.uid()::text
  and exists (select 1 from public.properties p where p.id::text = (storage.foldername(objects.name))[2]
    and p.owner_id = auth.uid() and p.approval_status = 'pending'));

-- Readable only when the matching image row is visible (approved listing, owner or staff).
drop policy if exists "read visible property photo" on storage.objects;
create policy "read visible property photo" on storage.objects for select to anon, authenticated using (
  bucket_id = 'property-images' and exists (select 1 from public.property_images i where i.storage_path = objects.name));

alter table public.owner_contact_requests add column if not exists owner_email text;

-- Runs after guard_owner_contact_request (triggers fire in name order).
create or replace function public.set_owner_contact_email()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.owner_email := null;
  if new.status = 'shared' then
    select u.email into new.owner_email from public.properties p
      join auth.users u on u.id = p.owner_id where p.id = new.property_id;
  end if;
  return new;
end; $$;
drop trigger if exists set_owner_contact_email on public.owner_contact_requests;
create trigger set_owner_contact_email before insert or update on public.owner_contact_requests
for each row execute procedure public.set_owner_contact_email();

create or replace function public.admin_property_contacts()
returns table (id uuid, title text, location_text text, approval_status text, owner_name text, owner_phone text, owner_email text)
language sql security definer set search_path = '' as $$
  select p.id, p.title::text, p.location_text::text, p.approval_status::text, f.full_name::text, f.phone::text, u.email::text
  from public.properties p join public.profiles f on f.id = p.owner_id join auth.users u on u.id = p.owner_id
  where public.is_admin() order by p.created_at desc;
$$;
revoke all on function public.admin_property_contacts() from public, anon;
grant execute on function public.admin_property_contacts() to authenticated;

-- ===== 006_edit_properties.sql =====
-- Run once after 005. Safe to run again.
-- Owners may edit their own listings (the existing trigger sends an owner's edit back to 'pending').
drop policy if exists "owner update own pending or staff" on public.properties;
drop policy if exists "owner or admin update property" on public.properties;
create policy "owner or admin update property" on public.properties for update to authenticated
  using ((owner_id = auth.uid() and public.current_role() is not null) or public.is_admin())
  with check ((owner_id = auth.uid() and public.current_role() is not null) or public.is_admin());

drop policy if exists "admin adds images" on public.property_images;
create policy "admin adds images" on public.property_images for insert to authenticated with check (
  public.is_admin() and exists (select 1 from public.properties p where p.id = property_id
    and storage_path like p.owner_id::text || '/' || p.id::text || '/%'));

drop policy if exists "admin uploads property photo" on storage.objects;
create policy "admin uploads property photo" on storage.objects for insert to authenticated
  with check (bucket_id = 'property-images' and public.is_admin());

drop policy if exists "delete property photo" on storage.objects;
create policy "delete property photo" on storage.objects for delete to authenticated using (
  bucket_id = 'property-images' and (public.is_admin() or (storage.foldername(objects.name))[1] = auth.uid()::text));

-- ===== 007_services_promo_feedback.sql =====
-- Run once after 006. Safe to run again.

-- 1. New listing types share the properties table (same approval, photos, edit and enquiry flow).
alter table public.properties drop constraint if exists properties_category_check;
alter table public.properties add constraint properties_category_check check (category in (
  'independent_house','plot','apartment','commercial','villa','under_construction','completed_apartment',
  'interior_decoration','packers_movers','legal_advice'));

-- 2. Tidy-up: this policy is covered by "customer reads own location requests" (004).
drop policy if exists "customer reads only shared own location request" on public.location_requests;

create index if not exists properties_search_idx on public.properties (approval_status, is_active, category);
create index if not exists properties_owner_idx on public.properties (owner_id);
create index if not exists enquiries_property_idx on public.enquiries (property_id);
create index if not exists enquiries_customer_idx on public.enquiries (customer_id);
create index if not exists contact_requests_status_idx on public.owner_contact_requests (status);

-- 3. An enquiry also queues a request for the owner's contact details; Admin shares it in one tap.
create or replace function public.enquiry_requests_owner_contact()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.properties p where p.id = new.property_id and p.owner_id <> new.customer_id) then
    begin
      insert into public.owner_contact_requests (property_id) values (new.property_id) on conflict do nothing;
    exception when others then null;  -- e.g. the customer has no mobile number yet; the enquiry itself still succeeds
    end;
  end if;
  return new;
end; $$;
drop trigger if exists enquiry_requests_owner_contact on public.enquiries;
create trigger enquiry_requests_owner_contact after insert on public.enquiries
for each row execute procedure public.enquiry_requests_owner_contact();

-- 4. Feedback from any signed-in user (customers and service owners).
create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  message text not null check (length(message) between 1 and 1000),
  created_at timestamptz not null default now()
);
alter table public.feedback enable row level security;
grant select, insert on public.feedback to authenticated;
drop policy if exists "send feedback" on public.feedback;
create policy "send feedback" on public.feedback for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "read own or admin feedback" on public.feedback;
create policy "read own or admin feedback" on public.feedback for select to authenticated using (user_id = auth.uid() or public.is_admin());

-- 5. Promo codes: discount for the customer, commission for the Admin, both on the final deal amount.
create table if not exists public.promo_codes (
  code text primary key check (code = upper(code) and length(code) between 3 and 20),
  discount_percent numeric(5,2) not null check (discount_percent between 0 and 100),
  commission_percent numeric(5,2) not null check (commission_percent between 0 and 100),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.promo_redemptions (
  id uuid primary key default gen_random_uuid(),
  code text not null references public.promo_codes(code),
  customer_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  property_id uuid not null references public.properties(id) on delete cascade,
  discount_percent numeric(5,2) not null,
  commission_percent numeric(5,2) not null,
  status text not null default 'applied' check (status in ('applied','completed')),
  deal_amount numeric(14,2), discount_amount numeric(14,2), commission_amount numeric(14,2),
  created_at timestamptz not null default now(), completed_at timestamptz,
  unique (customer_id, property_id)
);
alter table public.promo_codes enable row level security;
alter table public.promo_redemptions enable row level security;
grant select, insert, update on public.promo_codes to authenticated;
grant select on public.promo_redemptions to authenticated;
drop policy if exists "admin manages promo codes" on public.promo_codes;
create policy "admin manages promo codes" on public.promo_codes for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "read own or admin redemptions" on public.promo_redemptions;
create policy "read own or admin redemptions" on public.promo_redemptions for select to authenticated using (customer_id = auth.uid() or public.is_admin());

create or replace function public.apply_promo_code(p_code text, p_property uuid)
returns numeric language plpgsql security definer set search_path = '' as $$
declare c public.promo_codes;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  select * into c from public.promo_codes where code = upper(trim(p_code)) and is_active;
  if not found then raise exception 'Invalid or expired code.'; end if;
  if not exists (select 1 from public.properties where id = p_property and approval_status = 'approved'
                 and is_active and owner_id <> auth.uid()) then
    raise exception 'This code cannot be used on this listing.';
  end if;
  insert into public.promo_redemptions (code, customer_id, property_id, discount_percent, commission_percent)
  values (c.code, auth.uid(), p_property, c.discount_percent, c.commission_percent);
  return c.discount_percent;
exception when unique_violation then raise exception 'You already applied a code to this listing.';
end; $$;

create or replace function public.complete_promo_redemption(p_id uuid, p_amount numeric)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Admin only.'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Enter the final deal amount.'; end if;
  update public.promo_redemptions set status = 'completed', deal_amount = p_amount,
    discount_amount = round(p_amount * discount_percent / 100, 2),
    commission_amount = round(p_amount * commission_percent / 100, 2), completed_at = now()
  where id = p_id and status = 'applied';
  if not found then raise exception 'Already completed or not found.'; end if;
end; $$;
revoke all on function public.apply_promo_code(text, uuid), public.complete_promo_redemption(uuid, numeric) from public, anon;
grant execute on function public.apply_promo_code(text, uuid), public.complete_promo_redemption(uuid, numeric) to authenticated;

-- ===== 008_hardening.sql =====
-- Run once after 007. Safe to run again.

-- At most 6 photos per listing, enforced by the database (the app limit alone can be bypassed).
create or replace function public.limit_property_images()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.property_images where property_id = new.property_id) >= 6 then
    raise exception 'A listing can have at most 6 photos.';
  end if;
  return new;
end; $$;
drop trigger if exists limit_property_images on public.property_images;
create trigger limit_property_images before insert on public.property_images
for each row execute procedure public.limit_property_images();

-- Sanity limits. NOT VALID checks only new and changed rows, so old data cannot block this script.
alter table public.properties drop constraint if exists properties_values_check;
alter table public.properties add constraint properties_values_check check (
  (price is null or price >= 0) and (area_sqft is null or area_sqft >= 0) and (bedrooms is null or bedrooms >= 0)
  and length(title) <= 200 and length(location_text) <= 200 and (description is null or length(description) <= 5000)) not valid;
alter table public.profiles drop constraint if exists profiles_phone_check;
alter table public.profiles add constraint profiles_phone_check check (phone is null or phone ~ '^\+?[0-9 -]{10,15}$') not valid;
alter table public.enquiries drop constraint if exists enquiries_message_check;
alter table public.enquiries add constraint enquiries_message_check check (message is null or length(message) <= 1000) not valid;

-- ===== 009_blocking_delete_offers.sql =====
-- Run once after 008. Safe to run again.

-- 1. Buy / sell: every listing is an offer (I sell, rent out, provide) or a need (I want to buy, rent, hire).
alter table public.properties add column if not exists offer_type text not null default 'offer' check (offer_type in ('offer','need'));
create index if not exists properties_offer_idx on public.properties (offer_type);

-- 2. Up to 10 photos per listing.
create or replace function public.limit_property_images()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.property_images where property_id = new.property_id) >= 10 then
    raise exception 'A listing can have at most 10 photos.';
  end if;
  return new;
end; $$;

-- 3. Deleting a listing also deletes its enquiries and location requests.
alter table public.enquiries drop constraint if exists enquiries_property_id_fkey;
alter table public.enquiries add constraint enquiries_property_id_fkey foreign key (property_id) references public.properties(id) on delete cascade;
alter table public.location_requests drop constraint if exists location_requests_property_id_fkey;
alter table public.location_requests add constraint location_requests_property_id_fkey foreign key (property_id) references public.properties(id) on delete cascade;

-- 4. Blocking suspected fraud.
create table if not exists public.blocked_users (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  full_name text, phone text, phone_digits text, email text, reason text,
  blocked_by uuid references public.profiles(id),
  is_active boolean not null default true,
  created_at timestamptz not null default now(), unblocked_at timestamptz
);
create index if not exists blocked_users_digits_idx on public.blocked_users (phone_digits) where is_active;
alter table public.blocked_users enable row level security;
grant select on public.blocked_users to authenticated;
drop policy if exists "admin reads blocked users" on public.blocked_users;
create policy "admin reads blocked users" on public.blocked_users for select to authenticated using (public.is_admin());

create or replace function public.admin_block_user(p_user uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare u record;
begin
  if not public.is_admin() then raise exception 'Admin only.'; end if;
  select f.id, f.full_name, f.phone, f.role, a.email into u
    from public.profiles f join auth.users a on a.id = f.id where f.id = p_user;
  if not found then raise exception 'User not found.'; end if;
  if u.role in ('admin','moderator') then raise exception 'Staff accounts cannot be blocked.'; end if;
  if exists (select 1 from public.blocked_users where user_id = p_user and is_active) then raise exception 'Already blocked.'; end if;
  insert into public.blocked_users (user_id, full_name, phone, phone_digits, email, reason, blocked_by)
  values (u.id, u.full_name, u.phone, nullif(right(regexp_replace(coalesce(u.phone, ''), '\D', '', 'g'), 10), ''),
          u.email, nullif(trim(p_reason), ''), auth.uid());
  update public.profiles set is_active = false where id = p_user;
  update public.properties set approval_status = 'rejected', rejection_reason = 'Removed after a fraud report'
    where owner_id = p_user and approval_status <> 'rejected';
end; $$;

create or replace function public.admin_unblock_user(p_block uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid;
begin
  if not public.is_admin() then raise exception 'Admin only.'; end if;
  update public.blocked_users set is_active = false, unblocked_at = now()
    where id = p_block and is_active returning user_id into uid;
  if not found then raise exception 'Not found or already unblocked.'; end if;
  update public.profiles set is_active = true where id = uid;
end; $$;
revoke all on function public.admin_block_user(uuid, text), public.admin_unblock_user(uuid) from public, anon;
grant execute on function public.admin_block_user(uuid, text), public.admin_unblock_user(uuid) to authenticated;

-- A new account that uses a blocked number or email is created already blocked.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare digits text := right(regexp_replace(coalesce(new.raw_user_meta_data ->> 'phone', ''), '\D', '', 'g'), 10);
begin
  insert into public.profiles (id, full_name, phone, is_active)
  values (new.id, new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'phone',
    not exists (select 1 from public.blocked_users b where b.is_active
      and ((digits <> '' and b.phone_digits = digits) or lower(b.email) = lower(new.email))));
  return new;
end; $$;

-- Blocked (inactive) accounts can no longer enquire, request, send feedback or use promo codes.
drop policy if exists "customer creates enquiry" on public.enquiries;
create policy "customer creates enquiry" on public.enquiries for insert to authenticated with check (
  customer_id = auth.uid() and public.current_role() is not null
  and exists (select 1 from public.properties p where p.id = property_id and p.approval_status = 'approved' and p.is_active));
drop policy if exists "customer requests own location" on public.location_requests;
create policy "customer requests own location" on public.location_requests for insert to authenticated with check (
  customer_id = auth.uid() and public.current_role() is not null and status = 'pending'
  and exact_latitude is null and exact_longitude is null);
drop policy if exists "send feedback" on public.feedback;
create policy "send feedback" on public.feedback for insert to authenticated with check (user_id = auth.uid() and public.current_role() is not null);

create or replace function public.apply_promo_code(p_code text, p_property uuid)
returns numeric language plpgsql security definer set search_path = '' as $$
declare c public.promo_codes;
begin
  if auth.uid() is null or public.current_role() is null then raise exception 'Sign in with an active account first.'; end if;
  select * into c from public.promo_codes where code = upper(trim(p_code)) and is_active;
  if not found then raise exception 'Invalid or expired code.'; end if;
  if not exists (select 1 from public.properties where id = p_property and approval_status = 'approved'
                 and is_active and owner_id <> auth.uid()) then
    raise exception 'This code cannot be used on this listing.';
  end if;
  insert into public.promo_redemptions (code, customer_id, property_id, discount_percent, commission_percent)
  values (c.code, auth.uid(), p_property, c.discount_percent, c.commission_percent);
  return c.discount_percent;
exception when unique_violation then raise exception 'You already applied a code to this listing.';
end; $$;

-- 5. Admin property list also returns the owner id (needed to block an owner).
drop function if exists public.admin_property_contacts();
create function public.admin_property_contacts()
returns table (id uuid, owner_id uuid, title text, location_text text, approval_status text, owner_name text, owner_phone text, owner_email text)
language sql security definer set search_path = '' as $$
  select p.id, p.owner_id, p.title::text, p.location_text::text, p.approval_status::text, f.full_name::text, f.phone::text, u.email::text
  from public.properties p join public.profiles f on f.id = p.owner_id join auth.users u on u.id = p.owner_id
  where public.is_admin() order by p.created_at desc;
$$;
revoke all on function public.admin_property_contacts() from public, anon;
grant execute on function public.admin_property_contacts() to authenticated;

