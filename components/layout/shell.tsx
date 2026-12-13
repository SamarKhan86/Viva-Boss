'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Sun, Moon, LayoutDashboard, BookOpen, Settings, Plus, House } from 'lucide-react';

const Theme = createContext({ dark: false, setDark: (() => {}) as (value: boolean) => void });
export const useTheme = () => useContext(Theme);

const links = [
  { href: '/', label: 'Home', Icon: House },
  { href: '/dashboard', label: 'Dashboard', Icon: LayoutDashboard },
  { href: '/materials', label: 'Materials', Icon: BookOpen },
  { href: '/settings', label: 'Settings', Icon: Settings },
];

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [dark, updateTheme] = useState(false);
  useEffect(() => {
    updateTheme(document.documentElement.classList.contains('dark'));
  }, []);
  function setDark(value: boolean) {
    updateTheme(value);
    document.documentElement.classList.toggle('dark', value);
    try {
      localStorage.setItem('viva-theme', value ? 'dark' : 'light');
    } catch {
      /* Storage may be disabled. */
    }
  }
  return (
    <Theme.Provider value={{ dark, setDark }}>
      <a href="#main" className="skip">
        Skip to content
      </a>
      <header>
        <div className="wrap site-bar">
          <Link className="brand" href="/" aria-label="Viva Boss home">
            <span className="logo">
              <svg
                viewBox="0 0 36 36"
                fill="none"
                stroke="currentColor"
                strokeWidth="3.5"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M5 15v5m6.5-10v15M18 6v24m6.5-18v12m6.5-9v5" />
              </svg>
            </span>
            <span>
              Viva<span className="accent">Boss</span>
            </span>
          </Link>
          <nav aria-label="Main navigation">
            {links.map(({ href, label, Icon }) => (
              <Link
                key={href}
                href={href}
                aria-current={
                  path === href || (href !== '/' && path.startsWith(href + '/')) ? 'page' : undefined
                }
              >
                <Icon size={17} />
                {label}
              </Link>
            ))}
          </nav>
          <div className="tools">
            <button
              className="icon-button"
              onClick={() => setDark(!dark)}
              aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
            >
              {dark ? <Sun size={19} /> : <Moon size={19} />}
            </button>
            <Link
              href="/setup"
              className="button compact"
              aria-current={path.startsWith('/setup') ? 'page' : undefined}
            >
              <Plus size={17} /> New viva
            </Link>
          </div>
        </div>
      </header>
      <main id="main" className={path === '/' ? 'home wrap' : 'workspace wrap'}>
        {children}
      </main>
      <footer className="wrap">
        <span>VivaBoss</span>
        <span>Practice with purpose.</span>
      </footer>
    </Theme.Provider>
  );
}
