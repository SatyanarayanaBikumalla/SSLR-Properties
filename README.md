# SSLR Properties – English Source (Backend Integration Foundation)

**Brand:** SSLR Properties  
**Tagline:** Build Dreams.. Live Better...  
**Default application language:** English  
**Initial administrator:** The project owner only. Additional administrators must be explicitly granted access later.

This source preserves the existing Expo/React Native app, SSLR logo and Android launcher assets, and adds a Supabase integration foundation, SQL schema, role/security policies, enquiry and service workflow APIs, exact-location request workflow, and language resources.

> **Important implementation status:** The existing `App.js` remains the current demonstration UI. The new modules and SQL provide the backend foundation and callable functions; they do not by themselves create every screen or make the live backend operational. You must create a Supabase project, run the SQL, configure environment variables, install dependencies, bootstrap your Admin account, and then connect the API functions to screens. Do not publish this build as a fully operational online marketplace until these steps and security tests are complete.

## Features specified for the product

- English-first interface; user may select Telugu, Hindi, Tamil or Kannada. Reset language returns to English.
- Property categories: independent houses, plots, apartments, commercial properties, villas, under-construction and completed apartments.
- Listing statuses: for sale, on hold, completed, sold, for rent and rented.
- Provider can submit and manage their own listings; new listings wait for Admin approval.
- Only Admin can approve/reject listings, verify properties, share exact map coordinates, and manage all accounts/listings.
- Initial Admin is created manually by the project owner. No public Admin registration exists. Additional Admin/Moderator roles are granted only by the current Admin.
- Customers can request exact property location. Exact coordinates are held in `location_requests` and are readable to the requesting customer only after Admin changes the request to `shared`.
- Enquiry tracking: new, contacted, site visit, negotiation, customer says purchased, Admin-verified deal, rejected, no response and cancelled.
- Service requests and customer-facing updates for Packers & Movers, Interiors and other supported services.
- Favorites, support tickets and Admin audit-log foundation.
- Suprabatham Apartments details and original supplied project images remain in the app.

## 1. Requirements

- Node.js/npm compatible with the environment used for building. For this project, use GitHub Codespaces or another supported current Node environment rather than the user's Windows 7 machine.
- Expo SDK 58 project environment.
- A Supabase account and project.

## 2. Install dependencies

From the project directory:

```bash
npm install
npx expo install @react-native-async-storage/async-storage
npm install @supabase/supabase-js react-native-url-polyfill
```

The `package.json` includes these dependencies. Run the commands above to refresh `package-lock.json` in your Codespace.

## 3. Create the Supabase project

1. Create a project at https://supabase.com/.
2. Choose a region suitable for your users (Mumbai, if offered for your project).
3. Open **SQL Editor** and run the complete `supabase/schema.sql` script.
4. Create the first user by signing up through the app or Supabase Authentication.
5. In SQL Editor, promote only your own account to Admin, replacing the email below:

```sql
UPDATE public.profiles
SET role = 'admin'
WHERE id = (SELECT id FROM auth.users WHERE email = 'YOUR_LOGIN_EMAIL');
```

6. Verify that your profile has `role = 'admin'`. All other new accounts default to `customer`. An Admin can later promote a trusted person to `moderator` or `admin` through a protected Admin-only workflow.

## 4. Configure app environment

Copy `.env.example` to `.env` and set:

```env
EXPO_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT-REF.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
```

Use only the Supabase Project URL and Publishable key in the mobile app. **Never put the `service_role` key, secret key, database password, or other server secrets in the app, GitHub, or a public ZIP.** Add `.env` to `.gitignore` before committing.

## 5. Source modules

- `src/lib/supabase.js` – Supabase client with persistent React Native authentication storage.
- `src/services/sslrApi.js` – registration/login, profiles, property submission/search, enquiries, location requests, service requests and favorites.
- `src/i18n/translations.js` – English, Telugu, Hindi, Tamil and Kannada interface strings.
- `src/i18n/languagePreference.js` – save selected language and reset to English.
- `supabase/schema.sql` – database tables, roles, triggers and Row Level Security policies.

Example usage:

```js
import { registerUser, searchPublishedProperties, requestExactLocation } from './src/services/sslrApi';

await registerUser({ email, password, fullName, phone });
const properties = await searchPublishedProperties({ category: 'apartment' });
const request = await requestExactLocation(propertyId, 'Please share the exact location.');
```

## 6. Exact map-location privacy

Do not expose exact latitude/longitude in public property records or public listing queries. The schema stores exact coordinates on the Admin-reviewed `location_requests` row. Admin updates the request to `shared` and supplies `exact_latitude` / `exact_longitude`; only then can the requesting customer read that row. A map UI can then open the shared coordinates in Google Maps. Customer device location permission is optional and is only needed for current-location/directions features, not to view a shared property pin.

## 7. Enquiry and service tracking

- Customers create an enquiry against a published listing.
- Admin/assigned staff append status events to `enquiry_events`.
- A customer statement that they purchased a property is recorded as `purchased_customer_confirmed`.
- Only Admin should mark `deal_closed_admin_verified` after reviewing appropriate evidence. Do not claim that the app can automatically track registration on a government portal unless an authorised official API/integration is confirmed. Do not scrape protected government portals.
- Customers create service requests; Admin assigns providers; assigned providers/Admin post customer-facing service updates.

## 8. Security and legal checklist before production

- Review and test every RLS policy using separate customer, provider, moderator and Admin accounts.
- Keep the first Admin promotion manual and secure; do not allow role changes from signup metadata or normal profile-edit screens.
- Consider moving sensitive exact coordinates to a dedicated protected table/RPC before production hardening. The current design limits customer reads through a shared request but the Admin UI must be the only path that writes those coordinates.
- Use private Supabase Storage buckets for property documents and identity documents. Do not store Aadhaar/PAN or title documents unless truly necessary; restrict access and define retention/deletion rules.
- Add rate limiting/abuse protection, MFA for Admin, email/phone verification, backups and audit logging.
- Publish Privacy Policy, Terms, consent notices, grievance/contact process and data deletion workflow appropriate for Indian law. Obtain legal review before launch.
- A document marked “verified” means SSLR staff reviewed it; it is not a legal title guarantee.
- Translation API calls for free-text descriptions/messages are not included. The supplied dictionaries translate fixed interface text. Dynamic translation requires a separately selected translation provider, its consent/privacy review and pricing assessment.

## 9. Build Android APK

After dependency installation and Expo checks:

```bash
npx expo-doctor
EAS_NO_VCS=1 npx eas-cli build --platform android --profile preview
```

Download the APK from the completed Expo build page. Uninstall the older app before installing a new APK if Android continues showing a cached launcher icon.

## 10. Current limitations

The backend SQL and service functions are a starting implementation, not a finished audited production system. The current visible `App.js` has not yet been replaced with complete Login, Registration, Provider Portal, Admin Dashboard, language picker, map request inbox, enquiry CRM, service tracking, comparison, EMI, analytics, subscription and support screens. These screens must be implemented and connected to the modules above. Map display requires a map provider/API key or opening Google Maps links. Push/SMS/WhatsApp notifications require separate provider configuration and may incur charges.

## Update: open registration and listing approval

1. In the Supabase SQL Editor, run `supabase/002_listing_approval.sql` (after `schema.sql`).
2. In Supabase, go to **Authentication → Sign In / Providers → Email** and turn off **Confirm email**. This stops the confirmation mail. Addresses are then not verified.
3. Accounts created earlier and still unconfirmed can be confirmed with:
   `update auth.users set email_confirmed_at = now() where email_confirmed_at is null;`
4. Make your account Admin (section 3, step 5), then sign out and in. An **ADMIN** tab appears for approving and rejecting listings.
5. EAS builds do not read your local `.env`. Set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` as EAS environment variables for the `preview` environment.

## Update: owner number requests

1. In the Supabase SQL Editor, run `supabase/003_owner_contact_requests.sql` (after `002_listing_approval.sql`).
2. Users tap **Request owner number** on a listing. Their name and mobile number go to **ADMIN → Number requests**.
3. The owner's number is shown to that user only after the Admin taps **Share number**. There are no push notifications; the ADMIN tab shows a pending count.

## Update: location requests and enquiries

Run `supabase/004_location_and_enquiries.sql` after 003. Admin handles both under **ADMIN → Locations / Enquiries**.
