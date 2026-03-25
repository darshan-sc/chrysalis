"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "./ThemeProvider";
import { useState, useEffect } from "react";

export default function Nav() {
  const path = usePathname();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const links = [
    { href: "/", label: "log" },
    { href: "/loops", label: "loops" },
    { href: "/reflect", label: "reflect" },
    { href: "/settings", label: "settings" },
  ];

  return (
    <nav className="glass-nav w-full sticky top-0 z-50 flex items-center justify-between" style={{ padding: "16px 20px" }}>
      <Link href="/" className="text-serif-base transition-opacity hover:opacity-100" style={{ color: "var(--text-1)", opacity: 0.7, fontSize: "1.1rem", userSelect: "none", textDecoration: "none" }}>
        chrysalis
      </Link>

      <div className="flex items-center gap-2 sm:gap-3">
        <div className="flex gap-1 sm:gap-2">
          {links.map((l) => {
            const active = path === l.href;
            return (
              <Link
                key={l.href}
                href={l.href}
                style={{
                  padding: "6px 12px",
                  borderBottom: active ? "2px solid var(--accent)" : "2px solid transparent",
                  color: active ? "var(--text)" : "var(--text-3)",
                  fontSize: "0.65rem",
                  letterSpacing: "0.08em",
                  textDecoration: "none",
                  textTransform: "uppercase",
                  transition: "all 0.2s cubic-bezier(0.22, 1, 0.36, 1)",
                }}
                className={active ? "" : "hover:text-[var(--text-2)] hover:bg-[var(--bg-2)] rounded-[20px]"}
              >
                {l.label}
              </Link>
            );
          })}
        </div>
        
        {/* Theme Toggle Button */}
        {mounted ? (
          <button
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            className="p-[6px] rounded-full hover:bg-[var(--bg-2)] transition-colors text-[var(--text-3)] hover:text-[var(--accent)]"
            title="Toggle Theme"
          >
            {theme === "dark" ? (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="5"></circle>
                <line x1="12" y1="1" x2="12" y2="3"></line>
                <line x1="12" y1="21" x2="12" y2="23"></line>
                <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line>
                <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line>
                <line x1="1" y1="12" x2="3" y2="12"></line>
                <line x1="21" y1="12" x2="23" y2="12"></line>
                <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line>
                <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>
              </svg>
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>
              </svg>
            )}
          </button>
        ) : (
          <div className="w-[28px] h-[28px]" />
        )}
      </div>
    </nav>
  );
}

