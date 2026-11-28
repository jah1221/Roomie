import { Platform, type TextStyle } from 'react-native';

const bodyFont = Platform.select({ ios: 'system-ui', android: 'normal', default: 'system-ui' });
const headingFont = Platform.select({
  ios: 'ui-rounded',
  android: 'normal',
  default: "'Nunito', ui-rounded, system-ui, sans-serif",
});

export const typography = {
  display: { fontFamily: headingFont, fontSize: 32, lineHeight: 40, fontWeight: '800' },
  title: { fontFamily: headingFont, fontSize: 26, lineHeight: 34, fontWeight: '700' },
  heading: { fontFamily: headingFont, fontSize: 20, lineHeight: 28, fontWeight: '700' },
  body: { fontFamily: bodyFont, fontSize: 16, lineHeight: 24, fontWeight: '400' },
  supporting: { fontFamily: bodyFont, fontSize: 14, lineHeight: 22, fontWeight: '400' },
  label: { fontFamily: bodyFont, fontSize: 16, lineHeight: 24, fontWeight: '600' },
  caption: { fontFamily: bodyFont, fontSize: 12, lineHeight: 18, fontWeight: '600' },
} as const satisfies Record<string, TextStyle>;
