import { useEffect, useCallback } from 'react';

export type Theme = 'light';

export function applyThemeToDocument(_theme: Theme = 'light') {
  if (typeof window === 'undefined') return;
  const root = window.document.documentElement;
  root.classList.remove('dark');
  root.classList.add('light');
}

export function getStoredTheme(): Theme {
  return 'light';
}

export function useTheme() {
  const theme: Theme = 'light';

  const setTheme = useCallback((_next: Theme) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('theme', 'light');
      applyThemeToDocument('light');
    }
  }, []);

  useEffect(() => {
    applyThemeToDocument('light');
    if (typeof window !== 'undefined') {
      localStorage.setItem('theme', 'light');
    }
  }, []);

  return { theme, setTheme };
}
