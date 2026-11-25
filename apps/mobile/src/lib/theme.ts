import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext } from 'react';
import { useColorScheme } from 'react-native';
import { useQuery } from '@tanstack/react-query';

/** The one place colors live. Text on red, orange and blue reaches 4.5:1 in both themes. */
const base = {
  red: '#D32F2F',
  orange: '#F57C00',
  /** Orange for backgrounds under white text: #F57C00 itself only reaches 2.9:1. */
  orangeStrong: '#BF5B00',
  drill: '#1565C0',
  green: '#2E7D32',
  darkRed: '#8E1C1C',
  purple: '#6A1B9A',
  yellow: '#F9A825',
  onColor: '#FFFFFF',
  onYellow: '#1F1600',
};

export const lightTheme = {
  ...base,
  dark: false,
  background: '#F5F6F8',
  card: '#FFFFFF',
  text: '#14171A',
  muted: '#5A6470',
  border: '#D9DEE3',
  /** Brand wine red for buttons and selection; never the emergency red, never on drills. */
  primary: '#7A1F3D',
  onPrimary: '#FFFFFF',
  /** Brand color for text and icons on the background (active tab). */
  accent: '#7A1F3D',
  input: '#FFFFFF',
  chipGray: '#5A6470',
  mapBackground: '#FFFFFF',
  mapLine: '#E6E9EC',
  danger: '#C62828',
  /** Drill-blue chart lines; dark mode needs a lighter blue to stand out from the card. */
  drillLine: '#1565C0',
  /** Icon tiles: white icon on a solid color. Red and drill blue stay reserved for their meaning. */
  tileGray: '#5A6470',
  tileGreen: '#2E7D32',
  tilePurple: '#6A1B9A',
  tileTeal: '#00796B',
  /** "All clear" card: soft green fill, green text that keeps 4.5:1 on it. */
  safeTint: '#E8F5E9',
  safeText: '#2E7D32',
};

export const darkTheme: typeof lightTheme = {
  ...base,
  dark: true,
  background: '#0F1216',
  card: '#1A1F26',
  text: '#F1F3F5',
  muted: '#A7B0BA',
  border: '#303842',
  /** #A8325A keeps 6.4:1 under white text. */
  primary: '#A8325A',
  onPrimary: '#FFFFFF',
  /** Lighter rose: 8:1 on the dark tab bar. */
  accent: '#F08AAE',
  input: '#12161B',
  chipGray: '#7B8693',
  mapBackground: '#14181D',
  mapLine: '#262D35',
  danger: '#EF9A9A',
  drillLine: '#64B5F6',
  tileGray: '#5A6470',
  tileGreen: '#2E7D32',
  tilePurple: '#6A1B9A',
  tileTeal: '#00796B',
  safeTint: '#16291B',
  /** #2E7D32 only reaches 3.2:1 on dark cards, so dark mode uses a lighter green. */
  safeText: '#81C784',
};

export type Theme = typeof lightTheme;
export type ThemeChoice = 'system' | 'light' | 'dark';

const KEY = 'semblee.theme';

export async function loadThemeChoice(): Promise<ThemeChoice> {
  const value = await AsyncStorage.getItem(KEY).catch(() => null);
  return value === 'light' || value === 'dark' ? value : 'system';
}

export const saveThemeChoice = (choice: ThemeChoice) => AsyncStorage.setItem(KEY, choice);

export const ThemeContext = createContext<Theme>(lightTheme);
export const useTheme = () => useContext(ThemeContext);

export function useThemeChoice(): ThemeChoice {
  const { data = 'system' } = useQuery({
    queryKey: ['theme-choice'],
    queryFn: loadThemeChoice,
    staleTime: Infinity,
  });
  return data;
}

export function useResolvedTheme(): Theme {
  const system = useColorScheme();
  const choice = useThemeChoice();
  const scheme = choice === 'system' ? system : choice;
  return scheme === 'dark' ? darkTheme : lightTheme;
}
