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
