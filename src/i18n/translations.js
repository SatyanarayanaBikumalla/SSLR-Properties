export const translations = {
  en: {
    appName: 'SSLR Properties', home: 'Home', property: 'Property', services: 'Services',
    packers: 'Packers & Movers', interiors: 'Interiors', search: 'Search properties',
    requestLocation: 'Request exact location', locationPending: 'Location request pending',
    sendEnquiry: 'Send enquiry', favorites: 'Favorites', settings: 'Settings', language: 'Language',
    resetLanguage: 'Reset language to English', login: 'Login', register: 'Register',
    forSale: 'For Sale', onHold: 'On Hold', completed: 'Completed', sold: 'Sold', forRent: 'For Rent',
    verified: 'Verified', pendingApproval: 'Pending approval',
  },
  te: {
    appName: 'SSLR Properties', home: 'హోమ్', property: 'ప్రాపర్టీలు', services: 'సేవలు',
    packers: 'ప్యాకర్స్ & మూవర్స్', interiors: 'ఇంటీరియర్స్', search: 'ప్రాపర్టీలను వెతకండి',
    requestLocation: 'ఖచ్చితమైన లొకేషన్ కోరండి', locationPending: 'లొకేషన్ అభ్యర్థన పెండింగ్‌లో ఉంది',
    sendEnquiry: 'విచారణ పంపండి', favorites: 'ఇష్టమైనవి', settings: 'సెట్టింగ్స్', language: 'భాష',
    resetLanguage: 'భాషను English కు రీసెట్ చేయండి', login: 'లాగిన్', register: 'రిజిస్టర్',
    forSale: 'అమ్మకానికి', onHold: 'హోల్డ్‌లో ఉంది', completed: 'పూర్తయింది', sold: 'అమ్మబడింది', forRent: 'అద్దెకు',
    verified: 'ధృవీకరించబడింది', pendingApproval: 'ఆమోదం కోసం వేచి ఉంది',
  },
  hi: {
    appName: 'SSLR Properties', home: 'होम', property: 'प्रॉपर्टी', services: 'सेवाएँ',
    packers: 'पैकर्स और मूवर्स', interiors: 'इंटीरियर', search: 'प्रॉपर्टी खोजें',
    requestLocation: 'सटीक लोकेशन का अनुरोध करें', locationPending: 'लोकेशन अनुरोध लंबित है',
    sendEnquiry: 'पूछताछ भेजें', favorites: 'पसंदीदा', settings: 'सेटिंग्स', language: 'भाषा',
    resetLanguage: 'भाषा को English पर रीसेट करें', login: 'लॉगिन', register: 'रजिस्टर',
    forSale: 'बिक्री के लिए', onHold: 'होल्ड पर', completed: 'पूरा हुआ', sold: 'बिक गया', forRent: 'किराए पर',
    verified: 'सत्यापित', pendingApproval: 'अनुमोदन लंबित',
  },
  ta: { appName: 'SSLR Properties', home: 'முகப்பு', property: 'சொத்துகள்', services: 'சேவைகள்', language: 'மொழி', resetLanguage: 'மொழியை English ஆக மீட்டமை' },
  kn: { appName: 'SSLR Properties', home: 'ಮುಖಪುಟ', property: 'ಆಸ್ತಿಗಳು', services: 'ಸೇವೆಗಳು', language: 'ಭಾಷೆ', resetLanguage: 'ಭಾಷೆಯನ್ನು English ಗೆ ಮರುಹೊಂದಿಸಿ' },
};

export const languageOptions = [
  { code: 'en', label: 'English' }, { code: 'te', label: 'తెలుగు' },
  { code: 'hi', label: 'हिन्दी' }, { code: 'ta', label: 'தமிழ்' }, { code: 'kn', label: 'ಕನ್ನಡ' },
];

export const t = (key, language = 'en') => translations[language]?.[key] ?? translations.en[key] ?? key;
