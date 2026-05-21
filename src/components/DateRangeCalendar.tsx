import { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isAfter,
  isBefore,
  isSameDay,
  isSameMonth,
  startOfDay,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import { ChevronLeft, ChevronRight, X } from 'lucide-react-native';

import { useTheme } from '@/theme';

type Props = {
  visible: boolean;
  onClose: () => void;
  onApply: (range: { start: Date; end: Date }) => void;
  /** Optional initial range to highlight when the modal opens. */
  initial?: { start: Date; end: Date } | null;
};

type PendingRange = { start: Date; end: Date | null };

/**
 * Lightweight date-range calendar modal.
 *
 * No external calendar dependency — uses date-fns (already in the project)
 * to lay out a simple month grid. Tap a day to set the range start; tap
 * again to set the end. A third tap resets and starts a new range.
 */
export function DateRangeCalendar({ visible, onClose, onApply, initial }: Props) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [monthAnchor, setMonthAnchor] = useState<Date>(() =>
    startOfMonth(initial?.start ?? new Date()),
  );
  const [pending, setPending] = useState<PendingRange>(() => ({
    start: startOfDay(initial?.start ?? new Date()),
    end: initial?.end ? startOfDay(initial.end) : null,
  }));

  const weeks = useMemo(() => buildMonthGrid(monthAnchor), [monthAnchor]);
  const weekdayLabels = useMemo(() => getWeekdayLabels(), []);

  const handleDayPress = (d: Date) => {
    // If there's no end yet and the tapped day is after start, complete the range.
    if (pending.end === null) {
      if (isBefore(d, pending.start)) {
        setPending({ start: d, end: null });
      } else if (isSameDay(d, pending.start)) {
        setPending({ start: d, end: d });
      } else {
        setPending({ start: pending.start, end: d });
      }
      return;
    }
    // Range already complete → start a new one.
    setPending({ start: d, end: null });
  };

  const canApply = pending.start && pending.end;

  const apply = () => {
    if (!canApply || !pending.end) return;
    onApply({ start: pending.start, end: pending.end });
    onClose();
  };

  const clear = () => {
    const today = startOfDay(new Date());
    setPending({ start: today, end: null });
  };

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
              paddingTop: insets.top + 12,
              borderBottomColor: theme.colors.border,
            },
          ]}
        >
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: theme.colors.textPrimary }]}>
              Select date range
            </Text>
            <Text style={[styles.subtitle, { color: theme.colors.textMuted }]}>
              {pending.end
                ? `${format(pending.start, 'MMM d, yyyy')} – ${format(
                    pending.end,
                    'MMM d, yyyy',
                  )}`
                : `Start: ${format(pending.start, 'MMM d, yyyy')} · tap end date`}
            </Text>
          </View>
          <Pressable
            onPress={onClose}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Close calendar"
            style={[
              styles.closeBtn,
              { backgroundColor: theme.colors.surface },
            ]}
          >
            <X size={18} color={theme.colors.textPrimary} />
          </Pressable>
        </View>

        {/* Month navigator */}
        <View style={styles.monthRow}>
          <Pressable
            onPress={() => setMonthAnchor((m) => subMonths(m, 1))}
            hitSlop={10}
            style={[styles.monthNavBtn, { backgroundColor: theme.colors.surface }]}
            accessibilityLabel="Previous month"
          >
            <ChevronLeft size={18} color={theme.colors.textPrimary} />
          </Pressable>
          <Text style={[styles.monthLabel, { color: theme.colors.textPrimary }]}>
            {format(monthAnchor, 'MMMM yyyy')}
          </Text>
          <Pressable
            onPress={() => setMonthAnchor((m) => addMonths(m, 1))}
            hitSlop={10}
            style={[styles.monthNavBtn, { backgroundColor: theme.colors.surface }]}
            accessibilityLabel="Next month"
          >
            <ChevronRight size={18} color={theme.colors.textPrimary} />
          </Pressable>
        </View>

        {/* Weekday headings */}
        <View style={styles.weekRow}>
          {weekdayLabels.map((d) => (
            <Text
              key={d}
              style={[styles.weekLabel, { color: theme.colors.textMuted }]}
            >
              {d}
            </Text>
          ))}
        </View>

        {/* Day grid */}
        <View style={styles.grid}>
          {weeks.map((week, wi) => (
            <View key={wi} style={styles.weekRow}>
              {week.map((day) => (
                <DayCell
                  key={day.toISOString()}
                  day={day}
                  monthAnchor={monthAnchor}
                  pending={pending}
                  onPress={handleDayPress}
                />
              ))}
            </View>
          ))}
        </View>

        {/* Footer actions */}
        <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
          <Pressable
            onPress={clear}
            style={({ pressed }) => [
              styles.secondaryBtn,
              {
                borderColor: theme.colors.border,
                backgroundColor: theme.colors.surface,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
            accessibilityRole="button"
          >
            <Text
              style={[styles.secondaryBtnText, { color: theme.colors.textPrimary }]}
            >
              Clear
            </Text>
          </Pressable>
          <Pressable
            onPress={apply}
            disabled={!canApply}
            style={({ pressed }) => [
              styles.primaryBtn,
              {
                backgroundColor: canApply ? theme.colors.brand : theme.colors.border,
                opacity: pressed ? 0.9 : 1,
              },
            ]}
            accessibilityRole="button"
            accessibilityState={{ disabled: !canApply }}
          >
            <Text style={[styles.primaryBtnText, { color: '#FFFFFF' }]}>Apply</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

// ---------- Pieces ----------

function DayCell({
  day,
  monthAnchor,
  pending,
  onPress,
}: {
  day: Date;
  monthAnchor: Date;
  pending: PendingRange;
  onPress: (d: Date) => void;
}) {
  const theme = useTheme();
  const inMonth = isSameMonth(day, monthAnchor);
  const today = isSameDay(day, new Date());
  const isStart = isSameDay(day, pending.start);
  const isEnd = pending.end ? isSameDay(day, pending.end) : false;
  const inRange =
    pending.end &&
    !isBefore(day, pending.start) &&
    !isAfter(day, pending.end);
  const isEdge = isStart || isEnd;

  return (
    <Pressable
      onPress={() => onPress(day)}
      style={styles.dayCell}
      accessibilityRole="button"
      accessibilityLabel={format(day, 'MMMM d, yyyy')}
    >
      {inRange && !isEdge ? (
        <View
          style={[
            styles.rangeFill,
            { backgroundColor: theme.colors.brandSoft },
          ]}
        />
      ) : null}
      <View
        style={[
          styles.dayInner,
          isEdge && {
            backgroundColor: theme.colors.brand,
          },
        ]}
      >
        <Text
          style={[
            styles.dayText,
            {
              color: isEdge
                ? '#FFFFFF'
                : inMonth
                ? theme.colors.textPrimary
                : theme.colors.textMuted,
              fontWeight: today || isEdge ? '800' : '500',
              opacity: inMonth ? 1 : 0.4,
            },
          ]}
        >
          {format(day, 'd')}
        </Text>
        {today && !isEdge ? (
          <View
            style={[styles.todayDot, { backgroundColor: theme.colors.brand }]}
          />
        ) : null}
      </View>
    </Pressable>
  );
}

// ---------- Helpers ----------

function buildMonthGrid(anchor: Date): Date[][] {
  const start = startOfWeek(startOfMonth(anchor), { weekStartsOn: 0 });
  const end = endOfWeek(endOfMonth(anchor), { weekStartsOn: 0 });
  const days = eachDayOfInterval({ start, end });
  const weeks: Date[][] = [];
  for (let i = 0; i < days.length; i += 7) {
    weeks.push(days.slice(i, i + 7));
  }
  return weeks;
}

function getWeekdayLabels(): string[] {
  // Sunday-first headings matching the grid's `weekStartsOn: 0`.
  const base = startOfWeek(new Date(), { weekStartsOn: 0 });
  return Array.from({ length: 7 }, (_, i) =>
    format(new Date(base.getTime() + i * 86_400_000), 'EEEEEE'),
  );
}

// ---------- Styles ----------

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  subtitle: {
    marginTop: 4,
    fontSize: 12.5,
    fontWeight: '600',
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },

  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
  },
  monthNavBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthLabel: {
    fontSize: 16,
    fontWeight: '800',
  },

  weekRow: {
    flexDirection: 'row',
    paddingHorizontal: 10,
  },
  weekLabel: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    paddingVertical: 8,
  },

  grid: {
    paddingHorizontal: 10,
    paddingTop: 4,
  },
  dayCell: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: 42,
    position: 'relative',
  },
  rangeFill: {
    ...StyleSheet.absoluteFillObject,
  },
  dayInner: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayText: {
    fontSize: 14,
  },
  todayDot: {
    position: 'absolute',
    bottom: 4,
    width: 4,
    height: 4,
    borderRadius: 2,
  },

  footer: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 16,
    marginTop: 'auto',
  },
  secondaryBtn: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  primaryBtn: {
    flex: 2,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
});
