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
