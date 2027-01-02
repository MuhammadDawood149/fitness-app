import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { texts } from '@/lib/texts';
import './globals.css';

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
const condensed = localFont({
  variable: '--headline-font',
  src: '../../../node_modules/@expo-google-fonts/barlow-condensed/700Bold/BarlowCondensed_700Bold.ttf',
});

export const metadata: Metadata = {
  title: { default: texts.name, template: `%s – ${texts.name}` },
  description: texts.description,
};
export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#EAE6E3' },
    { media: '(prefers-color-scheme: dark)', color: '#0B0908' },
  ],
};

export default function Layout({ children }: { children: ReactNode }) {
  const { nav } = texts;
  return (
    <html lang="en" className={`${barlow.variable} ${condensed.variable}`}>
      <body>
        <header>
          <Link href="/" className="name">
            {texts.name}
          </Link>
        </header>
        <main>{children}</main>
        <footer>
          <nav>
            <Link href="/">{nav.home}</Link>
            <Link href="/privacy/">{nav.privacy}</Link>
            <Link href="/terms/">{nav.terms}</Link>
            <Link href="/delete-account/">{nav.delete}</Link>
            <Link href="/contact/">{nav.contact}</Link>
          </nav>
        </footer>
      </body>
    </html>
  );
}
