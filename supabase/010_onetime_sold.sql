-- Run once after 009. Safe to run again.
alter table public.owner_contact_requests add column if not exists closed_at timestamptz;
alter table public.location_requests add column if not exists closed_at timestamptz;
alter table public.enquiries add column if not exists closed_at timestamptz;
alter table public.enquiries add column if not exists approved_at timestamptz;

-- Allow a new request after the old one is closed.
alter table public.owner_contact_requests drop constraint if exists owner_contact_requests_property_id_customer_id_key;
create unique index if not exists one_open_contact_request on public.owner_contact_requests (property_id, customer_id) where closed_at is null;

-- Closing a row must not re-run the review triggers.
drop trigger if exists guard_owner_contact_request on public.owner_contact_requests;
create trigger guard_owner_contact_request before insert or update of status, owner_phone on public.owner_contact_requests
for each row execute procedure public.guard_owner_contact_request();
drop trigger if exists guard_location_review on public.location_requests;
create trigger guard_location_review before update of status, exact_latitude, exact_longitude on public.location_requests
for each row execute procedure public.guard_location_review();

create or replace function public.mark_enquiry_approved()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'shared' then
    update public.enquiries set approved_at = now()
      where property_id = new.property_id and customer_id = new.customer_id and closed_at is null;
  end if;
  return new;
end; $$;
drop trigger if exists mark_enquiry_approved on public.owner_contact_requests;
create trigger mark_enquiry_approved after update of status on public.owner_contact_requests
for each row execute procedure public.mark_enquiry_approved();
update public.enquiries e set approved_at = now() where approved_at is null and exists (
  select 1 from public.owner_contact_requests r where r.property_id = e.property_id and r.customer_id = e.customer_id and r.status = 'shared');

create or replace function public.close_my_requests(p_contacts uuid[], p_locations uuid[])
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.enquiries e set closed_at = now() from public.owner_contact_requests r
    where r.id = any(p_contacts) and r.customer_id = auth.uid() and r.status <> 'pending'
    and e.property_id = r.property_id and e.customer_id = r.customer_id and e.closed_at is null;
  update public.owner_contact_requests set closed_at = now() where id = any(p_contacts) and customer_id = auth.uid() and status <> 'pending';
  update public.location_requests set closed_at = now() where id = any(p_locations) and customer_id = auth.uid() and status <> 'pending';
end; $$;
revoke all on function public.close_my_requests(uuid[], uuid[]) from public, anon;
grant execute on function public.close_my_requests(uuid[], uuid[]) to authenticated;

-- Customers cannot read closed rows again.
drop policy if exists "read own or admin contact requests" on public.owner_contact_requests;
create policy "read own or admin contact requests" on public.owner_contact_requests for select to authenticated
  using ((customer_id = auth.uid() and closed_at is null) or public.is_admin());
drop policy if exists "customer reads own location requests" on public.location_requests;
create policy "customer reads own location requests" on public.location_requests for select to authenticated
  using (customer_id = auth.uid() and closed_at is null);

-- Sold out listings: visible only to the owner and staff.
drop policy if exists "published properties visible" on public.properties;
create policy "published properties visible" on public.properties for select to anon, authenticated using (
  (approval_status = 'approved' and is_active and listing_status not in ('sold','rented','completed'))
  or owner_id = auth.uid() or public.is_staff());
