import '@fontsource-variable/dm-sans';
import '@fontsource-variable/manrope';
import './globals.css';
import type { Metadata } from 'next';
import { Shell } from '@/components/layout/shell';

export const metadata: Metadata = {
  title: 'Viva Boss — Practice with purpose',
  description: 'Turn a lab topic into a mock viva. Practice your answers out loud and review your progress.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{if(localStorage.getItem('viva-theme')==='dark')document.documentElement.classList.add('dark')}catch{}",
          }}
        />
      </head>
      <body>
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
