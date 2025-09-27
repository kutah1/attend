import { createContext, useContext, useEffect, useState } from 'react';
import { useTheme as useNextTheme } from 'next-themes';

export type Theme = 'light' | 'dark' | 'system';

interface ThemeProviderState {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  systemTheme: Theme;
  resolvedTheme: Theme;
  themes: Theme[];
}

export const ThemeProviderContext = createContext<ThemeProviderState>({
  theme: 'system',
  setTheme: () => null,
  systemTheme: 'light',
  resolvedTheme: 'light',
  themes: ['light', 'dark', 'system'],
});

export const ThemeProvider = ({ children, defaultTheme = 'system', storageKey = 'ui-theme' }) => {
  const [mounted, setMounted] = useState(false);
  
  const {
    theme,
    setTheme,
    systemTheme,
    resolvedTheme,
    themes,
  } = useNextTheme({
    defaultTheme,
    storageKey,
    themes: ['light', 'dark', 'system'],
    attribute: 'class',
    value: {
      light: 'light',
      dark: 'dark',
      system: 'system',
    },
  });

  // Prevent hydration issues
  useEffect(() => {
    setMounted(true);
  }, []);

  const value = {
    theme: theme as Theme,
    setTheme: setTheme as (theme: Theme) => void,
    systemTheme: systemTheme as Theme,
    resolvedTheme: resolvedTheme as Theme,
    themes: themes as Theme[],
  };

  if (!mounted) {
    return null;
  }

  return (
    <ThemeProviderContext.Provider value={value}>
      {children}
    </ThemeProviderContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeProviderContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};