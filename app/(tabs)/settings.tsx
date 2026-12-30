import { Database, Disc, Palette, ShieldCheck } from 'lucide-react-native';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ThemePickerGrid } from '../../src/components/settings/ThemePickerGrid';
import { NumericText } from '../../src/components/ui/NumericText';
import { APP_CONFIG } from '../../src/constants/config';
import { STRINGS } from '../../src/constants/strings';
import { useSettingsStore } from '../../src/store/useSettingsStore';
import { useWorkoutStore } from '../../src/store/useWorkoutStore';
import { useTheme } from '../../src/theme/ThemeContext';

export default function SettingsScreen() {
  const { tokens } = useTheme();
  const settings = useSettingsStore((s) => s.settings);
  const setWeightUnit = useSettingsStore((s) => s.setWeightUnit);
  const setShowRirColumn = useSettingsStore((s) => s.setShowRirColumn);
  const hasActiveSession = useWorkoutStore((s) => Boolean(s.session));

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: tokens.bg }]} edges={['top']}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          hasActiveSession ? { paddingBottom: 112 } : null,
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.screenTitle, { color: tokens.textPrimary }]}>
          {STRINGS.settings.title}
        </Text>

        {/* Appearance & 6-Theme Swatch Picker */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Palette size={17} color={tokens.accent} />
            <Text style={[styles.sectionTitle, { color: tokens.textPrimary }]}>
              {STRINGS.settings.appearanceSection}
            </Text>
          </View>
          <Text style={[styles.sectionSubtitle, { color: tokens.textSecondary }]}>
            {STRINGS.settings.appearanceSubtitle}
          </Text>
          <ThemePickerGrid />
        </View>

        {/* Workout Preferences (SQLite-persisted unit & RIR toggles) */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: tokens.textPrimary }]}>
            {STRINGS.settings.preferencesSection}
          </Text>

          <View
            style={[
              styles.groupCard,
              { backgroundColor: tokens.surface, borderColor: tokens.border },
            ]}
          >
            {/* Weight Unit Toggle */}
            <View style={[styles.settingRow, { borderBottomColor: tokens.border }]}>
              <View style={styles.settingCopy}>
                <Text style={[styles.settingLabel, { color: tokens.textPrimary }]}>
                  {STRINGS.settings.unitLabel}
                </Text>
                <Text style={[styles.settingHint, { color: tokens.textMuted }]}>
                  Canonical values stored in kg for precision
                </Text>
              </View>

              <View
                style={[
                  styles.segmentedWrap,
                  { backgroundColor: tokens.surfaceElevated, borderColor: tokens.border },
                ]}
              >
                {(['kg', 'lb'] as const).map((unit) => {
                  const active = settings.weight_unit === unit;
                  return (
                    <Pressable
                      key={unit}
                      onPress={() => setWeightUnit(unit)}
                      style={[
                        styles.segmentBtn,
                        {
                          backgroundColor: active ? tokens.accent : 'transparent',
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.segmentText,
                          {
                            color: active ? tokens.accentText : tokens.textSecondary,
                            fontWeight: active ? '800' : '600',
                          },
                        ]}
                      >
                        {unit}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Show RIR Column Toggle */}
            <View style={styles.settingRowLast}>
              <View style={styles.settingCopy}>
                <Text style={[styles.settingLabel, { color: tokens.textPrimary }]}>
                  {STRINGS.settings.rirLabel}
                </Text>
                <Text style={[styles.settingHint, { color: tokens.textMuted }]}>
                  {STRINGS.settings.rirSubtitle}
                </Text>
              </View>

              <Switch
                value={settings.show_rir_column}
                onValueChange={setShowRirColumn}
                trackColor={{ false: tokens.border, true: tokens.accent }}
                thumbColor={settings.show_rir_column ? tokens.accentText : '#FFFFFF'}
              />
            </View>
          </View>
        </View>

        {/* Coming in Phases 3 & 4 Card */}
        <View style={styles.section}>
          <View style={styles.phaseHeaderRow}>
            <Text style={[styles.sectionTitle, { color: tokens.textPrimary }]}>
              Plates & Data Portability
            </Text>
            <View style={[styles.phasePill, { backgroundColor: tokens.accentSoft }]}>
              <Text style={[styles.phasePillText, { color: tokens.accent }]}>
                {STRINGS.settings.phase4Badge}
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.comingCard,
              { backgroundColor: tokens.surface, borderColor: tokens.border },
            ]}
          >
            <View style={styles.comingFeatureRow}>
              <Disc size={18} color={tokens.accent} />
              <Text style={[styles.comingFeatureTitle, { color: tokens.textPrimary }]}>
                Bar Weight & Plate Inventory
              </Text>
            </View>
            <View style={styles.comingFeatureRow}>
              <Database size={18} color={tokens.accent} />
              <Text style={[styles.comingFeatureTitle, { color: tokens.textPrimary }]}>
                JSON Full Backup / Restore & CSV Export
              </Text>
            </View>
            <Text style={[styles.comingNote, { color: tokens.textSecondary }]}>
              {STRINGS.settings.phase4SettingsNote}
            </Text>
          </View>
        </View>

        {/* Footer System Status */}
        <View
          style={[
            styles.statusFooter,
            { backgroundColor: tokens.surface, borderColor: tokens.border },
          ]}
        >
          <ShieldCheck size={16} color={tokens.success} />
          <Text style={[styles.statusText, { color: tokens.textSecondary }]}>
            {STRINGS.settings.offlineReady}
          </Text>
          <NumericText style={[styles.versionText, { color: tokens.textMuted }]}>
            v{APP_CONFIG.VERSION}
          </NumericText>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 36,
  },
  screenTitle: {
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: -0.7,
    marginBottom: 20,
  },
  section: {
    marginBottom: 26,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  sectionSubtitle: {
    fontSize: 13,
    marginBottom: 14,
  },
  groupCard: {
    marginTop: 12,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  settingRowLast: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  settingCopy: {
    flex: 1,
  },
  settingLabel: {
    fontSize: 15,
    fontWeight: '700',
  },
  settingHint: {
    fontSize: 12,
    marginTop: 2,
  },
  segmentedWrap: {
    flexDirection: 'row',
    borderRadius: 10,
    padding: 3,
    borderWidth: StyleSheet.hairlineWidth,
  },
  segmentBtn: {
    paddingHorizontal: 15,
    paddingVertical: 6,
    borderRadius: 8,
  },
  segmentText: {
    fontSize: 13,
  },
  phaseHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  phasePill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 8,
  },
  phasePillText: {
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  comingCard: {
    borderRadius: 18,
    padding: 18,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 11,
  },
  comingFeatureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  comingFeatureTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  comingNote: {
    fontSize: 13,
    lineHeight: 19,
    marginTop: 4,
  },
  statusFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  statusText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
  },
  versionText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
