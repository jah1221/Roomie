export const palette = {
  yellow: '#F4C542', cream: '#FAF9F6', lavender: '#CDBAF5',
  mint: '#BCE8D4', peach: '#FFD6C4', charcoal: '#242424',
} as const;

export type ThemeColors = {
  page: string; card: string; text: string; textSecondary: string;
  border: string; inputBorder: string; primary: string; primaryPressed: string;
  onPrimary: string; secondaryPressed: string; focus: string;
  disabled: string; onDisabled: string; error: string; errorSurface: string;
  category: typeof palette;
};

export const lightColors = {
  page: palette.cream, card: '#FFFFFF', text: palette.charcoal,
  textSecondary: '#62605B', border: '#E4E0D8', inputBorder: '#817C72',
  primary: palette.yellow, primaryPressed: '#DDB02F', onPrimary: palette.charcoal,
  secondaryPressed: '#EEEAE1', focus: '#665000',
  disabled: '#E7E3DA', onDisabled: '#62605B', error: '#B42318', errorSurface: '#FEECE9',
  category: palette,
} as const satisfies ThemeColors;

export const darkColors = {
  page: '#191715', card: '#292521', text: palette.cream,
  textSecondary: '#C3BDB4', border: '#494239', inputBorder: '#A49B8D',
  primary: palette.yellow, primaryPressed: '#DDB02F', onPrimary: palette.charcoal,
  secondaryPressed: '#39332C', focus: palette.yellow,
  disabled: '#3D3831', onDisabled: '#C3BDB4', error: '#FFB4AB', errorSurface: '#472522',
  category: palette,
} as const satisfies ThemeColors;
