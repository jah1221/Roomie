export const palette = {
  yellow: '#F4C542',
  cream: '#FAF9F6',
  lavender: '#CDBAF5',
  mint: '#BCE8D4',
  peach: '#FFD6C4',
  charcoal: '#242424',
} as const;

export type ThemeColors = {
  page: string;
  card: string;
  text: string;
  textSecondary: string;
  border: string;
  inputBorder: string;
  primary: string;
  primaryPressed: string;
  onPrimary: string;
  secondaryPressed: string;
  focus: string;
  disabled: string;
  onDisabled: string;
  error: string;
  errorSurface: string;
  surfaceHighlight: string;
  surfaceSubtle: string;
  clayBorder: string;
  pillBg: string;
  pillBorder: string;
  warningBg: string;
  warningBorder: string;
  warningText: string;
  dangerBg: string;
  dangerBorder: string;
  dangerText: string;
  tabBarBg: string;
  navFabIdle: string;
  navFabIdleIcon: string;
  navFabRing: string;
  blobTint: string;
  highlightUnderline: string;
  modalCardBg: string;
  category: typeof palette;
};

export const lightColors = {
  page: palette.cream,
  card: '#FFFFFF',
  text: palette.charcoal,
  textSecondary: '#62605B',
  border: '#E4E0D8',
  inputBorder: '#817C72',
  primary: palette.yellow,
  primaryPressed: '#DDB02F',
  onPrimary: palette.charcoal,
  secondaryPressed: '#EEEAE1',
  focus: '#665000',
  disabled: '#E7E3DA',
  onDisabled: '#62605B',
  error: '#B42318',
  errorSurface: '#FEECE9',
  surfaceHighlight: '#FFFDF5',
  surfaceSubtle: '#F9F6EE',
  clayBorder: '#F3E3B3',
  pillBg: '#FFFFFF',
  pillBorder: '#EFEAE0',
  warningBg: '#FFF7E0',
  warningBorder: '#F3E3B3',
  warningText: '#7A5400',
  dangerBg: '#FEECE9',
  dangerBorder: '#F5C2B8',
  dangerText: '#B42318',
  tabBarBg: '#FFFFFF',
  navFabIdle: '#FFF4CC',
  navFabIdleIcon: '#6B5836',
  navFabRing: '#FFFFFF',
  blobTint: '#FBE7B2',
  highlightUnderline: '#FBE08A',
  modalCardBg: '#FFFDF7',
  category: palette,
} as const satisfies ThemeColors;

export const darkColors = {
  page: '#1E1D1B',
  card: '#282623',
  text: '#E6E2DA',
  textSecondary: '#A39D93',
  border: '#383531',
  inputBorder: '#7D766B',
  primary: '#D9B24C',
  primaryPressed: '#C69F3B',
  onPrimary: '#1E1D1B',
  secondaryPressed: '#33302C',
  focus: '#D9B24C',
  disabled: '#33302B',
  onDisabled: '#8F897F',
  error: '#E59891',
  errorSurface: '#382524',
  surfaceHighlight: '#2E2B26',
  surfaceSubtle: '#22201E',
  clayBorder: '#473E2E',
  pillBg: '#2E2B27',
  pillBorder: '#3C3833',
  warningBg: '#322B1F',
  warningBorder: '#4D412A',
  warningText: '#DFC070',
  dangerBg: '#382524',
  dangerBorder: '#5B3A37',
  dangerText: '#E59891',
  tabBarBg: '#23211E',
  navFabIdle: '#322D25',
  navFabIdleIcon: '#D9BC73',
  navFabRing: '#23211E',
  blobTint: '#2E2920',
  highlightUnderline: '#4A3E24',
  modalCardBg: '#292724',
  category: palette,
} as const satisfies ThemeColors;
