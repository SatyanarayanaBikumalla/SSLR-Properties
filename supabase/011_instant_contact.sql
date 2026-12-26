-- Run once after 010. Enquiry shares the owner's contact immediately.
create or replace function public.reveal_owner_contact(p_property uuid)
returns public.owner_contact_requests language plpgsql security definer set search_path = '' as $$
declare r public.owner_contact_requests;
begin
  if auth.uid() is null or not exists (select 1 from public.profiles where id = auth.uid() and is_active is not false) then
    raise exception 'Please sign in with an active account.';
  end if;
  if not exists (select 1 from public.properties p where p.id = p_property and p.approval_status = 'approved' and p.is_active
      and p.listing_status not in ('sold','rented','completed') and p.owner_id <> auth.uid()) then
    raise exception 'This listing is not available.';
  end if;
  if not exists (select 1 from public.enquiries where property_id = p_property and customer_id = auth.uid() and closed_at is null) then
    insert into public.enquiries (property_id, customer_id, message) values (p_property, auth.uid(), 'Interested');
  end if;
  insert into public.owner_contact_requests (property_id) values (p_property) on conflict do nothing;
  update public.owner_contact_requests set status = 'shared'
    where property_id = p_property and customer_id = auth.uid() and closed_at is null and status <> 'shared';
  select * into r from public.owner_contact_requests where property_id = p_property and customer_id = auth.uid() and closed_at is null;
  return r;
end; $$;
revoke all on function public.reveal_owner_contact(uuid) from public, anon;
grant execute on function public.reveal_owner_contact(uuid) to authenticated;
