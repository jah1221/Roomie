import { darkColors, lightColors, type ThemeColors } from './colors';
import { radii } from './radii';
import { layout, spacing } from './spacing';
import { RoomieThemeProvider, useThemePreference, type ThemePreference } from './theme-context';
import { typography } from './typography';

export { palette, lightColors, darkColors, type ThemeColors } from './colors';
export { radii } from './radii';
export { layout, spacing } from './spacing';
export { typography } from './typography';
export { RoomieThemeProvider, useThemePreference, type ThemePreference };

export type RoomieTheme = {
  mode: 'light' | 'dark';
  colors: ThemeColors;
  spacing: typeof spacing;
  radii: typeof radii;
  typography: typeof typography;
  layout: typeof layout;
};

export const themes = {
  light: { mode: 'light', colors: lightColors, spacing, radii, typography, layout },
  dark: { mode: 'dark', colors: darkColors, spacing, radii, typography, layout },
} as const satisfies Record<'light' | 'dark', RoomieTheme>;

export function useRoomieTheme(): RoomieTheme {
  const { resolvedMode } = useThemePreference();
  return themes[resolvedMode];
}
