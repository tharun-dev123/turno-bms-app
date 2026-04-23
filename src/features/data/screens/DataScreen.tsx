import { StyleSheet, Text } from 'react-native';

import { Card } from '@/components/Card';
import { Header } from '@/components/Header';
import { Screen } from '@/components/Screen';
import { useTheme } from '@/theme';

export function DataScreen() {
  const theme = useTheme();
  return (
    <Screen>
      <Header title="Data" />
      <Card style={styles.card}>
        <Text style={[{ color: theme.colors.textPrimary, ...theme.typography.h2 }]}>
          Coming up next
        </Text>
        <Text style={[{ color: theme.colors.textSecondary, ...theme.typography.body, marginTop: 8 }]}>
          SoH vs Cycles chart, Energy (Charging/Discharging Wh), Cycles, EFC and Temperature series,
          filtered by Day / Month / Year / Lifetime.
        </Text>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({ card: { marginTop: 12 } });
