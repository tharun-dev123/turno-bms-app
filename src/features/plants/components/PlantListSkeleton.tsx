import { View } from 'react-native';

import { Skeleton } from '@/components/Skeleton';

type Props = {
  /** Number of skeleton rows to render. Defaults to 3. */
  count?: number;
};

/**
 * Loading placeholder for the plant list.
 * Visually matches the height of a `PlantListItem` card.
 */
export function PlantListSkeleton({ count = 3 }: Props) {
  return (
    <View style={{ gap: 12 }}>
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} height={88} radius={14} />
      ))}
    </View>
  );
}
