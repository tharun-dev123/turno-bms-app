import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, LinearGradient as SvgLg, Path, Stop } from 'react-native-svg';
import { Thermometer } from 'lucide-react-native';

import { useTheme } from '@/theme';

type Props = {
  maxTempC: number;
  minTempC: number;
};

const COLD = '#2F6BF5'; // blue — MIN TEMP
const HOT = '#EF4444'; // red — MAX TEMP

/**
 * Dual-gradient temperature cards shown below the Flow Graph on the
 * Dashboard. Left card (MIN TEMP) uses a cool blue wash, right card
 * (MAX TEMP) uses a warm red wash. Each card has a thermometer icon,
 * a big value, and a soft sparkline with an endpoint marker so the card
 * feels "live" even without a full timeseries.
 */
export function TemperatureDualCard({ maxTempC, minTempC }: Props) {
  return (
    <View style={styles.row}>
      <TempTile
        label="MIN TEMP"
        value={Math.round(minTempC)}
        accent={COLD}
        gradientFrom="rgba(47, 107, 245, 0.10)"
        gradientTo="rgba(47, 107, 245, 0.02)"
      />
      <TempTile
        label="MAX TEMP"
        value={Math.round(maxTempC)}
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
  return (
    <LinearGradient
      colors={[gradientFrom, gradientTo]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        styles.card,
        { borderColor: theme.colors.border },
      ]}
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
            <Text
              style={[
                styles.value,
                { color: theme.colors.textPrimary },
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {value}
            </Text>
            <Text
              style={[styles.unit, { color: theme.colors.textSecondary }]}
            >
              °C
            </Text>
          </View>
        </View>
      </View>

      <Sparkline accent={accent} />
    </LinearGradient>
  );
}

// --------- Sparkline ---------

const SPARK_H = 30;
const SPARK_POINTS = [22, 24, 23, 21, 20, 24, 23, 25, 23, 22, 24, 28, 27, 25, 27];

function Sparkline({ accent }: { accent: string }) {
  return (
    <View style={styles.sparkWrap}>
      <Svg width="100%" height={SPARK_H} viewBox={`0 0 120 ${SPARK_H}`} preserveAspectRatio="none">
        <Defs>
          <SvgLg id={`fill-${accent.replace('#', '')}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={accent} stopOpacity={0.22} />
            <Stop offset="1" stopColor={accent} stopOpacity={0} />
          </SvgLg>
        </Defs>
        <Path
          d={buildSparkPath(SPARK_POINTS, 120, SPARK_H, true)}
          fill={`url(#fill-${accent.replace('#', '')})`}
        />
        <Path
          d={buildSparkPath(SPARK_POINTS, 120, SPARK_H, false)}
          stroke={accent}
          strokeWidth={1.6}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
          opacity={0.9}
        />
        <Circle
          cx={120 - 1.5}
          cy={yFor(SPARK_POINTS[SPARK_POINTS.length - 1]!, SPARK_POINTS, SPARK_H)}
          r={2.5}
          fill={accent}
        />
      </Svg>
    </View>
  );
}

function yFor(v: number, all: number[], h: number): number {
  const min = Math.min(...all);
  const max = Math.max(...all);
  const span = Math.max(1, max - min);
  return h - ((v - min) / span) * (h - 4) - 2;
}

function buildSparkPath(
  values: number[],
  w: number,
  h: number,
  area: boolean,
): string {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(1, max - min);
  const step = w / Math.max(1, values.length - 1);

  const pts = values.map((v, i) => ({
    x: i * step,
    y: h - ((v - min) / span) * (h - 4) - 2,
  }));

  // Simple smoothed path — quadratic midpoints between samples.
  let d = '';
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]!;
    if (i === 0) {
      d += `M ${p.x.toFixed(2)} ${p.y.toFixed(2)}`;
      continue;
    }
    const prev = pts[i - 1]!;
    const mx = (prev.x + p.x) / 2;
    const my = (prev.y + p.y) / 2;
    d += ` Q ${prev.x.toFixed(2)} ${prev.y.toFixed(2)} ${mx.toFixed(2)} ${my.toFixed(2)}`;
    if (i === pts.length - 1) d += ` T ${p.x.toFixed(2)} ${p.y.toFixed(2)}`;
  }

  if (area) {
    d += ` L ${w.toFixed(2)} ${h.toFixed(2)} L 0 ${h.toFixed(2)} Z`;
  }
  return d;
}

// --------- Styles ---------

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
    gap: 14,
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
  sparkWrap: {
    width: '100%',
    height: SPARK_H,
  },
});
