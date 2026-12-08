import React, { createContext, useContext, useEffect, useState } from 'react';

<<<<<<< HEAD
type Theme = 'light' | 'dark';
type ThemeMode = 'light' | 'dark' | 'system';
=======
export type Theme = 'light' | 'dark' | 'system';
>>>>>>> 33698807c13bcb2ec9c313ab173adb51bc685b97

interface ThemeContextType {
  theme: Theme;
  mode: ThemeMode;
  setTheme: (theme: Theme) => void;
  setMode: (mode: ThemeMode) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const getInitialTheme = (): Theme => {
  try {
    const saved = window.localStorage.getItem('theme');
    return saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'light';
  } catch {
    return 'light';
  }
};

function getSystemTheme(): Theme {
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
<<<<<<< HEAD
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
=======
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
>>>>>>> 33698807c13bcb2ec9c313ab173adb51bc685b97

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
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const applyTheme = () => {
      const effectiveTheme = theme === 'system'
        ? (media.matches ? 'dark' : 'light')
        : theme;
      const root = window.document.documentElement;
      root.classList.toggle('dark', effectiveTheme === 'dark');
      root.classList.toggle('light', effectiveTheme === 'light');
      root.style.colorScheme = effectiveTheme;
    };

<<<<<<< HEAD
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
=======
    applyTheme();
    try {
      window.localStorage.setItem('theme', theme);
    } catch (error) {
      console.warn('Could not save the SchoolOS theme preference.', error);
    }

    if (theme === 'system') {
      media.addEventListener('change', applyTheme);
      return () => media.removeEventListener('change', applyTheme);
    }
    return undefined;
  }, [theme]);

  const toggleTheme = () => setTheme((current) => current === 'dark' ? 'light' : 'dark');

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme }}>
>>>>>>> 33698807c13bcb2ec9c313ab173adb51bc685b97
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
