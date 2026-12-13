"use client";

import { Moon, Sun } from "lucide-react";

export function ThemeSwitch() {
  function switchTheme() {
    const root = document.documentElement;
    const dark = getComputedStyle(root).colorScheme === "dark";
    root.dataset.theme = dark ? "light" : "dark";
    try { localStorage.setItem("viva-theme", root.dataset.theme); } catch {}
  }
  return (
    <button type="button" className="icon-button" onClick={switchTheme} aria-label="Toggle dark or light mode">
      <Moon size={18} className="theme-moon" /><Sun size={18} className="theme-sun" />
    </button>
  );
}
