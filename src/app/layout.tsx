import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import Script from 'next/script';
import type { ReactNode } from 'react';
import { Analytics } from '@vercel/analytics/next';
import './globals.css';
import './cinematic.css';
import './levels.css';
import './firefight.css';
import './market.css';
import './silicon.css';
import './loadout.css';
import './blaze.css';
import './inspection.css';
import './projects.css';
import './playerone.css';
import './buttons.css'; // shared control styles override section styles
import './ignition.css';
import './contact-finale.css';
import './premium.css'; // last: palette + typographic finish
// All styles load from the layout as one stylesheet: Next's dev server can drop page-level CSS links.

// Fonts ship with the repo (latin subsets, OFL): no network at build or run time, preloaded, no layout shift.
const display = localFont({ src: './fonts/space-grotesk-latin.woff2', weight: '300 700', variable: '--font-display', display: 'swap', adjustFontFallback: 'Arial' });
const serif = localFont({
  src: [
    { path: './fonts/instrument-serif-regular-latin.woff2', weight: '400', style: 'normal' },
    { path: './fonts/instrument-serif-italic-latin.woff2', weight: '400', style: 'italic' },
  ],
  variable: '--font-serif',
  display: 'swap',
  adjustFontFallback: 'Times New Roman',
});
const mono = localFont({
  src: [
    { path: './fonts/ibm-plex-mono-400-latin.woff2', weight: '400' },
    { path: './fonts/ibm-plex-mono-500-latin.woff2', weight: '500' },
    { path: './fonts/ibm-plex-mono-600-latin.woff2', weight: '600' },
  ],
  variable: '--font-mono',
  display: 'swap',
  adjustFontFallback: false,
});

const description = 'Sahil Pandey — software engineer. Distributed systems tooling at eBay, financial systems at CME Group, and silicon validation at Intel. An interactive, cinematic portfolio.';

// Google Analytics 4: set NEXT_PUBLIC_GA_ID (e.g. G-ABC123XYZ) in Vercel to turn it on.
const gaId = /^G-[A-Z0-9]+$/.test(process.env.NEXT_PUBLIC_GA_ID?.trim() ?? '') ? process.env.NEXT_PUBLIC_GA_ID!.trim() : null;

// Vercel sets VERCEL=1 during its builds; the analytics endpoints only exist there.
const onVercel = process.env.VERCEL === '1';

// Set NEXT_PUBLIC_SITE_URL to the deployed address so share previews resolve to absolute URLs.
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: 'Sahil Pandey — On the Line',
  description,
  applicationName: 'On the Line',
  authors: [{ name: 'Sahil Pandey' }],
  keywords: ['Sahil Pandey', 'software engineer', 'eBay', 'CME Group', 'Intel', 'reliability', 'portfolio'],
  openGraph: {
    type: 'website',
    title: 'Sahil Pandey — On the Line',
    description,
    images: [{ url: '/og.jpg', width: 1200, height: 630, alt: 'Sahil Pandey — On the Line' }],
  },
  twitter: { card: 'summary_large_image', title: 'Sahil Pandey — On the Line', description, images: ['/og.jpg'] },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#0b0a09',
  colorScheme: 'dark',
};

// Runs before first paint: decides whether the intro plays, so the page never flashes behind it.
const introGate = `(function(){var d=document.documentElement;try{var s=JSON.parse(localStorage.getItem('otl-game-v1')||'null'),h=location.hash,c=navigator.connection;
if((s&&s.recruiter)||matchMedia('(prefers-reduced-motion: reduce)').matches||(h&&h!=='#opening')||(c&&c.saveData)){d.setAttribute('data-intro-skip','');return}
d.setAttribute('data-booting','');setTimeout(function(){if(!window.__otlIntro)d.removeAttribute('data-booting')},12000)}catch(e){}})();`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${serif.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: introGate }} />
      </head>
      <body>
        {children}
        {gaId && (
          <>
            <Script src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`} strategy="afterInteractive" />
            <Script id="ga4" strategy="afterInteractive">
              {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('js',new Date());gtag('config','${gaId}');`}
            </Script>
          </>
        )}
        {/* Vercel Web Analytics (cookie-free page views) */}
        <Analytics />
        {onVercel && (
          <>
            {/* Vercel Speed Insights (Core Web Vitals; enable it in the Vercel project) */}
            <script dangerouslySetInnerHTML={{ __html: 'window.si=window.si||function(){(window.siq=window.siq||[]).push(arguments)};' }} />
            <script defer src="/_vercel/speed-insights/script.js" />
          </>
        )}
      </body>
    </html>
  );
}
