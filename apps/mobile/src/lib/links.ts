import { language } from '@/i18n/language';

// The Terms of Use and Privacy Policy (FR-0.6). Written in docs/legal/ and published with
// GitHub Pages (SRS section 11); they move to the EasyFit website in Phase 6.
const LEGAL_BASE = 'https://muhammaddawood149.github.io/fitness-app/legal';

const inUrdu = language === 'ur' ? '-ur' : ''; // FR-7.15

export const TERMS_URL = `${LEGAL_BASE}/terms${inUrdu}`;
export const PRIVACY_URL = `${LEGAL_BASE}/privacy${inUrdu}`;
export const STORE_URL = 'https://play.google.com/store/apps/details?id=com.easyfitapp.mobile';
