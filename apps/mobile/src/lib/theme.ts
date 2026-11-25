import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext } from 'react';
import { useColorScheme } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { queryClient } from './query';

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
  /** Routine buttons (Save, Continue, Done): dark ink. */
  primary: '#14171A',
  onPrimary: '#FFFFFF',
  /**
   * SEMBLEE red for accents: active tab, stepper, links, selection, icon tiles. Same hex as the
   * emergency red, so it is never a large solid surface: those stay emergency-only.
   */
  brand: '#D32F2F',
  onBrand: '#FFFFFF',
  /** Selected chips and cards, brand callouts: brand text keeps 4.5:1 on it. */
  brandTint: '#FEF2F2',
  /** Neutral info callouts. */
  infoTint: '#EEF2F6',
  infoIcon: '#3F5873',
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
  /** Ink on a dark page would vanish: light fill, dark text. */
  primary: '#F1F3F5',
  onPrimary: '#14171A',
  /** 6:1 on the dark card; white on it is only 2.8:1, so text on brand fills is dark. */
  brand: '#FF6B6B',
  onBrand: '#14171A',
  brandTint: '#3A1F23',
  infoTint: '#1C2530',
  infoIcon: '#A7B0BA',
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

/** Applies at once (the cache is what every screen reads), then saves for the next launch. */
export function chooseTheme(choice: ThemeChoice) {
  queryClient.setQueryData(['theme-choice'], choice);
  void saveThemeChoice(choice).catch(() => undefined);
}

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

type CssVars = Record<`--${string}`, string>;

/** NativeWind variables, the same tables as global.css. Set at the root from the resolved theme. */
export const cssVars: Record<'light' | 'dark', CssVars> = {
  light: {
    '--background': '216 15% 97%',
    '--foreground': '210 15% 9%',
    '--card': '0 0% 100%',
    '--card-foreground': '210 15% 9%',
    '--popover': '0 0% 100%',
    '--popover-foreground': '210 15% 9%',
    '--primary': '210 13% 9%',
    '--primary-foreground': '0 0% 100%',
    '--secondary': '210 16% 92%',
    '--secondary-foreground': '210 15% 9%',
    '--muted': '210 16% 92%',
    '--muted-foreground': '212 11% 39%',
    '--accent': '210 16% 92%',
    '--accent-foreground': '210 15% 9%',
    '--destructive': '0 65% 51%',
    '--destructive-foreground': '0 0% 100%',
    '--border': '210 14% 87%',
    '--input': '210 14% 80%',
    '--ring': '0 65% 51%',
    '--brand': '0 65% 51%',
    '--brand-foreground': '0 0% 100%',
    '--brand-tint': '0 86% 97%',
    '--info-tint': '210 31% 95%',
  },
  dark: {
    '--background': '214 19% 7%',
    '--foreground': '210 14% 95%',
    '--card': '214 18% 12%',
    '--card-foreground': '210 14% 95%',
    '--popover': '214 18% 12%',
    '--popover-foreground': '210 14% 95%',
    '--primary': '210 17% 95%',
    '--primary-foreground': '210 13% 9%',
    '--secondary': '213 15% 20%',
    '--secondary-foreground': '210 14% 95%',
    '--muted': '213 15% 20%',
    '--muted-foreground': '212 12% 69%',
    '--accent': '213 15% 20%',
    '--accent-foreground': '210 14% 95%',
    '--destructive': '0 65% 51%',
    '--destructive-foreground': '0 0% 100%',
    '--border': '213 15% 22%',
    '--input': '213 15% 28%',
    '--ring': '0 100% 71%',
    '--brand': '0 100% 71%',
    '--brand-foreground': '210 13% 9%',
    '--brand-tint': '351 30% 17%',
    '--info-tint': '213 26% 15%',
  },
};
