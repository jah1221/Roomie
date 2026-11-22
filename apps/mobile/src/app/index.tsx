
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function HomeScreen() {
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <View style={styles.iconContainer}>
          <Text style={styles.icon}>🏠</Text>
        </View>

        <Text style={styles.title}>Roomie</Text>

        <Text style={styles.subtitle}>
          A fairer way to share household responsibilities.
        </Text>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>
            Welcome to Roomie!
          </Text>

          <Text style={styles.cardDescription}>
            Organize chores, manage schedules, and
            share responsibilities fairly with your
            housemates.
          </Text>
        </View>

        <Text style={styles.footer}>
          Your home. Your team. Our balance.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
    gap: 20,
  },
  iconContainer: {
    width: 100,
    height: 100,
    borderRadius: 30,
    backgroundColor: '#E0F2FE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  icon: {
    fontSize: 48,
  },
  title: {
    fontSize: 42,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -1,
  },
  subtitle: {
    fontSize: 16,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 24,
  },
  card: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    marginTop: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 12,
  },
  cardDescription: {
    fontSize: 15,
    color: '#64748B',
    lineHeight: 24,
  },
  footer: {
    fontSize: 13,
    color: '#94A3B8',
    marginTop: 20,
  },
});
