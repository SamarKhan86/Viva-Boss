import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Viva Boss — Live Examination',
  description: 'Adaptive AI mock viva voice interaction and live examination interface.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#0f0f11] text-[#f4f4f5] antialiased selection:bg-amber-500/30 selection:text-amber-200">
        {children}
      </body>
    </html>
  );
}
