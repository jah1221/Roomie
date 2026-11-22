import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

// Keep the diagnostic URL usable without NativeWind or its ambient className types.
export default function NativeWindTest() {
  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.title}>Roomie</Text>
        <Text style={styles.description}>NativeWind styling test</Text>
        <View style={styles.status}>
          <Text style={styles.statusText}>NativeWind integration is disabled.</Text>
          <Text style={styles.statusText}>This screen uses React Native StyleSheet.</Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center', paddingHorizontal: 24, backgroundColor: '#FAF9F6' },
  card: { width: '100%', borderRadius: 24, backgroundColor: '#FFFFFF', padding: 24 },
  title: { textAlign: 'center', fontSize: 30, fontWeight: '700', color: '#0F172A' },
  description: { marginTop: 12, textAlign: 'center', fontSize: 16, color: '#475569' },
  status: { marginTop: 24, borderRadius: 12, backgroundColor: '#BCE8D4', padding: 16, gap: 8 },
  statusText: { textAlign: 'center', fontSize: 16, color: '#242424' },
});
