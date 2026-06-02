import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Thermometer } from 'lucide-react-native';

import { useTheme } from '@/theme';

type Props = {
  maxTempC: number;
  minTempC: number;
};

const COLD = '#2F6BF5'; // blue — MIN TEMP
const HOT = '#EF4444'; // red — MAX TEMP

/**
 * Dual-gradient temperature cards. Left card (MIN TEMP) uses a cool blue wash,
 * right card (MAX TEMP) uses a warm red wash. Each shows the current reading
 * or "—" when no temperature is available — there is no synthetic sparkline.
 */
export function TemperatureDualCard({ maxTempC, minTempC }: Props) {
  return (
    <View style={styles.row}>
      <TempTile
        label="MIN TEMP"
        value={minTempC}
        accent={COLD}
        gradientFrom="rgba(47, 107, 245, 0.10)"
        gradientTo="rgba(47, 107, 245, 0.02)"
      />
      <TempTile
        label="MAX TEMP"
        value={maxTempC}
        accent={HOT}
        gradientFrom="rgba(239, 68, 68, 0.10)"
        gradientTo="rgba(239, 68, 68, 0.02)"
      />
    </View>
  );
}

function TempTile({
  label,
  value,
  accent,
  gradientFrom,
  gradientTo,
}: {
  label: string;
  value: number;
  accent: string;
  gradientFrom: string;
  gradientTo: string;
}) {
  const theme = useTheme();
  // A battery cell never reads 0°C in practice, so treat 0/invalid as "no
  // reading" and render an em dash rather than a misleading "0".
  const hasReading = Number.isFinite(value) && value > 0;
  return (
    <LinearGradient
      colors={[gradientFrom, gradientTo]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.card, { borderColor: theme.colors.border }]}
    >
      <View style={styles.topRow}>
        <View
          style={[
            styles.iconTile,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
          ]}
        >
          <Thermometer size={20} color={accent} strokeWidth={2.2} />
        </View>
        <View style={styles.textCol}>
          <Text style={[styles.label, { color: accent }]} numberOfLines={1}>
            {label}
          </Text>
          <View style={styles.valueRow}>
            {hasReading ? (
              <>
                <Text
                  style={[styles.value, { color: theme.colors.textPrimary }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {Math.round(value)}
                </Text>
                <Text style={[styles.unit, { color: theme.colors.textSecondary }]}>
                  °C
                </Text>
              </>
            ) : (
              <Text style={[styles.value, { color: theme.colors.textMuted }]}>
                —
              </Text>
            )}
          </View>
        </View>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  card: {
    flex: 1,
    borderRadius: 14,
    padding: 14,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconTile: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCol: {
    flex: 1,
    minWidth: 0,
  },
  label: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 2,
    gap: 4,
  },
  value: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.6,
    flexShrink: 1,
  },
  unit: {
    fontSize: 13,
    fontWeight: '700',
  },
});
