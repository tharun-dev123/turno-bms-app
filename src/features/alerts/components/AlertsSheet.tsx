import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AlertTriangle,
  BellOff,
  CheckCircle2,
  Info,
  ShieldAlert,
  X,
  type LucideIcon,
} from 'lucide-react-native';

import { useAlerts, useMarkAlertRead } from '@/hooks/useAlerts';
import { useCurrentPlant } from '@/hooks/useCurrentPlant';
import { useTheme } from '@/theme';
import type { Alert as AlertItem } from '@/types/domain';

type Props = {
  visible: boolean;
  onClose: () => void;
};

/**
 * Bottom-sheet style modal that lists all alerts for the active plant.
 * Tapping an unread alert marks it as read (optimistically) so the bell
 * badge updates immediately.
 */
export function AlertsSheet({ visible, onClose }: Props) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const plant = useCurrentPlant();
  const { alerts, isLoading } = useAlerts(plant?.id);
  const markRead = useMarkAlertRead(plant?.id);

  const sorted = [...alerts].sort((a, b) => (a.at < b.at ? 1 : -1));
  const unreadCount = alerts.filter((a) => !a.read).length;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={[styles.root, { backgroundColor: theme.colors.bg }]}>
        {/* Header */}
        <View
          style={[
            styles.header,
            {
              borderBottomColor: theme.colors.border,
              paddingTop: insets.top + 12,
            },
          ]}
        >
          <View style={{ flex: 1 }}>
            <Text
              style={[styles.title, { color: theme.colors.textPrimary }]}
            >
              Notifications
            </Text>
            <Text
              style={[styles.subtitle, { color: theme.colors.textMuted }]}
            >
              {unreadCount > 0
                ? `${unreadCount} unread · ${alerts.length} total`
                : `${alerts.length} alert${alerts.length === 1 ? '' : 's'}`}
            </Text>
          </View>
          <Pressable
            onPress={onClose}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Close notifications"
            style={[
              styles.closeBtn,
              { backgroundColor: theme.colors.surface },
            ]}
          >
            <X size={18} color={theme.colors.textPrimary} />
          </Pressable>
        </View>

        {/* List */}
        {isLoading ? (
          <LoadingState />
        ) : sorted.length === 0 ? (
          <EmptyState />
        ) : (
          <FlatList
            data={sorted}
            keyExtractor={(a) => a.id}
            contentContainerStyle={[
              styles.listContent,
              { paddingBottom: insets.bottom + 24 },
            ]}
            ItemSeparatorComponent={Separator}
            renderItem={({ item }) => (
              <AlertRow
                alert={item}
                onPress={() => {
                  if (!item.read) markRead.mutate(item.id);
                }}
              />
            )}
          />
        )}
      </View>
    </Modal>
  );
}

// ---------- Pieces ----------

function AlertRow({
  alert,
  onPress,
}: {
  alert: AlertItem;
  onPress: () => void;
}) {
  const theme = useTheme();
  const visual = severityVisual(alert.severity, theme.colors);
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: alert.read
            ? theme.colors.surface
            : theme.colors.surfaceElevated,
          borderColor: alert.read ? theme.colors.border : visual.fg,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
      accessibilityRole="button"
      accessibilityLabel={`${alert.title}${alert.read ? '' : ', unread'}`}
    >
      <View style={[styles.rowIcon, { backgroundColor: visual.bg }]}>
        <visual.Icon size={18} color={visual.fg} strokeWidth={2.4} />
      </View>
      <View style={{ flex: 1 }}>
        <View style={styles.rowTopLine}>
          <Text
            style={[styles.rowTitle, { color: theme.colors.textPrimary }]}
            numberOfLines={1}
          >
            {alert.title}
          </Text>
          {!alert.read ? (
            <View style={[styles.unreadDot, { backgroundColor: visual.fg }]} />
          ) : null}
        </View>
        <Text
          style={[styles.rowBody, { color: theme.colors.textSecondary }]}
          numberOfLines={2}
        >
          {alert.message}
        </Text>
        <Text
          style={[styles.rowMeta, { color: theme.colors.textMuted }]}
        >
          {formatRelative(alert.at)} · {severityLabel(alert.severity)}
        </Text>
      </View>
    </Pressable>
  );
}

function EmptyState() {
  const theme = useTheme();
  return (
    <View style={styles.empty}>
      <View
        style={[
          styles.emptyIcon,
          { backgroundColor: theme.colors.brandSoft },
        ]}
      >
        <BellOff size={28} color={theme.colors.brand} strokeWidth={2} />
      </View>
      <Text style={[styles.emptyTitle, { color: theme.colors.textPrimary }]}>
        All clear
      </Text>
      <Text style={[styles.emptyBody, { color: theme.colors.textMuted }]}>
        No notifications for this device right now.
      </Text>
    </View>
  );
}

function LoadingState() {
  const theme = useTheme();
  return (
    <View style={styles.empty}>
      <Text style={[styles.emptyBody, { color: theme.colors.textMuted }]}>
        Loading notifications…
      </Text>
    </View>
  );
}

function Separator() {
  return <View style={{ height: 10 }} />;
}

// ---------- Helpers ----------

type SeverityVisual = {
  fg: string;
  bg: string;
  Icon: LucideIcon;
};

function severityVisual(
  severity: AlertItem['severity'],
  c: ReturnType<typeof useTheme>['colors'],
): SeverityVisual {
  switch (severity) {
    case 'critical':
      return { fg: c.danger, bg: c.dangerSoft, Icon: ShieldAlert };
    case 'error':
      return { fg: c.danger, bg: c.dangerSoft, Icon: AlertTriangle };
    case 'warning':
      return { fg: c.warning, bg: c.warningSoft, Icon: AlertTriangle };
    case 'info':
    default:
      return { fg: c.info, bg: c.infoSoft, Icon: Info };
  }
}

function severityLabel(s: AlertItem['severity']): string {
  switch (s) {
    case 'critical':
      return 'Critical';
    case 'error':
      return 'Error';
    case 'warning':
      return 'Warning';
    case 'info':
    default:
      return 'Info';
  }
}

function formatRelative(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  if (ms < 60_000) return 'Just now';
  const m = Math.floor(ms / 60_000);
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} hr ago`;
  const d = Math.floor(h / 24);
  return `${d} day${d === 1 ? '' : 's'} ago`;
}

// ---------- Styles ----------

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  subtitle: {
    marginTop: 2,
    fontSize: 13,
    fontWeight: '500',
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    padding: 16,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rowTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  rowBody: {
    marginTop: 4,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
  },
  rowMeta: {
    marginTop: 6,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },

  // Empty
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 12,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  emptyBody: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
});
