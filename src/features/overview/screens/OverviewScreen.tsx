import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/Card';
import { Skeleton } from '@/components/Skeleton';
import { useCurrentPlant } from '@/hooks/useCurrentPlant';
import { useTelemetry } from '@/hooks/useTelemetry';
import { useTheme } from '@/theme';
import { BatteryStatusHero } from '../components/BatteryStatusHero';
import { EnergyFlowCard } from '../components/EnergyFlowCard';
import { FlowGraphCard } from '../components/FlowGraphCard';
import { LoadStatusCard } from '../components/LoadStatusCard';
import { TemperatureDualCard } from '../components/TemperatureDualCard';

export function OverviewScreen() {
  const theme = useTheme();
  const plant = useCurrentPlant();
  const { data: t, isLoading } = useTelemetry(plant?.id);

  return (
    <View style={[styles.root, { paddingHorizontal: theme.spacing.lg }]}>
      <Text
        style={[
          styles.deviceName,
          { color: theme.colors.textPrimary, ...theme.typography.h2 },
        ]}
        numberOfLines={1}
      >
        {plant?.name ?? 'Plant'}
      </Text>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
      >
        {!plant || isLoading || !t ? (
          <View style={{ gap: 12 }}>
            <Skeleton height={180} radius={16} />
            <Skeleton height={92} radius={16} />
            <Skeleton height={56} radius={16} />
          </View>
        ) : (
          <>
            <Card style={{ paddingVertical: 20 }}>
              <BatteryStatusHero
                soc={t.soc}
                soh={t.soh}
                cycles={t.cycles}
                status={t.status}
                lastUpdatedLocal={t.localTime}
              />
            </Card>

            <View style={{ height: 12 }} />
            <FlowGraphCard soc={t.soc} status={t.status} />

            <View style={{ height: 12 }} />
            <TemperatureDualCard
              maxTempC={t.maxTempC}
              minTempC={t.minTempC}
            />

            <View style={{ height: 16 }} />
            <LoadStatusCard
              loadDetection={t.loadDetection}
              status={t.status}
            />

            <View style={{ height: 16 }} />
            <EnergyFlowCard
              chargingWhToday={t.chargingWhToday}
              dischargingWhToday={t.dischargingWhToday}
            />
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  deviceName: {
    paddingTop: 4,
    paddingBottom: 12,
  },
});
