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
