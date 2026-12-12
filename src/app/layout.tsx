import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { getAssetPath } from '@/src/utils/assets';
import './globals.css';

export const metadata: Metadata = {
  title: 'Vaasi Prana — Siddha Breathing Timer',
  description:
    'Guided Siddha pranayama breathing timer with 1:4:2 ratio presets, Tamil and English voice cues, Matra pace customization, and 48-day Mandalam cycle tracking.',
  icons: {
    icon: getAssetPath('/icon.svg'),
  },
  manifest: getAssetPath('/manifest.webmanifest'),
  openGraph: {
    title: 'Vaasi Prana — Siddha Breathing Timer',
    description:
      'Guided Siddha pranayama breathing timer with 1:4:2 ratio presets, Tamil and English voice cues, Matra pace customization, and 48-day Mandalam cycle tracking.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#090D16' },
    { media: '(prefers-color-scheme: light)', color: '#F8FAFC' },
  ],
};

const GOOGLE_FONTS_URL =
  'https://fonts.googleapis.com/css2?family=Crimson+Pro:wght@600;700&family=Lato:wght@400;600;700&family=Spline+Sans+Mono:wght@600;700&family=Noto+Sans+Tamil:wght@400;600;700&display=swap';

const HEAD_INIT_SCRIPT = `(function(){try{var raw=window.localStorage.getItem('vaasi_prana_preferences_v1');if(raw){var parsed=JSON.parse(raw);var t=parsed&&parsed.theme;if(t==='dark'||t==='light'||t==='abyss'||t==='paper'){document.documentElement.setAttribute('data-theme',t);}}}catch(e){}var f=document.getElementById('vp-fonts');if(f){if(f.sheet){f.media='all';}else{f.addEventListener('load',function(){f.media='all';},{once:true});}}})();`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link id="vp-fonts" href={GOOGLE_FONTS_URL} rel="stylesheet" media="print" />
        <script dangerouslySetInnerHTML={{ __html: HEAD_INIT_SCRIPT }} />
        <noscript>
          <link href={GOOGLE_FONTS_URL} rel="stylesheet" />
        </noscript>
      </head>
      <body className="bg-deep-midnight text-on-surface font-body antialiased selection:bg-temple-gold selection:text-on-temple-gold">
        {children}
      </body>
    </html>
  );
}
