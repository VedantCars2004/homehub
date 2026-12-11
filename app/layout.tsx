import './style.css';
import type { Metadata, Viewport } from 'next';
export const metadata: Metadata = {
  title: 'HomeHub — A little more at home',
  description:
    'Your personal iPad smart display. Photos, weather, music, reminders and the everyday, together.',
  manifest: '/manifest.json',
  appleWebApp: { capable: true, title: 'HomeHub', statusBarStyle: 'black-translucent' },
  icons: { icon: '/icon-192.png', apple: '/icon-192.png' },
  applicationName: 'HomeHub',
};
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#eaf0f3' },
    { media: '(prefers-color-scheme: dark)', color: '#111d29' },
  ],
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
