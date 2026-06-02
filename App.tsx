import { useEffect, useRef, useState } from 'react';
import { Alert, AppState, Platform } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClientProvider } from '@tanstack/react-query';

import { queryClient } from '@/lib/api/queryClient';
import { RootNavigator } from '@/navigation/RootNavigator';
import { AppUpdateScreen, type AppUpdateMode } from '@/components/AppUpdateScreen';
import { checkAppVersion } from '@/lib/version/versionCheck';
import { useAuthStore } from '@/store/authStore';
import { usePlantStore } from '@/store/plantStore';
import { useUiStore } from '@/store/uiStore';

// Don't re-check more than once per 5 minutes so rapid app-switching doesn't
// hammer the endpoint.
const VERSION_CHECK_THROTTLE_MS = 5 * 60 * 1000;

export default function App() {
  const hydrateAuth = useAuthStore((s) => s.hydrate);
  const hydratePlant = usePlantStore((s) => s.hydrate);
  const hydrateUi = useUiStore((s) => s.hydrate);

  const [appUpdate, setAppUpdate] = useState<{ mode: AppUpdateMode; appLink: string } | null>(
    null,
  );

  useEffect(() => {
    void hydrateAuth();
    void hydratePlant();
    void hydrateUi();
  }, [hydrateAuth, hydratePlant, hydrateUi]);

  // Version check on cold start AND on background → foreground resume. Android
  // distribution is a direct APK so the force-screen drives the user to the
  // download link. iOS has no in-app update channel — show an info alert only.
  const lastVersionCheckAtRef = useRef(0);
  useEffect(() => {
    let cancelled = false;

    const runVersionCheck = async () => {
      const now = Date.now();
      if (now - lastVersionCheckAtRef.current < VERSION_CHECK_THROTTLE_MS) return;
      lastVersionCheckAtRef.current = now;

      const result = await checkAppVersion();
      if (cancelled || result.kind === 'none') return;

      if (Platform.OS === 'ios') {
        Alert.alert(
          'Update Available',
          'A new version of Turno is available. Please contact the admin to update the app.',
          [{ text: 'OK', style: 'default' }],
          { cancelable: true },
        );
        return;
      }

      setAppUpdate({ mode: result.kind, appLink: result.appLink });
    };

    void runVersionCheck();

    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void runVersionCheck();
    });

    return () => {
      cancelled = true;
      sub.remove();
    };
  }, []);

  // When an update is pending, the update screen replaces the whole app. In
  // "force" mode it's non-dismissible; in "soft" mode "Later" clears it.
  if (appUpdate) {
    return (
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaProvider>
          <AppUpdateScreen
            mode={appUpdate.mode}
            appLink={appUpdate.appLink}
            onSecondaryAction={() => {
              if (appUpdate.mode === 'soft') setAppUpdate(null);
            }}
          />
          <StatusBar style="auto" />
        </SafeAreaProvider>
      </GestureHandlerRootView>
    );
  }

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
