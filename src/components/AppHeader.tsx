import { ReactNode, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bell } from 'lucide-react-native';

import { AlertsSheet } from '@/features/alerts/components/AlertsSheet';
import { useAlerts } from '@/hooks/useAlerts';
import { useCurrentPlant } from '@/hooks/useCurrentPlant';

import { BrandLogo } from './BrandLogo';

type AppHeaderProps = {
  /**
   * Override the right-side slot. When omitted, a notifications bell with an
   * unread-count badge is rendered; tapping it opens the alerts modal.
   */
  right?: ReactNode;
  /** Whether the dark navy background is used (default) or a light variant. */
  variant?: 'dark' | 'light';
};

const HEADER_DARK = '#0E1A24';
const DANGER = '#F25C73';

/**
 * Shared header used across authenticated screens.
 *
 * Brand logo on the left + a notifications bell on the right (with an unread
 * badge tied to the active plant's alerts). Tapping the bell opens
 * `AlertsSheet`, a slide-up modal listing every alert.
 */
export function AppHeader({ right, variant = 'dark' }: AppHeaderProps) {
  const insets = useSafeAreaInsets();
  const isDark = variant === 'dark';
  const [alertsOpen, setAlertsOpen] = useState(false);
  const plant = useCurrentPlant();
  const { alerts } = useAlerts(plant?.id);
  const unreadCount = alerts.filter((a) => !a.read).length;

  return (
    <>
      <View
        style={[
          styles.container,
          {
            backgroundColor: isDark ? HEADER_DARK : '#FFFFFF',
            paddingTop: insets.top + 10,
          },
        ]}
      >
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <BrandLogo size={22} />
        <View style={styles.rightSlot}>
          {right ?? (
            <NotificationsButton
              isDark={isDark}
              unreadCount={unreadCount}
              onPress={() => setAlertsOpen(true)}
            />
          )}
        </View>
      </View>

      <AlertsSheet
        visible={alertsOpen}
        onClose={() => setAlertsOpen(false)}
      />
    </>
  );
}

function NotificationsButton({
  isDark,
  unreadCount,
  onPress,
}: {
  isDark: boolean;
  unreadCount: number;
  onPress: () => void;
}) {
  const iconColor = isDark ? '#FFFFFF' : HEADER_DARK;
  const bg = isDark ? 'rgba(255, 255, 255, 0.08)' : '#F1F4F8';
  const hasUnread = unreadCount > 0;

  return (
    <Pressable
      onPress={onPress}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={
        hasUnread
          ? `Open notifications, ${unreadCount} unread`
          : 'Open notifications'
      }
      style={({ pressed }) => [
        styles.bellBtn,
        { backgroundColor: bg, opacity: pressed ? 0.85 : 1 },
      ]}
    >
      <Bell size={18} color={iconColor} strokeWidth={2.2} />
      {hasUnread ? (
        <View
          style={[
            styles.badge,
            { borderColor: isDark ? HEADER_DARK : '#FFFFFF' },
          ]}
        >
          <Text style={styles.badgeText} numberOfLines={1}>
            {unreadCount > 9 ? '9+' : unreadCount}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 22,
    paddingBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rightSlot: {
    minWidth: 34,
    alignItems: 'flex-end',
  },
  bellBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: DANGER,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 2,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
});
