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
  Battery,
  Bike,
  Cable,
  House,
  Monitor,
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

// Nominal system voltages used for the customer-facing readouts.
const GRID_VOLTAGE = 230; // V AC
const BATTERY_VOLTAGE = 48; // V DC
const APPLIANCE_VOLTAGE = 230; // V AC

// Placeholder wattage magnitudes mirroring the reference screenshot.
// Replace with live telemetry fields when the backend exposes them.
const GRID_W_CHG = 623;
const BATTERY_W = 509;
const UPS_W_DSCHG = 509;
const HOME_W_DSCHG = 310;
const VEHICLE_W_DSCHG = 250;

// Card geometry. Heights are fixed; widths scale with available space.
const TOP_Y = 72;
const MID_Y = 180;
const BOT_Y = 288;
const NODE_BIG_W = 72;
const NODE_BIG_H = 66;
const NODE_INV_SIZE = 56;
const CANVAS_HEIGHT = 380;
const PARTICLES_PER_CONNECTOR = 3;

/**
 * Animated power-flow graph for the Dashboard.
 *
 *   [Grid]                   [Battery]
 *      \                       /
 *       \                     /
 *        ──── [Inverter] ─────
 *        /         │         \
 *       /          │          \
 *    [UPS]      [Home]    [Vehicle]
 *
 * State-driven behaviour:
 *   CHG   → Grid→Inv, Inv→Battery active (green particles).
 *           Loads (UPS / Home / Vehicle) connectors stay dashed.
 *   DSCHG → Battery→Inv (reverse), Inv→UPS, Inv→Home, Inv→Vehicle active
 *           (red particles). Source (Grid) stays dashed.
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

  // Geometry recomputed only when width changes.
  const geom = useMemo(() => {
    if (canvasW === 0) return null;
    const cx = canvasW / 2;

    // Top row: Grid on the left, Battery on the right.
    const gridX = NODE_BIG_W / 2 + 6;
    const batteryX = canvasW - NODE_BIG_W / 2 - 6;

    // Bottom row: UPS, Home, Vehicle — 3 evenly-spaced positions.
    const upsX = canvasW * 0.18;
    const homeX = cx;
    const vehicleX = canvasW * 0.82;

    const grid: Endpoint = { x: gridX, y: TOP_Y };
    const battery: Endpoint = { x: batteryX, y: TOP_Y };
    const inv: Endpoint = { x: cx, y: MID_Y };
    const ups: Endpoint = { x: upsX, y: BOT_Y };
    const home: Endpoint = { x: homeX, y: BOT_Y };
    const vehicle: Endpoint = { x: vehicleX, y: BOT_Y };

    // Connector endpoints run between node edges so particle dots never
    // slide under a tile.
    const invTopEdge: Endpoint = { x: cx, y: MID_Y - NODE_INV_SIZE / 2 };
    const invBotEdge: Endpoint = { x: cx, y: MID_Y + NODE_INV_SIZE / 2 };

    return {
      grid,
      battery,
      inv,
      ups,
      home,
      vehicle,

      // Source / storage → Inverter (top two)
      gridToInv: {
        a: { x: grid.x + NODE_BIG_W / 2 - 4, y: grid.y + NODE_BIG_H / 2 },
        b: { x: invTopEdge.x - 10, y: invTopEdge.y },
      },
      invToBattery: {
        a: { x: invTopEdge.x + 10, y: invTopEdge.y },
        b: { x: battery.x - NODE_BIG_W / 2 + 4, y: battery.y + NODE_BIG_H / 2 },
      },

      // Inverter → Loads (bottom three)
      invToUps: {
        a: { x: invBotEdge.x - 10, y: invBotEdge.y },
        b: { x: ups.x, y: ups.y - NODE_BIG_H / 2 },
      },
      invToHome: {
        a: { x: invBotEdge.x, y: invBotEdge.y },
        b: { x: home.x, y: home.y - NODE_BIG_H / 2 },
      },
      invToVehicle: {
        a: { x: invBotEdge.x + 10, y: invBotEdge.y },
        b: { x: vehicle.x, y: vehicle.y - NODE_BIG_H / 2 },
      },
    };
  }, [canvasW]);

  // ---- Connector states ----
  //
  //   c2 = Grid  → Inverter
  //   c3 = Inverter ↔ Battery (reverses during discharge)
  //   c4 = Inverter → UPS
  //   c5 = Inverter → Home
  //   c6 = Inverter → Vehicle

  const c2Active = isCharging;
  const c3Active = isCharging || isDischarging;
  const c4Active = isDischarging;
  const c5Active = isDischarging;
  const c6Active = isDischarging;

  const c2Color = CHG_COLOR;
  const c3Color = isCharging ? CHG_COLOR : DSCHG_COLOR;
  const c4Color = DSCHG_COLOR;
  const c5Color = DSCHG_COLOR;
  const c6Color = DSCHG_COLOR;

  // When discharging, the battery is the SOURCE — particles flow
  // Battery → Inverter (reverse of the static A→B line).
  const c3Reverse = isDischarging;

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
  const invPulseStyle = useNodePulse(pulse, !isIdle);
  const batteryPulseStyle = useNodePulse(pulse, isCharging || isDischarging);
  const upsPulseStyle = useNodePulse(pulse, isDischarging);
  const homePulseStyle = useNodePulse(pulse, isDischarging);
  const vehiclePulseStyle = useNodePulse(pulse, isDischarging);

  // ---- Particle animated styles ----

  // c2 — Grid → Inverter
  const c2P0 = useParticleStyle(progress, 0, PARTICLES_PER_CONNECTOR, geom?.gridToInv, false);
  const c2P1 = useParticleStyle(progress, 1, PARTICLES_PER_CONNECTOR, geom?.gridToInv, false);
  const c2P2 = useParticleStyle(progress, 2, PARTICLES_PER_CONNECTOR, geom?.gridToInv, false);

  // c3 — Inverter ↔ Battery (reverses during discharge)
  const c3P0 = useParticleStyle(progress, 0, PARTICLES_PER_CONNECTOR, geom?.invToBattery, c3Reverse);
  const c3P1 = useParticleStyle(progress, 1, PARTICLES_PER_CONNECTOR, geom?.invToBattery, c3Reverse);
  const c3P2 = useParticleStyle(progress, 2, PARTICLES_PER_CONNECTOR, geom?.invToBattery, c3Reverse);

  // c4 — Inverter → UPS
  const c4P0 = useParticleStyle(progress, 0, PARTICLES_PER_CONNECTOR, geom?.invToUps, false);
  const c4P1 = useParticleStyle(progress, 1, PARTICLES_PER_CONNECTOR, geom?.invToUps, false);
  const c4P2 = useParticleStyle(progress, 2, PARTICLES_PER_CONNECTOR, geom?.invToUps, false);

  // c5 — Inverter → Home
  const c5P0 = useParticleStyle(progress, 0, PARTICLES_PER_CONNECTOR, geom?.invToHome, false);
  const c5P1 = useParticleStyle(progress, 1, PARTICLES_PER_CONNECTOR, geom?.invToHome, false);
  const c5P2 = useParticleStyle(progress, 2, PARTICLES_PER_CONNECTOR, geom?.invToHome, false);

  // c6 — Inverter → Vehicle
  const c6P0 = useParticleStyle(progress, 0, PARTICLES_PER_CONNECTOR, geom?.invToVehicle, false);
  const c6P1 = useParticleStyle(progress, 1, PARTICLES_PER_CONNECTOR, geom?.invToVehicle, false);
  const c6P2 = useParticleStyle(progress, 2, PARTICLES_PER_CONNECTOR, geom?.invToVehicle, false);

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
            {/* Static SVG lines */}
            <Svg
              width={canvasW}
              height={CANVAS_HEIGHT}
              style={StyleSheet.absoluteFill}
            >
              <ConnectorLine endpoints={geom.gridToInv} active={c2Active} color={c2Color} idleColor={theme.colors.borderStrong} />
              <ConnectorLine endpoints={geom.invToBattery} active={c3Active} color={c3Color} idleColor={theme.colors.borderStrong} />
              <ConnectorLine endpoints={geom.invToUps} active={c4Active} color={c4Color} idleColor={theme.colors.borderStrong} />
              <ConnectorLine endpoints={geom.invToHome} active={c5Active} color={c5Color} idleColor={theme.colors.borderStrong} />
              <ConnectorLine endpoints={geom.invToVehicle} active={c6Active} color={c6Color} idleColor={theme.colors.borderStrong} />
            </Svg>

            {/* Particles — Reanimated views absolutely positioned above the SVG */}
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
            {c5Active ? (
              <>
                <Particle style={c5P0} color={c5Color} />
                <Particle style={c5P1} color={c5Color} />
                <Particle style={c5P2} color={c5Color} />
              </>
            ) : null}
            {c6Active ? (
              <>
                <Particle style={c6P0} color={c6Color} />
                <Particle style={c6P1} color={c6Color} />
                <Particle style={c6P2} color={c6Color} />
              </>
            ) : null}

            {/* Nodes */}
            <BigNode
              center={geom.grid}
              title="Grid"
              Icon={Cable}
              accent={isCharging ? CHG_COLOR : undefined}
              pulseStyle={gridPulseStyle}
              readout={{
                wattage: isCharging ? GRID_W_CHG : 0,
                voltage: GRID_VOLTAGE,
                statusLabel: isCharging ? 'On grid' : 'Idle',
                statusColor: isCharging ? CHG_COLOR : undefined,
                accent: isCharging ? CHG_COLOR : undefined,
              }}
            />
            <InverterNode
              center={geom.inv}
              pulseStyle={invPulseStyle}
              active={!isIdle}
              accent={
                isCharging ? CHG_COLOR : isDischarging ? DSCHG_COLOR : undefined
              }
            />
            <BigNode
              center={geom.battery}
              title="Battery"
              Icon={Battery}
              accent={
                isCharging ? CHG_COLOR : isDischarging ? DSCHG_COLOR : undefined
              }
              pulseStyle={batteryPulseStyle}
              readout={{
                wattage: isCharging
                  ? BATTERY_W
                  : isDischarging
                  ? -BATTERY_W
                  : 0,
                voltage: BATTERY_VOLTAGE,
                statusLabel: `${Math.round(soc)}%`,
                accent: isCharging
                  ? CHG_COLOR
                  : isDischarging
                  ? DSCHG_COLOR
                  : undefined,
              }}
            />
            <BigNode
              center={geom.ups}
              title="UPS"
              Icon={Monitor}
              accent={isDischarging ? DSCHG_COLOR : undefined}
              pulseStyle={upsPulseStyle}
              readout={{
                wattage: isDischarging ? UPS_W_DSCHG : 0,
                voltage: APPLIANCE_VOLTAGE,
                accent: isDischarging ? DSCHG_COLOR : undefined,
              }}
            />
            <BigNode
              center={geom.home}
              title="Home"
              Icon={House}
              accent={isDischarging ? DSCHG_COLOR : undefined}
              pulseStyle={homePulseStyle}
              readout={{
                wattage: isDischarging ? HOME_W_DSCHG : 0,
                voltage: APPLIANCE_VOLTAGE,
                accent: isDischarging ? DSCHG_COLOR : undefined,
              }}
            />
            <BigNode
              center={geom.vehicle}
              title="Vehicle"
              Icon={Bike}
              accent={isDischarging ? DSCHG_COLOR : undefined}
              pulseStyle={vehiclePulseStyle}
              readout={{
                wattage: isDischarging ? VEHICLE_W_DSCHG : 0,
                voltage: APPLIANCE_VOLTAGE,
                accent: isDischarging ? DSCHG_COLOR : undefined,
              }}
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
 * Animated style that positions a particle along the connector. Reads the
 * `progress` shared value (created in the same component, so the worklet
 * captures it safely on the UI thread).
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
      transform: [
        { translateX: x - PARTICLE_RADIUS },
        { translateY: y - PARTICLE_RADIUS },
      ],
      opacity: fade,
    };
  });
}

function useNodePulse(pulse: SharedValue<number>, active: boolean) {
  return useAnimatedStyle(() => {
    if (!active) return { transform: [{ scale: 1 }] };
    const s = 1 + pulse.value * 0.04;
    return { transform: [{ scale: s }] };
  });
}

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
      strokeDasharray={active ? undefined : [3, 6]}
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
        { backgroundColor: color, shadowColor: color },
        style,
      ]}
    />
  );
}

function StateBadge({ status }: { status: BatteryStatus }) {
  const theme = useTheme();
  const isCharging = status === 'CHG';
  const isDischarging = status === 'DSCHG';

  const { bg, fg, label } = isCharging
    ? { bg: softColor(CHG_COLOR, 0.12), fg: CHG_COLOR, label: 'CHARGING' }
    : isDischarging
    ? { bg: softColor(DSCHG_COLOR, 0.12), fg: DSCHG_COLOR, label: 'DISCHARGING' }
    : {
        bg: theme.colors.border,
        fg: theme.colors.textSecondary,
        label: 'IDLE',
      };

  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Zap size={12} color={fg} fill={fg} strokeWidth={0} />
      <Text style={[styles.badgeText, { color: fg }]}>{label}</Text>
    </View>
  );
}

type NodeReadout = {
  wattage: number;
  voltage: number;
  statusLabel?: string;
  statusColor?: string;
  accent?: string;
};

function BigNode({
  center,
  title,
  accent,
  Icon,
  pulseStyle,
  readout,
}: {
  center: Endpoint;
  title: string;
  accent?: string;
  Icon: LucideIcon;
  pulseStyle: ReturnType<typeof useAnimatedStyle>;
  readout: NodeReadout;
}) {
  const theme = useTheme();
  const borderColor = accent ?? theme.colors.border;
  return (
    <>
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
        <View
          style={[
            styles.bigIconTile,
            {
              backgroundColor: accent
                ? softColor(accent, 0.12)
                : theme.colors.bg,
            },
          ]}
        >
          <Icon
            size={20}
            color={accent ?? theme.colors.textSecondary}
            strokeWidth={2}
          />
        </View>
        <Text
          style={[styles.bigTitle, { color: theme.colors.textPrimary }]}
          numberOfLines={1}
        >
          {title}
        </Text>
      </Animated.View>

      <NodeReadoutBlock
        center={{ x: center.x, y: center.y + NODE_BIG_H / 2 + 4 }}
        width={NODE_BIG_W + 28}
        readout={readout}
      />
    </>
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
      <Text style={[styles.invLabel, { color: theme.colors.textMuted }]}>
        Inverter
      </Text>
    </Animated.View>
  );
}

function NodeReadoutBlock({
  center,
  width,
  readout,
}: {
  center: Endpoint;
  width: number;
  readout: NodeReadout;
}) {
  const theme = useTheme();
  const wattageColor = readout.accent ?? theme.colors.textPrimary;
  const formatted = formatWattage(readout.wattage);
  return (
    <View
      pointerEvents="none"
      style={[
        styles.readoutBlock,
        {
          left: center.x - width / 2,
          top: center.y,
          width,
        },
      ]}
    >
      <Text
        style={[styles.readoutWatts, { color: wattageColor }]}
        numberOfLines={1}
      >
        {formatted}
      </Text>
      <Text
        style={[
          styles.readoutMeta,
          { color: readout.statusColor ?? theme.colors.textMuted },
        ]}
        numberOfLines={1}
      >
        {readout.statusLabel ?? `${readout.voltage} V`}
      </Text>
    </View>
  );
}

function formatWattage(w: number): string {
  if (!Number.isFinite(w)) return '—';
  const abs = Math.abs(w);
  const str =
    abs < 10
      ? abs.toFixed(2)
      : abs < 1000
      ? Math.round(abs).toString()
      : (abs / 1000).toFixed(2) + 'k';
  const sign = w < 0 ? '-' : '';
  return `${sign}${str} W`;
}

// ---------- Helpers ----------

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
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.4,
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
    paddingVertical: 7,
    paddingHorizontal: 4,
    gap: 3,
  },
  bigIconTile: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bigTitle: {
    fontSize: 11,
    fontWeight: '800',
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

  readoutBlock: {
    position: 'absolute',
    alignItems: 'center',
    gap: 2,
  },
  readoutWatts: {
    fontSize: 12.5,
    fontWeight: '800',
    letterSpacing: -0.1,
  },
  readoutMeta: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.2,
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
