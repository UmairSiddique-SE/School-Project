import React, { createContext, useContext, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

type Theme = 'light' | 'dark';
type ThemeMode = 'light' | 'dark' | 'system';

interface ThemeContextType {
  theme: Theme;
  mode: ThemeMode;
  setTheme: (theme: Theme) => void;
  setMode: (mode: ThemeMode) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const isPublicRoute = (pathname: string) =>
  pathname === '/' ||
  pathname === '/portal' ||
  pathname === '/school-login' ||
  pathname.startsWith('/school-login/') ||
  pathname.startsWith('/register-school') ||
  pathname === '/admin' ||
  pathname === '/admin-login' ||
  pathname === '/admin/login' ||
  pathname === '/forgot-password' ||
  pathname === '/reset-password' ||
  pathname === '/login' ||
  pathname.startsWith('/school/') ||
  pathname.startsWith('/school-offline/') ||
  pathname.endsWith('/offline') ||
  /^\/[^/]+\/login$/.test(pathname);

function getSystemTheme(): Theme {
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { pathname } = useLocation();
  const [mode, setModeState] = useState<ThemeMode>(() => {
    try {
      const saved = window.localStorage.getItem('theme');
      if (saved === 'dark' || saved === 'light' || saved === 'system') return saved;
      return 'light';
    } catch {
      return 'light';
    }
  });

  const [systemTheme, setSystemTheme] = useState<Theme>(getSystemTheme);

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mq) return;
    const onChange = (e: MediaQueryListEvent) => setSystemTheme(e.matches ? 'dark' : 'light');
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  const theme: Theme = mode === 'system' ? systemTheme : mode;

  useEffect(() => {
    if (pathname === '/') return;
    const activeTheme = isPublicRoute(pathname) ? 'light' : theme;
    const root = window.document.documentElement;
    root.classList.toggle('dark', activeTheme === 'dark');
    root.classList.toggle('light', activeTheme === 'light');
    root.style.colorScheme = activeTheme;

    if (!isPublicRoute(pathname)) {
      try {
        window.localStorage.setItem('theme', mode);
      } catch {
        // ignore storage errors
      }
    }
  }, [pathname, theme, mode]);

  const setTheme = (next: Theme) => setModeState(next);
  const setMode = (next: ThemeMode) => setModeState(next);
  const toggleTheme = () => setModeState(theme === 'light' ? 'dark' : 'light');

  return (
    <ThemeContext.Provider value={{ theme, mode, setTheme, setMode, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
