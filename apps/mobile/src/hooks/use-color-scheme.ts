import type { ColorSchemeName } from 'react-native';

// Roomie currently uses light mode regardless of the device appearance.
export function useColorScheme(): ColorSchemeName {
  return 'light';
}
