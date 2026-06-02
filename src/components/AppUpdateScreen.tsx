/**
 * Full-screen update gate. Mirrors the Turno agent-app flow:
 *  - "force" mode is non-dismissible (secondary action exits the app).
 *  - "soft" mode lets the user tap "Later" and continue.
 *
 * On Android it downloads the APK (with progress) and hands it to the system
 * installer via an intent. On iOS / failures it falls back to opening the link
 * in the browser.
 */

import { useState } from 'react';
import {
  Alert,
  BackHandler,
  Linking,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DownloadCloud } from 'lucide-react-native';
// Legacy API: createDownloadResumable / getContentUriAsync / cacheDirectory
// were moved under /legacy in the Expo SDK 54 expo-file-system rewrite.
import * as FileSystem from 'expo-file-system/legacy';
import * as IntentLauncher from 'expo-intent-launcher';

import { useTheme } from '@/theme';

export type AppUpdateMode = 'force' | 'soft';

type AppUpdateScreenProps = {
  mode: AppUpdateMode;
  appLink: string;
  onUpdate?: () => void;
  // Force mode: exits the app. Soft mode: dismisses the screen.
  onSecondaryAction: () => void;
};

type Phase =
  | { kind: 'idle' }
  | { kind: 'downloading'; percent: number }
  | { kind: 'installing' };

const INTENT_VIEW = 'android.intent.action.VIEW';
const APK_MIME = 'application/vnd.android.package-archive';
const FLAG_GRANT_READ_URI_PERMISSION = 1;

export function AppUpdateScreen({
  mode,
  appLink,
  onUpdate,
  onSecondaryAction,
}: AppUpdateScreenProps) {
  const theme = useTheme();
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const isForce = mode === 'force';

  // iOS / non-Android: open the link externally. iOS can't sideload, so this is
  // mostly for completeness.
  const openInBrowser = () => {
    onUpdate?.();
    void Linking.openURL(appLink);
  };

  const handleUpdate = async () => {
    if (Platform.OS !== 'android') {
      openInBrowser();
      return;
    }

    onUpdate?.();
    setPhase({ kind: 'downloading', percent: 0 });

    const fileName = appLink.split('/').pop() || `update-${Date.now()}.apk`;
    const fileUri = `${FileSystem.cacheDirectory}${fileName}`;

    try {
      const downloadResumable = FileSystem.createDownloadResumable(
        appLink,
        fileUri,
        {},
        (p) => {
          if (!p.totalBytesExpectedToWrite) return;
          const percent = p.totalBytesWritten / p.totalBytesExpectedToWrite;
          setPhase({ kind: 'downloading', percent });
        },
      );

      const result = await downloadResumable.downloadAsync();
      if (!result?.uri) throw new Error('Download returned no URI');

      setPhase({ kind: 'installing' });

      // Android refuses file:// URIs for install intents on SDK 24+.
      // getContentUriAsync returns a content:// URI backed by a FileProvider.
      const contentUri = await FileSystem.getContentUriAsync(result.uri);

      await IntentLauncher.startActivityAsync(INTENT_VIEW, {
        data: contentUri,
        flags: FLAG_GRANT_READ_URI_PERMISSION,
        type: APK_MIME,
      });

      // Control returns once the user dismisses the system installer. If they
      // accepted, this process is replaced shortly; if they cancelled, drop back
      // to idle so they can retry or exit.
      setPhase({ kind: 'idle' });
    } catch {
      setPhase({ kind: 'idle' });
      Alert.alert(
        "Couldn't install update",
        "We'll open the download link in your browser instead.",
        [
          { text: 'Open in browser', onPress: () => Linking.openURL(appLink) },
          { text: 'Cancel', style: 'cancel' },
        ],
      );
    }
  };

  const handleSecondary = () => {
    onSecondaryAction();
    if (isForce) BackHandler.exitApp();
  };

  const isBusy = phase.kind !== 'idle';
  const primaryLabel =
    phase.kind === 'downloading'
      ? 'Downloading…'
      : phase.kind === 'installing'
        ? 'Installing…'
        : 'Download Update';

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.bg }]}>
      <View style={styles.container}>
        <View style={[styles.iconBadge, { backgroundColor: theme.colors.brandSoft }]}>
          <DownloadCloud size={32} color={theme.colors.brand} />
        </View>

        <Text style={[styles.title, { color: theme.colors.textPrimary }]}>
          {isForce ? 'Update Required' : 'Update Available'}
        </Text>

        <Text style={[styles.message, { color: theme.colors.textSecondary }]}>
          {isForce
            ? 'A new version of Turno is available. Please download and install the latest version to continue.'
            : 'A new version of Turno is available. Download now to get the latest improvements.'}
        </Text>

        {phase.kind === 'downloading' && (
          <View style={styles.progressBlock}>
            <Text style={[styles.progressText, { color: theme.colors.textPrimary }]}>
              Downloading {Math.round(phase.percent * 100)}%
            </Text>
            <View style={[styles.progressTrack, { backgroundColor: theme.colors.border }]}>
              <View
                style={[
                  styles.progressFill,
                  {
                    backgroundColor: theme.colors.brand,
                    width: `${Math.max(2, phase.percent * 100)}%`,
                  },
                ]}
              />
            </View>
          </View>
        )}

        {phase.kind === 'installing' && (
          <View style={styles.progressBlock}>
            <Text style={[styles.progressText, { color: theme.colors.textPrimary }]}>
              Opening installer…
            </Text>
          </View>
        )}

        <View style={styles.actions}>
          <TouchableOpacity
            style={[
              styles.primaryButton,
              { backgroundColor: theme.colors.brand, borderRadius: theme.radii.pill },
              isBusy && styles.disabledButton,
            ]}
            activeOpacity={0.85}
            onPress={handleUpdate}
            disabled={isBusy}
          >
            <Text style={[styles.primaryButtonText, { color: theme.colors.textOnBrand }]}>
              {primaryLabel}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryButton}
            activeOpacity={0.85}
            onPress={handleSecondary}
            disabled={isBusy}
          >
            <Text style={[styles.secondaryButtonText, { color: theme.colors.textSecondary }]}>
              {isForce ? 'Exit App' : 'Later'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: {
    flex: 1,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBadge: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.5,
    marginBottom: 12,
    textAlign: 'center',
  },
  message: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    marginBottom: 24,
  },
  progressBlock: { width: '100%', marginBottom: 24 },
  progressText: {
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 8,
  },
  progressTrack: { height: 6, borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: '100%' },
  actions: { width: '100%', gap: 12 },
  primaryButton: {
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledButton: { opacity: 0.6 },
  primaryButtonText: { fontSize: 16, fontWeight: '700' },
  secondaryButton: {
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: { fontSize: 15, fontWeight: '700' },
});
