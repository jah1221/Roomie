import type { ColorSchemeName } from 'react-native';

// Match native appearance and keep server/client rendering consistent.
export function useColorScheme(): ColorSchemeName {
  return 'light';
}
