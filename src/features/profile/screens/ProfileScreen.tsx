import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ChevronRight, LogOut } from 'lucide-react-native';

import { Card } from '@/components/Card';
import { Header } from '@/components/Header';
import { Screen } from '@/components/Screen';
import { useAuthStore } from '@/store/authStore';
import { usePlantStore } from '@/store/plantStore';
import { useTheme } from '@/theme';

const ROWS: { key: string; label: string; hint: string }[] = [
  { key: 'plants', label: 'My Plants', hint: 'Add or switch plants' },
  { key: 'alerts', label: 'Notifications & Alerts', hint: 'Manage push + thresholds' },
  { key: 'warranty', label: 'Warranty & Documents', hint: 'Status, expiry, docs' },
  { key: 'support', label: 'Support', hint: 'Raise a ticket / chat' },
  { key: 'settings', label: 'Settings', hint: 'Units, language, theme' },
  { key: 'about', label: 'About', hint: 'Version, terms, privacy' },
];

export function ProfileScreen() {
  const theme = useTheme();
  const user = useAuthStore((s) => s.user);
  const signOut = useAuthStore((s) => s.signOut);
  const setPlant = usePlantStore((s) => s.setCurrentPlantId);

  const logout = async () => {
    await setPlant(null);
    await signOut();
  };

  return (
    <Screen>
      <Header title="Me" />
      <ScrollView showsVerticalScrollIndicator={false}>
        <Card>
          <Text style={[{ color: theme.colors.textPrimary, ...theme.typography.h2 }]}>
            {user?.name ?? 'Turno Customer'}
          </Text>
          <Text
            style={[
              { color: theme.colors.textMuted, ...theme.typography.caption, marginTop: 4 },
            ]}
          >
            {user?.phone ?? '—'}
          </Text>
        </Card>

        <View style={{ height: 12 }} />
        {ROWS.map((r, i) => (
          <View key={r.key}>
            <Pressable>
              <Card style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text
                    style={[
                      { color: theme.colors.textPrimary, ...theme.typography.h3 },
                    ]}
                  >
                    {r.label}
                  </Text>
                  <Text
                    style={[
                      {
                        color: theme.colors.textMuted,
                        ...theme.typography.caption,
                        marginTop: 2,
                      },
                    ]}
                  >
                    {r.hint}
                  </Text>
                </View>
                <ChevronRight size={18} color={theme.colors.textMuted} />
              </Card>
            </Pressable>
            {i < ROWS.length - 1 ? <View style={{ height: 8 }} /> : null}
          </View>
        ))}

        <View style={{ height: 20 }} />
        <Pressable onPress={() => void logout()}>
          <Card style={[styles.row, { borderColor: theme.colors.dangerSoft }]}>
            <LogOut size={18} color={theme.colors.danger} />
            <Text style={{ color: theme.colors.danger, ...theme.typography.bodyBold }}>
              Sign out
            </Text>
          </Card>
        </Pressable>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
