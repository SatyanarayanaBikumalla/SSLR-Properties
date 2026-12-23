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
