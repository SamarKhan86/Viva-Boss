import type { Metadata } from "next";
import Link from "next/link";
import { AudioLines, History } from "lucide-react";
import { ThemeSwitch } from "@/components/theme-switch";
import "./globals.css";

export const metadata: Metadata = {
  title: "Viva Boss",
  description: "Adaptive mock viva practice and personalised revision.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: "try{const t=localStorage.getItem('viva-theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch{}" }} /></head>
      <body>
        <header className="site-header no-print">
          <nav className="nav" aria-label="Main navigation">
            <Link href="/" className="brand"><span><AudioLines size={20} /></span> Viva Boss</Link>
            <div><Link href="/history" className="nav-link"><History size={17} /> History</Link><ThemeSwitch /></div>
          </nav>
        </header>
        <main className="main">{children}</main>
      </body>
    </html>
  );
}
