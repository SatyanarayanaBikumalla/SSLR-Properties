-- Run once in the Supabase SQL Editor, after 003. Safe to run again.

-- Customers may see the status of their own location requests (coordinates exist only once shared).
drop policy if exists "customer reads own location requests" on public.location_requests;
create policy "customer reads own location requests" on public.location_requests
  for select to authenticated using (customer_id = auth.uid());

create or replace function public.guard_location_review()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status = 'shared' then
    if new.exact_latitude is null or new.exact_longitude is null
      or new.exact_latitude not between -90 and 90 or new.exact_longitude not between -180 and 180 then
      raise exception 'Enter valid coordinates.';
    end if;
    new.shared_at := now();
  else
    new.exact_latitude := null;
    new.exact_longitude := null;
    new.shared_at := null;
  end if;
  new.reviewed_by := auth.uid();
  return new;
end; $$;
drop trigger if exists guard_location_review on public.location_requests;
create trigger guard_location_review before update on public.location_requests
for each row execute procedure public.guard_location_review();
