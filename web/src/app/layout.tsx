import type { Metadata, Viewport } from 'next';
import { Roboto, Roboto_Flex } from 'next/font/google';
import 'maplibre-gl/dist/maplibre-gl.css';
import { ICON_FONT_URL } from '@/lib/icons';
import './globals.css';

const roboto = Roboto({ weight: ['400', '500', '700'], subsets: ['latin', 'latin-ext'], variable: '--font-roboto' });
const robotoFlex = Roboto_Flex({ subsets: ['latin', 'latin-ext'], variable: '--font-roboto-flex' });

export const metadata: Metadata = {
  title: { default: 'Left Behind · a map of abandoned places', template: '%s · Left Behind' },
  description:
    'A world map of abandoned places: ruins, ghost towns, closed factories and disused stations, from OpenStreetMap and Wikidata.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  // We have our own dark theme; this also stops Brave/Chrome "force dark" from darkening the UI but not the map.
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#FFFFFF' },
    { media: '(prefers-color-scheme: dark)', color: '#1F1F1F' },
  ],
};

// Applies a saved theme before first paint so there is no light/dark flash.
const themeScript = `try{var t=localStorage.getItem('lb-theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${roboto.variable} ${robotoFlex.variable}`} suppressHydrationWarning>
      <head>
        {/* We ship our own dark theme; Dark Reader would darken the UI but not the WebGL map. */}
        <meta name="darkreader-lock" />
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        {/* Icon font: only the glyphs listed in lib/icons.ts */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href={ICON_FONT_URL} />
        {/* Photos come from Wikimedia's CDN: open those connections before the first image is needed.
            No crossOrigin: <img> requests aren't CORS, and a CORS preconnect would sit in a different pool. */}
        <link rel="preconnect" href="https://upload.wikimedia.org" />
        <link rel="preconnect" href="https://thumb.wikimedia.org" />
        <link rel="dns-prefetch" href="https://commons.wikimedia.org" />
      </head>
      <body className="antialiased">{children}</body>
    </html>
  );
}
