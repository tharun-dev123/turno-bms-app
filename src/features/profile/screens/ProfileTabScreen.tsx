import { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  LogOut,
  Mail,
  MapPin,
  Monitor,
  Moon,
  Phone,
  Sun,
  User2,
} from 'lucide-react-native';

import { AppHeader } from '@/components/AppHeader';
import { Card } from '@/components/Card';
import { useAuthStore } from '@/store/authStore';
import { usePlantStore } from '@/store/plantStore';
import { useUiStore, type ThemeMode } from '@/store/uiStore';
import { useTheme } from '@/theme';

/**
 * Profile tab — identity card, customer details, appearance (theme) toggle,
 * and sign-out. Colors flow from `useTheme()`, so switching the theme here
 * re-themes the entire app instantly.
 */
export function ProfileTabScreen() {
  const theme = useTheme();
  const user = useAuthStore((s) => s.user);
  const signOut = useAuthStore((s) => s.signOut);
  const clearPlant = usePlantStore((s) => s.setCurrentPlantId);

  const logout = async () => {
    await clearPlant(null);
    await signOut();
  };

  const initial = (user?.name ?? 'T').slice(0, 1).toUpperCase();

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.bg }]}>
      <AppHeader />
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* Identity */}
        <Card style={styles.identity}>
          <View
            style={[
              styles.avatar,
              { backgroundColor: theme.colors.brandSoft },
            ]}
          >
            <Text style={[styles.avatarText, { color: theme.colors.brand }]}>
              {initial}
            </Text>
          </View>
          <Text style={[styles.name, { color: theme.colors.textPrimary }]}>
            {user?.name ?? 'Turno Customer'}
          </Text>
          <Text style={[styles.phone, { color: theme.colors.textMuted }]}>
            {user?.phone ?? '—'}
          </Text>
        </Card>

        {/* Details */}
        <SectionLabel text="Contact Details" />
        <Card style={styles.details}>
          <DetailRow
            icon={<User2 size={18} color={theme.colors.brand} />}
            label="Full Name"
            value={user?.name ?? '—'}
          />
          <Divider />
          <DetailRow
            icon={<Phone size={18} color={theme.colors.brand} />}
            label="Phone"
            value={user?.phone ?? '—'}
          />
          <Divider />
          <DetailRow
            icon={<Mail size={18} color={theme.colors.brand} />}
            label="Email"
            value={user?.email ?? 'Not provided'}
            muted={!user?.email}
          />
          <Divider />
          <DetailRow
            icon={<MapPin size={18} color={theme.colors.brand} />}
            label="Address"
            value={user?.address ?? 'Not provided'}
            muted={!user?.address}
          />
          <Divider />
          <DetailRow
            icon={<Phone size={18} color={theme.colors.brand} />}
            label="Alternate Contact"
            value={user?.altPhone ? `+91 ${user.altPhone}` : 'Not provided'}
            muted={!user?.altPhone}
          />
        </Card>

        {/* Appearance / theme toggle */}
        <SectionLabel text="Appearance" />
        <ThemeToggleCard />

        {/* Sign out */}
        <Pressable
          onPress={() => void logout()}
          style={({ pressed }) => [
            styles.signOut,
            {
              backgroundColor: theme.colors.dangerSoft,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
          accessibilityRole="button"
          accessibilityLabel="Sign out"
        >
          <LogOut size={18} color={theme.colors.danger} />
          <Text style={[styles.signOutText, { color: theme.colors.danger }]}>
            Sign out
          </Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

// ------- Pieces -------

function SectionLabel({ text }: { text: string }) {
  const theme = useTheme();
  return (
    <Text
      style={[styles.sectionLabel, { color: theme.colors.textMuted }]}
      accessibilityRole="header"
    >
      {text}
    </Text>
  );
}

function Divider() {
  const theme = useTheme();
  return (
    <View
      style={[styles.divider, { backgroundColor: theme.colors.border }]}
    />
  );
}

type DetailRowProps = {
  icon: ReactNode;
  label: string;
  value: string;
  muted?: boolean;
};

function DetailRow({ icon, label, value, muted = false }: DetailRowProps) {
  const theme = useTheme();
  return (
    <View style={styles.detailRow}>
      <View
        style={[
          styles.detailIcon,
          { backgroundColor: theme.colors.brandSoft },
        ]}
      >
        {icon}
      </View>
      <View style={styles.detailText}>
        <Text style={[styles.detailLabel, { color: theme.colors.textMuted }]}>
          {label}
        </Text>
        <Text
          style={[
            styles.detailValue,
            {
              color: muted ? theme.colors.textMuted : theme.colors.textPrimary,
              fontStyle: muted ? 'italic' : 'normal',
            },
          ]}
          numberOfLines={2}
        >
          {value}
        </Text>
      </View>
    </View>
  );
}

// ---- Theme toggle ----

type ModeOption = {
  mode: ThemeMode;
  label: string;
  icon: (color: string) => ReactNode;
};

const MODE_OPTIONS: ModeOption[] = [
  { mode: 'system', label: 'System', icon: (c) => <Monitor size={16} color={c} strokeWidth={2.2} /> },
  { mode: 'light', label: 'Light', icon: (c) => <Sun size={16} color={c} strokeWidth={2.2} /> },
  { mode: 'dark', label: 'Dark', icon: (c) => <Moon size={16} color={c} strokeWidth={2.2} /> },
];

function ThemeToggleCard() {
  const theme = useTheme();
  const themeMode = useUiStore((s) => s.themeMode);
  const setThemeMode = useUiStore((s) => s.setThemeMode);

  return (
    <Card style={styles.themeCard}>
      <View style={styles.themeHeader}>
        <View
          style={[
            styles.detailIcon,
            { backgroundColor: theme.colors.brandSoft },
          ]}
        >
          {theme.mode === 'dark' ? (
            <Moon size={18} color={theme.colors.brand} strokeWidth={2.2} />
          ) : (
            <Sun size={18} color={theme.colors.brand} strokeWidth={2.2} />
          )}
        </View>
        <View style={styles.detailText}>
          <Text
            style={[styles.detailLabel, { color: theme.colors.textMuted }]}
          >
            Theme
          </Text>
          <Text
            style={[styles.detailValue, { color: theme.colors.textPrimary }]}
          >
            {modeDescription(themeMode, theme.mode)}
          </Text>
        </View>
      </View>

      <View
        style={[
          styles.segmented,
          { backgroundColor: theme.colors.inputBg },
        ]}
      >
        {MODE_OPTIONS.map((opt) => {
          const selected = opt.mode === themeMode;
          const fg = selected
            ? theme.colors.textPrimary
            : theme.colors.textSecondary;
          return (
            <Pressable
              key={opt.mode}
              onPress={() => void setThemeMode(opt.mode)}
              style={({ pressed }) => [
                styles.segment,
                selected && {
                  backgroundColor: theme.colors.surface,
                  shadowColor: '#000',
                  shadowOpacity: 0.06,
                  shadowOffset: { width: 0, height: 2 },
                  shadowRadius: 4,
                  elevation: 2,
                },
                pressed && { opacity: 0.9 },
              ]}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={`${opt.label} theme`}
            >
              {opt.icon(fg)}
              <Text
                style={[
                  styles.segmentText,
                  {
                    color: fg,
                    fontWeight: selected ? '800' : '600',
                  },
                ]}
              >
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </Card>
  );
}

function modeDescription(mode: ThemeMode, resolved: 'light' | 'dark'): string {
  if (mode === 'system') {
    return `Follows system · currently ${resolved === 'dark' ? 'Dark' : 'Light'}`;
  }
  return mode === 'dark' ? 'Dark mode' : 'Light mode';
}

// ------- Styles -------

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: {
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 28,
    gap: 16,
  },

  sectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    marginTop: 4,
    marginBottom: 2,
    marginLeft: 4,
  },

  // Identity
  identity: {
    alignItems: 'center',
    paddingVertical: 26,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  avatarText: {
    fontSize: 30,
    fontWeight: '800',
  },
  name: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  phone: {
    marginTop: 4,
    fontSize: 14,
    fontWeight: '500',
  },

  // Details
  details: {
    paddingVertical: 4,
    paddingHorizontal: 4,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 12,
    gap: 14,
  },
  detailIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailText: { flex: 1 },
  detailLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  detailValue: {
    marginTop: 3,
    fontSize: 15,
    fontWeight: '600',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 62,
  },

  // Theme card
  themeCard: {
    paddingVertical: 16,
    paddingHorizontal: 16,
    gap: 14,
  },
  themeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  segmented: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 4,
    gap: 4,
  },
  segment: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 10,
    paddingVertical: 10,
  },
  segmentText: {
    fontSize: 13,
    letterSpacing: 0.2,
  },

  // Sign out
  signOut: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderRadius: 14,
    paddingVertical: 16,
    marginTop: 8,
  },
  signOutText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
