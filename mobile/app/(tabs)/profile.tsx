import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Cloud, Moon, ShieldCheck, Sun } from 'lucide-react-native';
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

export default function ProfileScreen() {
  const colors = usePolymindColors();
  const profile = useUserStore((s) => s.profile);
  const settings = useUserStore((s) => s.settings);
  const updateSettings = useUserStore((s) => s.updateSettings);
  const xp = useProgressStore((s) => s.userProgress.xp);
  const level = useProgressStore((s) => s.userProgress.level);
  const [syncStatus, setSyncStatus] = useState<string | null>(null);

  const isDark = settings.theme === 'dark';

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

  const handleSelectPalette = (id: keyof typeof FOLIO_PALETTES) => {
    const chosen = FOLIO_PALETTES[id];
    updateSettings({ theme: chosen.isDark ? 'dark' : 'light', palette: chosen.id });
  };

  return (
    <ScreenScroll>
      <EditorialHeader
        eyebrow="Account & Preferences"
        title={profile?.name ?? 'Polymind Learner'}
        subtitle={`Level ${level} · ${xp} XP · Free & Unlocked`}
      />

      {/* Appearance & Preferences */}
      <SurfaceCard>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Preferences</Text>

        <View style={styles.settingRow}>
          <View style={styles.rowGap}>
            {isDark ? <Moon color={colors.accent} size={18} /> : <Sun color={colors.accent} size={18} />}
            <Text style={[styles.settingLabel, { color: colors.text }]}>
              {isDark ? 'Folio Night (Dark)' : 'Folio Sepia (Light)'}
            </Text>
          </View>
          <Switch
            value={isDark}
            onValueChange={(val) => updateSettings({ theme: val ? 'dark' : 'light' })}
            trackColor={{ false: colors.overlay, true: colors.accentDim }}
            thumbColor={colors.accentBright}
          />
        </View>

        <View style={styles.swatchRow}>
          {Object.values(FOLIO_PALETTES).map((p) => (
            <Pressable
              key={p.id}
              onPress={() => handleSelectPalette(p.id)}
              style={[
                styles.swatchChip,
                {
                  backgroundColor: p.bg,
                  borderColor: colors.id === p.id ? p.accent : p.rule,
                  borderWidth: colors.id === p.id ? 2 : 1,
                },
              ]}
            >
              <View style={[styles.swatchDot, { backgroundColor: p.heading }]} />
              <Text style={[styles.swatchLabel, { color: p.text }]} numberOfLines={1}>
                {p.name}
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.settingRow}>
          <Text style={[styles.settingLabel, { color: colors.text }]}>Daily Reminders</Text>
          <Switch
            value={settings.notifications}
            onValueChange={(val) => updateSettings({ notifications: val })}
            trackColor={{ false: colors.overlay, true: colors.accentDim }}
            thumbColor={colors.accentBright}
          />
        </View>

        <View style={styles.settingRow}>
          <Text style={[styles.settingLabel, { color: colors.text }]}>Sound Effects</Text>
          <Switch
            value={settings.soundEnabled}
            onValueChange={(val) => updateSettings({ soundEnabled: val })}
            trackColor={{ false: colors.overlay, true: colors.accentDim }}
            thumbColor={colors.accentBright}
          />
        </View>
      </SurfaceCard>

      {/* Cloud Sync Card */}
      <SurfaceCard accentBorder>
        <View style={styles.rowBetween}>
          <View style={styles.rowGap}>
            <Cloud color={colors.accent} size={18} />
            <Text style={[styles.sectionTitle, { color: colors.text }]}>DynamoDB Cloud Sync</Text>
          </View>
          <GoldPill label={isFirebaseConfigured() ? 'Configured' : 'Local-First'} />
        </View>
        <Text style={[styles.bodyMuted, { color: colors.textMuted }]}>
          Progress is saved locally via AsyncStorage and syncs automatically to Polymind API when signed in.
        </Text>
        {syncStatus ? (
          <Text style={[styles.caption, { color: colors.accentBright }]}>{syncStatus}</Text>
        ) : null}
        <PrimaryButton label="Sync Now" variant="outline" onPress={() => void handleManualSync()} />
      </SurfaceCard>

      {/* Data & Privacy */}
      <SurfaceCard>
        <View style={styles.rowGap}>
          <ShieldCheck color={colors.sage} size={18} />
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Data & Reset</Text>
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
    fontWeight: '700',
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
  swatchRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 4,
  },
  swatchChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderRadius: PolymindTheme.radius.sm,
  },
  swatchDot: {
    width: 10,
    height: 10,
    borderRadius: PolymindTheme.radius.xs,
  },
  swatchLabel: {
    fontSize: PolymindTypography.size.xs,
    fontWeight: '600',
  },
});
