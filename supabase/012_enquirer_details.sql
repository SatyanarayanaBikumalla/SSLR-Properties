-- Run once after 011. Saves the enquirer's name and mobile with each property/service enquiry.
alter table public.enquiries add column if not exists customer_name text;
alter table public.enquiries add column if not exists customer_phone text;

create or replace function public.fill_enquirer_details()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  select full_name, phone into new.customer_name, new.customer_phone
    from public.profiles where id = new.customer_id;
  return new;
end; $$;
drop trigger if exists fill_enquirer_details on public.enquiries;
create trigger fill_enquirer_details before insert on public.enquiries
for each row execute procedure public.fill_enquirer_details();

update public.enquiries e set customer_name = p.full_name, customer_phone = p.phone
  from public.profiles p where p.id = e.customer_id and e.customer_name is null;
