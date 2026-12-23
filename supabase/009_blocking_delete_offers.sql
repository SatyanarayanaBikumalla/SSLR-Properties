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
