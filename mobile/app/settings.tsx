import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Cloud, ShieldCheck } from 'lucide-react-native';
import {
  EditorialHeader,
  GoldPill,
  PrimaryButton,
  ScreenScroll,
  SurfaceCard,
  usePolymindColors,
} from '@/components/ui/PolymindUI';
import { FOLIO_PALETTES, PolymindTheme, PolymindTypography } from '@/constants/Theme';
import {
  isFirebaseConfigured,
  resetLocalAccountData,
  syncNow,
  useProgressStore,
  useUserStore,
} from '@/services/sync';

export default function SettingsScreen() {
  const colors = usePolymindColors();
  const profile = useUserStore((s) => s.profile);
  const settings = useUserStore((s) => s.settings);
  const updateSettings = useUserStore((s) => s.updateSettings);
  const xp = useProgressStore((s) => s.userProgress.xp);
  const level = useProgressStore((s) => s.userProgress.level);
  const [syncStatus, setSyncStatus] = useState<string | null>(null);

  const handleSelectPalette = (id: keyof typeof FOLIO_PALETTES) => {
    const chosen = FOLIO_PALETTES[id];
    updateSettings({ theme: chosen.isDark ? 'dark' : 'light', palette: chosen.id });
  };

  const handleManualSync = async () => {
    setSyncStatus('Syncing...');
    try {
      await syncNow();
      setSyncStatus('Sync complete');
    } catch {
      setSyncStatus('Sync deferred (offline or signed out)');
    }
  };

  const handleReset = () => {
    Alert.alert(
      'Reset Local Data',
      'This clears your local progress, flashcards, and settings on this device.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: () => {
            void resetLocalAccountData();
          },
        },
      ]
    );
  };

  return (
    <ScreenScroll>
      <EditorialHeader
        eyebrow="Look & Reading"
        title="Settings"
        subtitle={`${profile?.name ?? 'Reader'} · Level ${level} · ${xp.toLocaleString()} XP`}
      />

      {/* 5 Folio Palettes */}
      <SurfaceCard>
        <Text style={[styles.sectionTitle, { color: colors.heading }]}>Paper & Ink Palette</Text>
        <View style={styles.swatchGrid}>
          {Object.values(FOLIO_PALETTES).map((p) => {
            const active = colors.id === p.id;
            return (
              <Pressable
                key={p.id}
                onPress={() => handleSelectPalette(p.id)}
                style={[
                  styles.swatchCard,
                  {
                    backgroundColor: p.bg,
                    borderColor: active ? p.accent : p.rule,
                    borderWidth: active ? 2 : 1,
                  },
                ]}
              >
                <View style={styles.swatchDots}>
                  <View style={[styles.dot, { backgroundColor: p.heading }]} />
                  <View style={[styles.dot, { backgroundColor: p.accent }]} />
                </View>
                <Text style={[styles.swatchName, { color: p.text }]} numberOfLines={1}>
                  {p.name}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </SurfaceCard>

      {/* Preferences */}
      <SurfaceCard>
        <Text style={[styles.sectionTitle, { color: colors.heading }]}>Preferences</Text>

        <View style={styles.settingRow}>
          <Text style={[styles.settingLabel, { color: colors.text }]}>Daily Reminders</Text>
          <Switch
            value={settings.notifications}
            onValueChange={(val) => updateSettings({ notifications: val })}
            trackColor={{ false: colors.surface2, true: colors.accent }}
            thumbColor={colors.bg}
          />
        </View>

        <View style={styles.settingRow}>
          <Text style={[styles.settingLabel, { color: colors.text }]}>Sound Effects</Text>
          <Switch
            value={settings.soundEnabled}
            onValueChange={(val) => updateSettings({ soundEnabled: val })}
            trackColor={{ false: colors.surface2, true: colors.accent }}
            thumbColor={colors.bg}
          />
        </View>
      </SurfaceCard>

      {/* Cloud Sync */}
      <SurfaceCard accentBorder>
        <View style={styles.rowBetween}>
          <View style={styles.rowGap}>
            <Cloud color={colors.accent} size={18} />
            <Text style={[styles.sectionTitle, { color: colors.heading }]}>Cloud Sync</Text>
          </View>
          <GoldPill label={isFirebaseConfigured() ? 'Configured' : 'Local-First'} />
        </View>
        <Text style={[styles.bodyMuted, { color: colors.text2 }]}>
          Progress is saved locally on your device and syncs to Polymind API when signed in.
        </Text>
        {syncStatus ? (
          <Text style={[styles.caption, { color: colors.accent }]}>{syncStatus}</Text>
        ) : null}
        <PrimaryButton label="Sync Now" variant="outline" onPress={() => void handleManualSync()} />
      </SurfaceCard>

      {/* Data */}
      <SurfaceCard>
        <View style={styles.rowGap}>
          <ShieldCheck color={colors.accent} size={18} />
          <Text style={[styles.sectionTitle, { color: colors.heading }]}>Your Data</Text>
        </View>
        <PrimaryButton label="Reset Local Data" variant="danger" onPress={handleReset} />
      </SurfaceCard>
    </ScreenScroll>
  );
}

const styles = StyleSheet.create({
  sectionTitle: {
    fontFamily: PolymindTypography.fontFamily.serif,
    fontSize: PolymindTypography.size.lg,
    fontWeight: '600',
  },
  swatchGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  swatchCard: {
    width: '48%',
    padding: 12,
    borderRadius: PolymindTheme.radius.md,
    gap: 8,
  },
  swatchDots: {
    flexDirection: 'row',
    gap: 6,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: PolymindTheme.radius.xs,
  },
  swatchName: {
    fontSize: PolymindTypography.size.sm,
    fontWeight: '600',
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowGap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  settingLabel: {
    fontSize: PolymindTypography.size.base,
  },
  bodyMuted: {
    fontSize: PolymindTypography.size.sm,
    lineHeight: 20,
  },
  caption: {
    fontSize: PolymindTypography.size.xs,
  },
});
