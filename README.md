# SSLR Properties - Suprabatham Apartments Android App

This is an Expo / React Native starter app for Android.

## Included
- SSLR Properties branding and Suprabatham Apartments project overview
- Project facts: 333 sq. yards, east-facing site, 4 floors, east- and west-facing flats, 1,170 sq. ft.
- Customer enquiry form that opens WhatsApp with the enquiry pre-filled
- Call, email and native share-sheet actions

## Before publishing
Open `App.js` and replace:
- `CONTACT_PHONE` is already set to +91 97043 85122.
- `CONTACT_EMAIL` with the business email address.

Project location is set to Surya Vamshi Colony, Hayath Nagar. Add the business email, pricing, amenities, approvals, floor plans, photographs, logo and any other verified information before release. The current app intentionally does not invent these details.

## Run on Android
1. Install Node.js (LTS) on your computer.
2. Extract this ZIP and open a terminal in the extracted `sslr-properties-android` folder.
3. Run `npm install`.
4. Run `npx expo start`.
5. Install **Expo Go** on your Android phone, then scan the QR code shown in the terminal/browser.

## Build an installable Android APK / Play Store bundle
For a production build, configure an Expo/EAS account and follow the current Expo EAS Build instructions:
https://docs.expo.dev/build/introduction/

This ZIP is the editable app source code, not a signed APK. A production release also needs final business contact details, verified project content, app icon, privacy policy and store listing.


## Disclaimer included in the app
The app includes an important disclaimer asking users to independently verify project details, measurements, prices, availability, approvals and legal documents before relying on the information or making payments. It also explains that SSLR Properties does not warrant uninterrupted or error-free app operation and limits responsibility to the extent permitted by law. Have the final wording reviewed for compliance with applicable law before release.


## Latest version: project gallery
This version includes the two supplied Suprabatham visual screens in the in-app Project Gallery:
- `assets/suprabatham-building.png` — 3D exterior building concept
- `assets/suprabatham-poster.png` — promotional project poster

These are illustrative marketing visuals, not approved architectural or construction drawings.


## Build an installable Android APK (cloud build)
An APK cannot be generated from this source ZIP alone; it must be compiled and signed.
This project includes `eas.json` with an APK preview profile.

1. Create/sign in to an Expo account at https://expo.dev/
2. Install Node.js LTS on your computer.
3. Extract this ZIP, open a terminal in the project folder, and run:
   - `npm install`
   - `npx eas-cli login`
   - `npx eas-cli build:configure`
   - `npx eas-cli build --platform android --profile preview`
4. Follow the prompts to let EAS create/manage the Android signing key.
5. When the cloud build finishes, download the APK from the build page or terminal link and install it on your Android phone.

For Google Play publication, use the production profile:
`npx eas-cli build --platform android --profile production`

Never share your Expo password or Android signing credentials in chat.


## Updated navigation and pages
- Bottom navigation: HOME, PROPERTY, SERVICES, PACKERS & MOVERS, INTERIORS. Payments has been removed.
- Suprabatham Apartments is listed under PROPERTY > Apartments, with its project details and gallery.
- Category pages and service information pages are included as a front-end starter.
- This version does not yet include the requested online database, admin authentication, live property submission, provider booking, payment processing or cloud storage. These require backend setup and security rules before production.


## Branding and property status labels
- Added the SSLR Properties logo asset to the app header and Expo app icon.
- Added visual status labels: FOR SALE (green), ON HOLD (amber), COMPLETED (blue).
- Suprabatham is currently shown as STATUS TO CONFIRM; its real listing status has not been assumed. Admin should confirm the correct status before publishing.
