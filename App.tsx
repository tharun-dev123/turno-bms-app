import { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClientProvider } from '@tanstack/react-query';

import { queryClient } from '@/lib/api/queryClient';
import { RootNavigator } from '@/navigation/RootNavigator';
import { useAuthStore } from '@/store/authStore';
import { usePlantStore } from '@/store/plantStore';
import { useUiStore } from '@/store/uiStore';

export default function App() {
  const hydrateAuth = useAuthStore((s) => s.hydrate);
  const hydratePlant = usePlantStore((s) => s.hydrate);
  const hydrateUi = useUiStore((s) => s.hydrate);

  useEffect(() => {
    void hydrateAuth();
    void hydratePlant();
    void hydrateUi();
  }, [hydrateAuth, hydratePlant, hydrateUi]);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <RootNavigator />
          <StatusBar style="auto" />
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
