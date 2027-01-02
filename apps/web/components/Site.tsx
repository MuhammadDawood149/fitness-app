import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { LookSwitch } from './figure/LookSwitch';
import { allTexts, languages, linkTo } from '@/lib/texts';
import type { Language } from '@/lib/texts';
import '@/app/globals.css';

const barlow = localFont({
  variable: '--text-font',
  src: [
    {
      path: '../../../node_modules/@expo-google-fonts/barlow/400Regular/Barlow_400Regular.ttf',
      weight: '400',
    },
    {
      path: '../../../node_modules/@expo-google-fonts/barlow/700Bold/Barlow_700Bold.ttf',
      weight: '700',
    },
  ],
});
const nastaliq = localFont({
  variable: '--urdu-font',
  preload: false, // only the Urdu pages need it
  src: [
    {
      path: '../../../node_modules/@expo-google-fonts/noto-nastaliq-urdu/400Regular/NotoNastaliqUrdu_400Regular.ttf',
      weight: '400',
    },
    {
      path: '../../../node_modules/@expo-google-fonts/noto-nastaliq-urdu/700Bold/NotoNastaliqUrdu_700Bold.ttf',
      weight: '700',
    },
  ],
});
const condensed = localFont({
  variable: '--headline-font',
  src: '../../../node_modules/@expo-google-fonts/barlow-condensed/700Bold/BarlowCondensed_700Bold.ttf',
});

export const metadataIn = (language: Language): Metadata => {
  const { name, description } = allTexts[language];
  return { title: { default: name, template: `%s – ${name}` }, description };
};
export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#EAE6E3' },
    { media: '(prefers-color-scheme: dark)', color: '#0B0908' },
  ],
};

/** Before anything is drawn, so dark pages don't start with a flash of light. */
const SHOW_SAVED_LOOK = `try{var l=localStorage.getItem('easyfit-look');if(l)document.documentElement.dataset.look=l}catch(e){}`;

/** The frame around every page. English and Urdu each have their own, for the direction. */
export function Site({ language, children }: { language: Language; children: ReactNode }) {
  const { name, nav } = allTexts[language];
  const to = (page: string) => linkTo(language, page);
  const other = languages.find((one) => one !== language) ?? 'en';
  return (
    <html
      lang={language}
      dir={language === 'ur' ? 'rtl' : 'ltr'}
      className={`${barlow.variable} ${condensed.variable} ${nastaliq.variable}`}
      suppressHydrationWarning // the script below adds the chosen look
    >
      <body>
        <script dangerouslySetInnerHTML={{ __html: SHOW_SAVED_LOOK }} />
        <header>
          <Link href={to('')} className="name">
            {name}
          </Link>
          {/* A new page load: the other language has its own frame. */}
          <div className="switches">
            <a href={linkTo(other, '')} lang={other}>
              {allTexts[other].language}
            </a>
            <LookSwitch label={allTexts[language].home.look} />
          </div>
        </header>
        <main>{children}</main>
        <footer>
          <nav>
            <Link href={to('')}>{nav.home}</Link>
            <Link href={to('privacy/')}>{nav.privacy}</Link>
            <Link href={to('terms/')}>{nav.terms}</Link>
            <Link href={to('delete-account/')}>{nav.delete}</Link>
            <Link href={to('contact/')}>{nav.contact}</Link>
          </nav>
        </footer>
      </body>
    </html>
  );
}
