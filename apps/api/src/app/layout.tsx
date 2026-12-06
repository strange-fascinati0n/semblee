import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'SEMBLEE: Smart alerts. Safe campuses.',
  description:
    'Real-time emergency alerts and student headcounts for schools. Piloting at Taguig Science High School, on Android.',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: '#0F1216',
  colorScheme: 'light dark',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
