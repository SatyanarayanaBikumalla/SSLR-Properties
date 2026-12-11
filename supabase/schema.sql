-- SSLR Properties initial schema. Run in Supabase SQL Editor.
-- IMPORTANT: This script creates secure default roles. It does NOT make the first signup an Admin.
create extension if not exists pgcrypto;

create type public.app_role as enum ('customer','provider','admin','moderator');
create type public.approval_state as enum ('pending','approved','rejected');
create type public.listing_status as enum ('for_sale','on_hold','completed','sold','for_rent','rented','inactive');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  role public.app_role not null default 'customer',
  preferred_language text not null default 'en' check (preferred_language in ('en','te','hi','ta','kn')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.properties (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id),
  title text not null,
  description text,
  category text not null check (category in ('independent_house','plot','apartment','commercial','villa','under_construction','completed_apartment')),
  listing_status public.listing_status not null default 'for_sale',
  approval_status public.approval_state not null default 'pending',
  price numeric(14,2),
  area_sqft numeric(12,2),
  bedrooms integer,
  facing text,
  location_text text not null,
  is_active boolean not null default true,
  verified_at timestamptz,
  verified_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.property_images (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  storage_path text not null,
  caption text,
  created_at timestamptz not null default now()
);

create table public.enquiries (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id),
  customer_id uuid not null references public.profiles(id),
  assigned_to uuid references public.profiles(id),
  message text,
  created_at timestamptz not null default now()
);
create table public.enquiry_events (
  id uuid primary key default gen_random_uuid(),
  enquiry_id uuid not null references public.enquiries(id) on delete cascade,
  status text not null check (status in ('new','contacted','site_visit_scheduled','site_visited','negotiation','purchased_customer_confirmed','deal_closed_admin_verified','rejected','not_interested','no_response','deal_cancelled')),
  note text,
  updated_by uuid not null default auth.uid() references public.profiles(id),
  created_at timestamptz not null default now()
);

create table public.location_requests (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id),
  customer_id uuid not null default auth.uid() references public.profiles(id),
  message text,
  status text not null default 'pending' check (status in ('pending','shared','rejected')),
  admin_note text,
  exact_latitude double precision,
  exact_longitude double precision,
  shared_at timestamptz,
  reviewed_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create table public.service_requests (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null default auth.uid() references public.profiles(id),
  provider_id uuid references public.profiles(id),
  service_type text not null check (service_type in ('packers_movers','interiors','legal_advice','document_writers','other')),
  description text,
  preferred_date date,
  status text not null default 'new' check (status in ('new','assigned','provider_contacted','quotation_sent','scheduled','in_progress','completed','rejected','cancelled','customer_not_responding')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.service_updates (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.service_requests(id) on delete cascade,
  status text not null,
  customer_message text not null,
  created_by uuid not null default auth.uid() references public.profiles(id),
  created_at timestamptz not null default now()
);

create table public.favorites (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null default auth.uid() references public.profiles(id),
  property_id uuid not null references public.properties(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(customer_id, property_id)
);
create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null default auth.uid() references public.profiles(id),
  subject text not null,
  description text not null,
  status text not null default 'open' check (status in ('open','in_progress','resolved','closed')),
  created_at timestamptz not null default now()
);
create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid default auth.uid() references public.profiles(id),
  action text not null,
  table_name text not null,
  record_id text,
  details jsonb,
  created_at timestamptz not null default now()
);

-- New signups always receive customer role. Never accept role from client metadata.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, phone)
  values (new.id, new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'phone');
  return new;
end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

create or replace function public.current_role()
returns public.app_role language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = (select auth.uid()) and is_active = true;
$$;
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(public.current_role() = 'admin', false);
$$;
create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(public.current_role() in ('admin','moderator'), false);
$$;

alter table public.profiles enable row level security;
alter table public.properties enable row level security;
alter table public.property_images enable row level security;
alter table public.enquiries enable row level security;
alter table public.enquiry_events enable row level security;
alter table public.location_requests enable row level security;
alter table public.service_requests enable row level security;
alter table public.service_updates enable row level security;
alter table public.favorites enable row level security;
alter table public.support_tickets enable row level security;
alter table public.audit_logs enable row level security;

create policy "profiles read self or staff" on public.profiles for select to authenticated using (id = auth.uid() or public.is_staff());
create policy "profiles update self safe fields" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid() and role = public.current_role());
create policy "staff manage profiles" on public.profiles for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "published properties visible" on public.properties for select to anon, authenticated using (approval_status = 'approved' and is_active = true or owner_id = auth.uid() or public.is_staff());
create policy "providers create own property" on public.properties for insert to authenticated with check (owner_id = auth.uid() and public.current_role() in ('provider','admin') and approval_status = 'pending');
create policy "owner update own pending or staff" on public.properties for update to authenticated using ((owner_id = auth.uid() and approval_status <> 'approved') or public.is_admin()) with check ((owner_id = auth.uid() and approval_status <> 'approved') or public.is_admin());
create policy "admin delete properties" on public.properties for delete to authenticated using (public.is_admin());

create policy "property images visible with listing" on public.property_images for select to anon, authenticated using (exists(select 1 from public.properties p where p.id = property_id and ((p.approval_status='approved' and p.is_active) or p.owner_id=auth.uid() or public.is_staff())));
create policy "owner adds images" on public.property_images for insert to authenticated with check (exists(select 1 from public.properties p where p.id=property_id and p.owner_id=auth.uid()));
create policy "owner or admin deletes images" on public.property_images for delete to authenticated using (exists(select 1 from public.properties p where p.id=property_id and (p.owner_id=auth.uid() or public.is_admin())));

create policy "customer creates enquiry" on public.enquiries for insert to authenticated with check (customer_id=auth.uid() and exists(select 1 from public.properties p where p.id=property_id and p.approval_status='approved' and p.is_active));
create policy "customer staff or assigned provider reads enquiry" on public.enquiries for select to authenticated using (customer_id=auth.uid() or public.is_staff() or assigned_to=auth.uid());
create policy "admin assigns enquiry" on public.enquiries for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "enquiry events visible to parties" on public.enquiry_events for select to authenticated using (exists(select 1 from public.enquiries e where e.id=enquiry_id and (e.customer_id=auth.uid() or e.assigned_to=auth.uid() or public.is_staff())));
create policy "staff add enquiry events" on public.enquiry_events for insert to authenticated with check (public.is_staff() or exists(select 1 from public.enquiries e where e.id=enquiry_id and e.assigned_to=auth.uid()));

-- Location coordinates remain hidden on ordinary property queries by app convention;
-- exact coordinates are returned only through location request rows after Admin shares.
create policy "customer requests own location" on public.location_requests for insert to authenticated with check (customer_id=auth.uid());
create policy "admin reads all location requests" on public.location_requests for select to authenticated using (public.is_admin());
create policy "customer reads only shared own location request" on public.location_requests for select to authenticated using (customer_id=auth.uid() and status='shared');
create policy "admin reviews location requests" on public.location_requests for update to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "customer creates service request" on public.service_requests for insert to authenticated with check (customer_id=auth.uid());
create policy "service parties read request" on public.service_requests for select to authenticated using (customer_id=auth.uid() or provider_id=auth.uid() or public.is_staff());
create policy "admin assigns and updates service" on public.service_requests for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "provider updates assigned service" on public.service_requests for update to authenticated using (provider_id=auth.uid()) with check (provider_id=auth.uid());
create policy "service updates visible to parties" on public.service_updates for select to authenticated using (exists(select 1 from public.service_requests r where r.id=request_id and (r.customer_id=auth.uid() or r.provider_id=auth.uid() or public.is_staff())));
create policy "staff or assigned provider posts service updates" on public.service_updates for insert to authenticated with check (public.is_staff() or exists(select 1 from public.service_requests r where r.id=request_id and r.provider_id=auth.uid()));

create policy "customer manages own favorites" on public.favorites for all to authenticated using (customer_id=auth.uid()) with check (customer_id=auth.uid());
create policy "customer manages own tickets" on public.support_tickets for all to authenticated using (customer_id=auth.uid() or public.is_staff()) with check (customer_id=auth.uid() or public.is_staff());
create policy "admin reads audit logs" on public.audit_logs for select to authenticated using (public.is_admin());

-- Bootstrap the first Admin safely:
-- 1) Sign up using the app, then confirm email if enabled.
-- 2) In Supabase SQL Editor run the statement below with your actual login email.
-- UPDATE public.profiles SET role='admin' WHERE id=(SELECT id FROM auth.users WHERE email='YOUR_LOGIN_EMAIL');
-- Never expose the service_role/secret key in the mobile app.
