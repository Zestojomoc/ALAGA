import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { getAppSetting, setAppSetting } from '../db/repository';
import { DARK_COLORS, LIGHT_COLORS, ThemeColors } from './colors';

export type ThemeMode = 'dark' | 'light';

interface ThemeContextValue {
  colors: ThemeColors;
  isDark: boolean;
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  colors: DARK_COLORS,
  isDark: true,
  mode: 'dark',
  setMode: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>('dark');

  useEffect(() => {
    getAppSetting('theme_mode')
      .then((saved) => {
        if (saved === 'dark' || saved === 'light') {
          setModeState(saved);
        } else if (saved === 'system') {
          setModeState('dark');
          setAppSetting('theme_mode', 'dark').catch(() => {});
        }
      })
      .catch(() => {});
  }, []);

  const setMode = useCallback((nextMode: ThemeMode) => {
    setModeState(nextMode);
    setAppSetting('theme_mode', nextMode).catch(() => {});
  }, []);

  const isDark = mode === 'dark';

  const value = useMemo(
    () => ({
      colors: isDark ? DARK_COLORS : LIGHT_COLORS,
      isDark,
      mode,
      setMode,
    }),
    [isDark, mode, setMode]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
