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
