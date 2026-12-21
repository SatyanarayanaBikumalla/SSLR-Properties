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
