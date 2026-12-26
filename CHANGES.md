# Setup
1. Supabase SQL Editor: run `supabase/010_onetime_sold.sql` (before using the new app).
2. SMS (needs an MSG91 account and DLT-approved templates):
   - Admin template variables: name, phone, title. Customer template variables: phone, title.
   - `supabase secrets set MSG91_AUTHKEY=... TEMPLATE_ADMIN=... TEMPLATE_CUSTOMER=... ADMIN_MOBILE=... WEBHOOK_SECRET=...`
   - `supabase functions deploy send-sms --no-verify-jwt`
   - Database > Webhooks: for `owner_contact_requests` and `location_requests` (Insert, Update), POST to the function with header `x-webhook-secret`.
3. Build the app again.

## Update
Run `supabase/011_instant_contact.sql` in the SQL Editor. Owner details are now shown without admin approval.
