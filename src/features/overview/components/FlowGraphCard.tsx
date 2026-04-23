import { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Line } from 'react-native-svg';
import {
  BatteryCharging,
  Car,
  House,
  Radio,
  Zap,
  type LucideIcon,
} from 'lucide-react-native';

import { Card } from '@/components/Card';
import { useTheme } from '@/theme';
import type { BatteryStatus } from '@/types/domain';

type Props = {
  soc: number;
  status: BatteryStatus;
};

// Semantic colors (fixed per spec — don't pick up theme tokens so the
// "charging green" and "discharging red" are unambiguous across themes).
const CHG_COLOR = '#22C55E';
const DSCHG_COLOR = '#EF4444';

// Card geometry. Heights are fixed; widths scale with available space.
const TOP_Y = 68;
const APP_Y = 232;
const NODE_BIG_W = 78;
const NODE_BIG_H = 92;
const NODE_INV_SIZE = 52;
const NODE_APP_W = 68;
const NODE_APP_H = 78;
const CANVAS_HEIGHT = 304;
const PARTICLES_PER_CONNECTOR = 3;

/**
 * Animated power-flow graph for the Dashboard.
 *
 *    [Grid] ·····▶·· [Inverter] ··▶····· [Battery]
 *                        │
 *                 ┌──────┴──────┐
 *                 ▼             ▼
 *              [Home]       [EV Charger]
 *
 * State-driven behaviour:
 *   CHG   → Grid→Inverter→Battery active (green particles),
 *           Apps connectors are dashed/idle.
 *   DSCHG → Battery→Inverter + Inverter→Home + Inverter→EV active (red),
 *           Grid connector is dashed/idle.
 *   IDLE  → all connectors dashed, no particles, no node pulse.
 *
 * All animations run on the UI thread via Reanimated. Shared values are
 * created only inside this component — no cross-component prop passing —
 * which is the pattern that kept us safe against worklet threading crashes.
 */
export function FlowGraphCard({ soc, status }: Props) {
  const theme = useTheme();
  const [canvasW, setCanvasW] = useState(0);

  const reduceMotionRef = useReduceMotion();

  const isCharging = status === 'CHG';
  const isDischarging = status === 'DSCHG';
  const isIdle = status === 'IDLE';

  // One shared loop drives ALL particles. Different connectors read phase
  // offsets from this single value — keeps the flow feeling coordinated and
  // minimises shared-value count.
  const progress = useSharedValue(0);

  useEffect(() => {
    if (isIdle || reduceMotionRef.current) {
      cancelAnimation(progress);
      progress.value = 0;
      return;
    }
    // Faster sweep when discharging — matches spec ("directional feel,
    // faster than charging").
    const duration = isDischarging ? 1500 : 2200;
    progress.value = 0;
    progress.value = withRepeat(
      withTiming(1, { duration, easing: Easing.linear }),
      -1,
      false,
    );
    return () => {
      cancelAnimation(progress);
    };
  }, [isIdle, isDischarging, progress, reduceMotionRef]);

  // Compute geometry once width is known. Kept in useMemo so we don't
  // recompute per telemetry poll.
  const geom = useMemo(() => {
    if (canvasW === 0) return null;
    const cx = canvasW / 2;
    const gridX = NODE_BIG_W / 2 + 4;
    const batteryX = canvasW - NODE_BIG_W / 2 - 4;
    const homeX = canvasW * 0.32;
    const evX = canvasW * 0.68;
    return {
      gridCenter: { x: gridX, y: TOP_Y },
      invCenter: { x: cx, y: TOP_Y },
      batteryCenter: { x: batteryX, y: TOP_Y },
      homeCenter: { x: homeX, y: APP_Y },
      evCenter: { x: evX, y: APP_Y },
      // Connector endpoints (node edges so lines don't poke into nodes).
      gridToInv: {
        a: { x: gridX + NODE_BIG_W / 2, y: TOP_Y },
        b: { x: cx - NODE_INV_SIZE / 2, y: TOP_Y },
      },
      invToBattery: {
        a: { x: cx + NODE_INV_SIZE / 2, y: TOP_Y },
        b: { x: batteryX - NODE_BIG_W / 2, y: TOP_Y },
      },
      invToHome: {
        a: { x: cx - 8, y: TOP_Y + NODE_INV_SIZE / 2 },
        b: { x: homeX, y: APP_Y - NODE_APP_H / 2 },
      },
      invToEv: {
        a: { x: cx + 8, y: TOP_Y + NODE_INV_SIZE / 2 },
        b: { x: evX, y: APP_Y - NODE_APP_H / 2 },
      },
    };
  }, [canvasW]);

  // ---- Connector states ----

  const c1Active = isCharging; // Grid → Inverter
  const c2Active = isCharging || isDischarging; // Inverter ↔ Battery
  const c3Active = isDischarging; // Inverter → Home
  const c4Active = isDischarging; // Inverter → EV
  const c1Color = CHG_COLOR;
  const c2Color = isCharging ? CHG_COLOR : DSCHG_COLOR;
  const c3Color = DSCHG_COLOR;
  const c4Color = DSCHG_COLOR;
  // c2 particles reverse direction when discharging (Battery → Inverter).
  const c2Reverse = isDischarging;

  // ---- Node pulse ----

  const pulse = useSharedValue(0);

  useEffect(() => {
    if (isIdle || reduceMotionRef.current) {
      cancelAnimation(pulse);
      pulse.value = 0;
      return;
    }
    pulse.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) }),
        withTiming(0, { duration: 900, easing: Easing.inOut(Easing.quad) }),
      ),
      -1,
      false,
    );
    return () => {
      cancelAnimation(pulse);
    };
  }, [isIdle, pulse, reduceMotionRef]);

  const gridPulseStyle = useNodePulse(pulse, isCharging);
  const batteryPulseStyle = useNodePulse(pulse, isCharging || isDischarging);
  const homePulseStyle = useNodePulse(pulse, isDischarging);
  const evPulseStyle = useNodePulse(pulse, isDischarging);
  const invPulseStyle = useNodePulse(pulse, !isIdle);

  // ---- Particle shared styles ----
  // Each particle is a Reanimated View that translates along its connector.
  // useAnimatedStyle closes over `progress` (same component), which is the
  // safe pattern on the UI thread.

  const c1P0 = useParticleStyle(progress, 0, PARTICLES_PER_CONNECTOR, geom?.gridToInv, false);
  const c1P1 = useParticleStyle(progress, 1, PARTICLES_PER_CONNECTOR, geom?.gridToInv, false);
  const c1P2 = useParticleStyle(progress, 2, PARTICLES_PER_CONNECTOR, geom?.gridToInv, false);

  const c2P0 = useParticleStyle(progress, 0, PARTICLES_PER_CONNECTOR, geom?.invToBattery, c2Reverse);
  const c2P1 = useParticleStyle(progress, 1, PARTICLES_PER_CONNECTOR, geom?.invToBattery, c2Reverse);
  const c2P2 = useParticleStyle(progress, 2, PARTICLES_PER_CONNECTOR, geom?.invToBattery, c2Reverse);

  const c3P0 = useParticleStyle(progress, 0, PARTICLES_PER_CONNECTOR, geom?.invToHome, false);
  const c3P1 = useParticleStyle(progress, 1, PARTICLES_PER_CONNECTOR, geom?.invToHome, false);
  const c3P2 = useParticleStyle(progress, 2, PARTICLES_PER_CONNECTOR, geom?.invToHome, false);

  const c4P0 = useParticleStyle(progress, 0, PARTICLES_PER_CONNECTOR, geom?.invToEv, false);
  const c4P1 = useParticleStyle(progress, 1, PARTICLES_PER_CONNECTOR, geom?.invToEv, false);
  const c4P2 = useParticleStyle(progress, 2, PARTICLES_PER_CONNECTOR, geom?.invToEv, false);

  return (
    <Card style={styles.card}>
      <View style={styles.titleRow}>
        <Text style={[styles.title, { color: theme.colors.textPrimary }]}>
          Flow Graph
        </Text>
        <StateBadge status={status} />
      </View>

      <View
        style={[styles.canvas, { height: CANVAS_HEIGHT }]}
        onLayout={(e) => setCanvasW(e.nativeEvent.layout.width)}
      >
        {geom ? (
          <>
            {/* Lines (static) */}
            <Svg
              width={canvasW}
              height={CANVAS_HEIGHT}
              style={StyleSheet.absoluteFill}
            >
              <ConnectorLine endpoints={geom.gridToInv} active={c1Active} color={c1Color} idleColor={theme.colors.borderStrong} />
              <ConnectorLine endpoints={geom.invToBattery} active={c2Active} color={c2Color} idleColor={theme.colors.borderStrong} />
              <ConnectorLine endpoints={geom.invToHome} active={c3Active} color={c3Color} idleColor={theme.colors.borderStrong} />
              <ConnectorLine endpoints={geom.invToEv} active={c4Active} color={c4Color} idleColor={theme.colors.borderStrong} />
            </Svg>

            {/* Particles (Reanimated views on top of the SVG) */}
            {c1Active ? (
              <>
                <Particle style={c1P0} color={c1Color} />
                <Particle style={c1P1} color={c1Color} />
                <Particle style={c1P2} color={c1Color} />
              </>
            ) : null}
            {c2Active ? (
              <>
                <Particle style={c2P0} color={c2Color} />
                <Particle style={c2P1} color={c2Color} />
                <Particle style={c2P2} color={c2Color} />
              </>
            ) : null}
            {c3Active ? (
              <>
                <Particle style={c3P0} color={c3Color} />
                <Particle style={c3P1} color={c3Color} />
                <Particle style={c3P2} color={c3Color} />
              </>
            ) : null}
            {c4Active ? (
              <>
                <Particle style={c4P0} color={c4Color} />
                <Particle style={c4P1} color={c4Color} />
                <Particle style={c4P2} color={c4Color} />
              </>
            ) : null}

            {/* Nodes */}
            <BigNode
              center={geom.gridCenter}
              title="Grid"
              subtitle={isCharging ? 'Active' : 'Idle'}
              accent={isCharging ? CHG_COLOR : undefined}
              Icon={Radio}
              pulseStyle={gridPulseStyle}
            />
            <InverterNode center={geom.invCenter} pulseStyle={invPulseStyle} active={!isIdle} accent={isCharging ? CHG_COLOR : isDischarging ? DSCHG_COLOR : undefined} />
            <BigNode
              center={geom.batteryCenter}
              title="Battery"
              subtitle={`${Math.round(soc)}%`}
              accent={isCharging ? CHG_COLOR : isDischarging ? DSCHG_COLOR : undefined}
              Icon={BatteryCharging}
              pulseStyle={batteryPulseStyle}
            />
            <AppNode
              center={geom.homeCenter}
              title="Home"
              active={isDischarging}
              Icon={House}
              pulseStyle={homePulseStyle}
            />
            <AppNode
              center={geom.evCenter}
              title="EV Charger"
              active={isDischarging}
              Icon={Car}
              pulseStyle={evPulseStyle}
            />
          </>
        ) : null}
      </View>
    </Card>
  );
}

// ---------- Hooks ----------

type Endpoint = { x: number; y: number };
type Endpoints = { a: Endpoint; b: Endpoint };

/**
 * Returns an animated style that positions a particle along the connector,
 * reading the `progress` shared value. Phase offset = index/count so
 * particles stagger evenly. Opacity fades in at the start and out at the end
 * to hide the wrap discontinuity.
 */
function useParticleStyle(
  progress: SharedValue<number>,
  index: number,
  count: number,
  endpoints: Endpoints | undefined,
  reverse: boolean,
) {
  return useAnimatedStyle(() => {
    if (!endpoints) return { opacity: 0 };
    const raw = (progress.value + index / count) % 1;
    const t = reverse ? 1 - raw : raw;
    const x = endpoints.a.x + (endpoints.b.x - endpoints.a.x) * t;
    const y = endpoints.a.y + (endpoints.b.y - endpoints.a.y) * t;
    const fade = interpolate(
      raw,
      [0, 0.1, 0.9, 1],
      [0, 1, 1, 0],
      'clamp',
    );
    return {
      transform: [{ translateX: x - PARTICLE_RADIUS }, { translateY: y - PARTICLE_RADIUS }],
      opacity: fade,
    };
  });
}

/**
 * Subtle 1.00 → 1.05 → 1.00 scale pulse on active nodes, driven by a shared
 * 0→1→0 phase value.
 */
function useNodePulse(
  pulse: SharedValue<number>,
  active: boolean,
) {
  return useAnimatedStyle(() => {
    if (!active) return { transform: [{ scale: 1 }] };
    const s = 1 + pulse.value * 0.04;
    return { transform: [{ scale: s }] };
  });
}

/** Cached reduce-motion flag — avoids per-effect async look-up races. */
function useReduceMotion() {
  const ref = useMemo(() => ({ current: false }), []);
  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled().then((rm) => {
      if (!cancelled) ref.current = rm;
    });
    const sub = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      (rm) => {
        ref.current = rm;
      },
    );
    return () => {
      cancelled = true;
      sub.remove();
    };
  }, [ref]);
  return ref;
}

// ---------- Pieces ----------

function ConnectorLine({
  endpoints,
  active,
  color,
  idleColor,
}: {
  endpoints: Endpoints;
  active: boolean;
  color: string;
  idleColor: string;
}) {
  return (
    <Line
      x1={endpoints.a.x}
      y1={endpoints.a.y}
      x2={endpoints.b.x}
      y2={endpoints.b.y}
      stroke={active ? softColor(color, 0.5) : idleColor}
      strokeOpacity={active ? 0.9 : 0.6}
      strokeWidth={active ? 1.6 : 1.2}
      strokeDasharray={active ? [3, 6] : [4, 6]}
      strokeLinecap="round"
    />
  );
}

const PARTICLE_RADIUS = 4;

function Particle({
  style,
  color,
}: {
  style: ReturnType<typeof useAnimatedStyle>;
  color: string;
}) {
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.particle,
        {
          backgroundColor: color,
          shadowColor: color,
        },
        style,
      ]}
    />
  );
}

function StateBadge({ status }: { status: BatteryStatus }) {
  const theme = useTheme();
  const isCharging = status === 'CHG';
  const isDischarging = status === 'DSCHG';

  const { bg, fg, label, Icon } = isCharging
    ? { bg: softColor(CHG_COLOR, 0.12), fg: CHG_COLOR, label: 'CHARGING', Icon: Zap }
    : isDischarging
    ? { bg: softColor(DSCHG_COLOR, 0.12), fg: DSCHG_COLOR, label: 'DISCHARGING', Icon: Zap }
    : {
        bg: theme.colors.border,
        fg: theme.colors.textSecondary,
        label: 'IDLE',
        Icon: Zap,
      };

  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Icon size={12} color={fg} fill={fg} strokeWidth={0} />
      <Text style={[styles.badgeText, { color: fg }]}>{label}</Text>
    </View>
  );
}

function BigNode({
  center,
  title,
  subtitle,
  accent,
  Icon,
  pulseStyle,
}: {
  center: Endpoint;
  title: string;
  subtitle: string;
  accent?: string;
  Icon: LucideIcon;
  pulseStyle: ReturnType<typeof useAnimatedStyle>;
}) {
  const theme = useTheme();
  const borderColor = accent ?? theme.colors.border;
  const subtitleColor = accent ?? theme.colors.textMuted;
  return (
    <Animated.View
      style={[
        styles.bigNode,
        {
          left: center.x - NODE_BIG_W / 2,
          top: center.y - NODE_BIG_H / 2,
          backgroundColor: theme.colors.surfaceElevated,
          borderColor,
        },
        pulseStyle,
      ]}
    >
      <View style={[styles.bigIconTile, { backgroundColor: accent ? softColor(accent, 0.12) : theme.colors.bg }]}>
        <Icon size={22} color={accent ?? theme.colors.textSecondary} strokeWidth={2} />
      </View>
      <Text style={[styles.bigTitle, { color: theme.colors.textPrimary }]} numberOfLines={1}>
        {title}
      </Text>
      <Text style={[styles.bigSubtitle, { color: subtitleColor }]} numberOfLines={1}>
        {subtitle}
      </Text>
    </Animated.View>
  );
}

function InverterNode({
  center,
  pulseStyle,
  active,
  accent,
}: {
  center: Endpoint;
  pulseStyle: ReturnType<typeof useAnimatedStyle>;
  active: boolean;
  accent?: string;
}) {
  const theme = useTheme();
  return (
    <Animated.View
      style={[
        styles.invNode,
        {
          left: center.x - NODE_INV_SIZE / 2,
          top: center.y - NODE_INV_SIZE / 2,
          backgroundColor: theme.colors.surfaceElevated,
          borderColor: active ? accent ?? theme.colors.border : theme.colors.border,
        },
        pulseStyle,
      ]}
    >
      <View style={[styles.invGlyph, { borderColor: theme.colors.textSecondary }]} />
      <Text style={[styles.invLabel, { color: theme.colors.textMuted }]}>Inverter</Text>
    </Animated.View>
  );
}

function AppNode({
  center,
  title,
  Icon,
  active,
  pulseStyle,
}: {
  center: Endpoint;
  title: string;
  Icon: LucideIcon;
  active: boolean;
  pulseStyle: ReturnType<typeof useAnimatedStyle>;
}) {
  const theme = useTheme();
  const accent = active ? DSCHG_COLOR : undefined;
  return (
    <Animated.View
      style={[
        styles.appNode,
        {
          left: center.x - NODE_APP_W / 2,
          top: center.y - NODE_APP_H / 2,
          backgroundColor: theme.colors.surfaceElevated,
          borderColor: accent ?? theme.colors.border,
        },
        pulseStyle,
      ]}
    >
      <Icon size={18} color={accent ?? theme.colors.textSecondary} strokeWidth={2} />
      <Text
        style={[
          styles.appTitle,
          { color: theme.colors.textPrimary },
        ]}
        numberOfLines={1}
      >
        {title}
      </Text>
      <Text
        style={[
          styles.appSub,
          { color: accent ?? theme.colors.textMuted },
        ]}
      >
        {active ? 'Active' : '—'}
      </Text>
    </Animated.View>
  );
}

// ---------- Helpers ----------

/** `#RRGGBB` → `rgba(r,g,b,alpha)`. Used for soft accents. */
function softColor(hex: string, alpha: number): string {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return hex;
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// ---------- Styles ----------

const styles = StyleSheet.create({
  card: {
    gap: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },

  canvas: {
    position: 'relative',
    width: '100%',
    overflow: 'hidden',
  },

  bigNode: {
    position: 'absolute',
    width: NODE_BIG_W,
    height: NODE_BIG_H,
    borderRadius: 14,
    borderWidth: 1.25,
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 6,
    gap: 4,
  },
  bigIconTile: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bigTitle: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  bigSubtitle: {
    fontSize: 12,
    fontWeight: '700',
  },

  invNode: {
    position: 'absolute',
    width: NODE_INV_SIZE,
    height: NODE_INV_SIZE,
    borderRadius: 12,
    borderWidth: 1.25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  invGlyph: {
    width: 22,
    height: 16,
    borderWidth: 1.5,
    borderRadius: 4,
  },
  invLabel: {
    marginTop: 4,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.8,
  },

  appNode: {
    position: 'absolute',
    width: NODE_APP_W,
    height: NODE_APP_H,
    borderRadius: 12,
    borderWidth: 1.25,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    gap: 2,
  },
  appTitle: {
    fontSize: 11.5,
    fontWeight: '800',
    marginTop: 4,
  },
  appSub: {
    fontSize: 10,
    fontWeight: '700',
  },

  particle: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: PARTICLE_RADIUS * 2,
    height: PARTICLE_RADIUS * 2,
    borderRadius: PARTICLE_RADIUS,
    shadowOpacity: 0.6,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 0 },
    elevation: 4,
  },
});
