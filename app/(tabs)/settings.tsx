import * as Haptics from 'expo-haptics';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Database,
  Disc,
  Download,
  FileSpreadsheet,
  Minus,
  Palette,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Upload,
  X,
} from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RestoreBackupModal } from '../../src/components/settings/RestoreBackupModal';
import { ThemePickerGrid } from '../../src/components/settings/ThemePickerGrid';
import { NumericText } from '../../src/components/ui/NumericText';
import { APP_CONFIG, DEFAULT_PLATES_KG } from '../../src/constants/config';
import { STRINGS } from '../../src/constants/strings';
import {
  exportFullBackupJson,
  exportWorkoutHistoryCsv,
  pickAndValidateBackupJson,
  restoreValidatedBackupJson,
  type BackupValidationSummary,
  type IronPulseBackupPayload,
} from '../../src/services/dataPortability';
import { useSettingsStore } from '../../src/store/useSettingsStore';
import { useWorkoutStore } from '../../src/store/useWorkoutStore';
import { useTheme } from '../../src/theme/ThemeContext';
import { hexWithAlpha } from '../../src/utils/color';
import { formatRestDuration } from '../../src/utils/format';
import { getPlateVisualStyle } from '../../src/utils/plates';
import { displayToKg, formatWeight, kgToDisplay } from '../../src/utils/units';

const REST_TIMER_PRESETS = [0, 60, 90, 120, 150, 180] as const;
const ALL_PLATE_DENOMINATIONS_KG = [25, 20, 15, 10, 5, 2.5, 1.25, 0.5] as const;

export default function SettingsScreen() {
  const { theme, tokens } = useTheme();
  const settings = useSettingsStore((s) => s.settings);
  const setWeightUnit = useSettingsStore((s) => s.setWeightUnit);
  const setShowRirColumn = useSettingsStore((s) => s.setShowRirColumn);
  const updateSettings = useSettingsStore((s) => s.updateSettings);

  const hasActiveSession = useWorkoutStore((s) => Boolean(s.session));
  const rescheduleActiveRestNotification = useWorkoutStore(
    (s) => s.rescheduleActiveRestNotification
  );

  const unit = settings.weight_unit;
  const innerBg = theme.isDark ? tokens.surfaceElevated : tokens.bg;

  // Custom bar weight state
  const isBar20 = Math.abs(settings.default_bar_weight_kg - 20) < 0.05;
  const isBar15 = Math.abs(settings.default_bar_weight_kg - 15) < 0.05;
  const [customBarMode, setCustomBarMode] = useState<boolean>(!isBar20 && !isBar15);
  const [customBarText, setCustomBarText] = useState<string>(() =>
    String(kgToDisplay(settings.default_bar_weight_kg, unit))
  );

  useEffect(() => {
    setCustomBarText(String(kgToDisplay(settings.default_bar_weight_kg, unit)));
    if (
      Math.abs(settings.default_bar_weight_kg - 20) >= 0.05 &&
      Math.abs(settings.default_bar_weight_kg - 15) >= 0.05
    ) {
      setCustomBarMode(true);
    }
  }, [settings.default_bar_weight_kg, unit]);

  // Data Portability state
  const [busyAction, setBusyAction] = useState<'export_json' | 'import_json' | 'export_csv' | null>(
    null
  );
  const [pendingImport, setPendingImport] = useState<{
    payload: IronPulseBackupPayload;
    summary: BackupValidationSummary;
  } | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const platesModified = useMemo(() => {
    if (settings.available_plates_kg.length !== DEFAULT_PLATES_KG.length) return true;
    const sortedCur = [...settings.available_plates_kg].sort((a, b) => b - a);
    const sortedDef = [...DEFAULT_PLATES_KG].sort((a, b) => b - a);
    return sortedCur.some((val, idx) => Math.abs(val - sortedDef[idx]) > 0.01);
  }, [settings.available_plates_kg]);

  const handleSetDefaultRest = async (seconds: number) => {
    const clamped = Math.max(0, Math.min(600, Math.round(seconds)));
    if (clamped === settings.default_rest_seconds) return;
    Haptics.selectionAsync().catch(() => {});
    await updateSettings({ default_rest_seconds: clamped });
  };

  const handleToggleTimerSound = async (enabled: boolean) => {
    Haptics.selectionAsync().catch(() => {});
    await updateSettings({ timer_sound_enabled: enabled });
    await rescheduleActiveRestNotification();
  };

  const handleToggleTimerHaptics = async (enabled: boolean) => {
    if (enabled) {
      Haptics.selectionAsync().catch(() => {});
    }
    await updateSettings({ timer_haptics_enabled: enabled });
    await rescheduleActiveRestNotification();
  };

  const handleSelectPresetBar = async (barKg: number) => {
    Haptics.selectionAsync().catch(() => {});
    setCustomBarMode(false);
    await updateSettings({ default_bar_weight_kg: barKg });
  };

  const handleCommitCustomBar = async () => {
    const parsed = Number(customBarText);
    if (!Number.isFinite(parsed) || parsed < 0) {
      setCustomBarText(String(kgToDisplay(settings.default_bar_weight_kg, unit)));
      return;
    }
    const kg = Math.min(100, Math.max(0, Math.round(displayToKg(parsed, unit) * 100) / 100));
    await updateSettings({ default_bar_weight_kg: kg });
  };

  const handleTogglePlateDenom = async (plateKg: number) => {
    const exists = settings.available_plates_kg.some(
      (p) => Math.abs(p - plateKg) < 0.01
    );
    if (exists && settings.available_plates_kg.length <= 1) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      setFeedback({
        type: 'error',
        message: 'Keep at least one plate size enabled for the Plate Calculator.',
      });
      return;
    }

    Haptics.selectionAsync().catch(() => {});
    const next = exists
      ? settings.available_plates_kg.filter((p) => Math.abs(p - plateKg) >= 0.01)
      : [...settings.available_plates_kg, plateKg];
    next.sort((a, b) => b - a);
    await updateSettings({ available_plates_kg: next });
  };

  const handleResetDefaultPlates = async () => {
    Haptics.selectionAsync().catch(() => {});
    await updateSettings({ available_plates_kg: [...DEFAULT_PLATES_KG] });
  };

  const handleExportJson = async () => {
    if (busyAction) return;
    setFeedback(null);
    setBusyAction('export_json');
    try {
      await exportFullBackupJson();
      setFeedback({
        type: 'success',
        message: 'Full JSON backup exported successfully.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to export JSON backup.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handlePickImportJson = async () => {
    if (busyAction) return;
    setFeedback(null);
    setBusyAction('import_json');
    try {
      const picked = await pickAndValidateBackupJson();
      if (picked) {
        Haptics.selectionAsync().catch(() => {});
        setPendingImport(picked);
      }
    } catch (err) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Selected file is not a valid backup.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingImport || restoring) return;
    setRestoring(true);
    setFeedback(null);
    try {
      await restoreValidatedBackupJson(pendingImport.payload);
      const { summary } = pendingImport;
      setPendingImport(null);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setFeedback({
        type: 'success',
        message: `Backup restored (${summary.completedWorkoutsCount} workouts, ${summary.routinesCount} routines, ${summary.bodyweightLogsCount} weigh-ins).`,
      });
    } catch (err) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Backup restore failed. Local data left intact.',
      });
    } finally {
      setRestoring(false);
    }
  };

  const handleExportCsv = async () => {
    if (busyAction) return;
    setFeedback(null);
    setBusyAction('export_csv');
    try {
      await exportWorkoutHistoryCsv(unit);
      setFeedback({
        type: 'success',
        message: `Workout history CSV exported in ${unit}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to export workout CSV.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: tokens.bg }]} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            hasActiveSession ? styles.scrollWithMiniBar : null,
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text style={[styles.screenTitle, { color: tokens.textPrimary }]}>
            {STRINGS.settings.title}
          </Text>

          {/* 1. Appearance & 6-Theme Swatch Picker (Volta, Ember, Cobalt, Crimson OLED, Chalk, Matcha) */}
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

          {/* 2. Workout & Rest Timer Preferences */}
          <View style={styles.section}>
            <View style={styles.sectionHeaderRow}>
              <Sliders size={17} color={tokens.accent} />
              <Text style={[styles.sectionTitle, { color: tokens.textPrimary }]}>
                {STRINGS.settings.preferencesSection}
              </Text>
            </View>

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
                    { backgroundColor: innerBg, borderColor: tokens.border },
                  ]}
                >
                  {(['kg', 'lb'] as const).map((u) => {
                    const active = settings.weight_unit === u;
                    return (
                      <Pressable
                        key={u}
                        onPress={() => setWeightUnit(u)}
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
                          {u}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* Show RIR Column Toggle */}
              <View style={[styles.settingRow, { borderBottomColor: tokens.border }]}>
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

              {/* Default Rest Timer Presets & Stepper */}
              <View style={[styles.settingBlock, { borderBottomColor: tokens.border }]}>
                <View style={styles.blockTopRow}>
                  <View style={styles.settingCopy}>
                    <Text style={[styles.settingLabel, { color: tokens.textPrimary }]}>
                      {STRINGS.settings.defaultRestLabel}
                    </Text>
                    <Text style={[styles.settingHint, { color: tokens.textMuted }]}>
                      Auto-starts when completing sets in active workouts
                    </Text>
                  </View>

                  <View style={styles.restStepperCluster}>
                    <Pressable
                      onPress={() =>
                        handleSetDefaultRest(settings.default_rest_seconds - 15)
                      }
                      disabled={settings.default_rest_seconds <= 0}
                      style={[
                        styles.miniStepBtn,
                        {
                          backgroundColor: innerBg,
                          borderColor: tokens.border,
                          opacity: settings.default_rest_seconds <= 0 ? 0.4 : 1,
                        },
                      ]}
                    >
                      <Minus size={13} color={tokens.textSecondary} />
                    </Pressable>

                    <View
                      style={[
                        styles.restReadout,
                        { backgroundColor: tokens.accentSoft },
                      ]}
                    >
                      <NumericText style={[styles.restReadoutText, { color: tokens.accent }]}>
                        {formatRestDuration(settings.default_rest_seconds)}
                      </NumericText>
                    </View>

                    <Pressable
                      onPress={() =>
                        handleSetDefaultRest(settings.default_rest_seconds + 15)
                      }
                      style={[
                        styles.miniStepBtn,
                        { backgroundColor: innerBg, borderColor: tokens.border },
                      ]}
                    >
                      <Plus size={13} color={tokens.textPrimary} />
                    </Pressable>
                  </View>
                </View>

                <View style={styles.pillsWrap}>
                  {REST_TIMER_PRESETS.map((sec) => {
                    const selected = settings.default_rest_seconds === sec;
                    return (
                      <Pressable
                        key={sec}
                        onPress={() => handleSetDefaultRest(sec)}
                        style={[
                          styles.choicePill,
                          {
                            backgroundColor: selected ? tokens.accent : innerBg,
                            borderColor: selected ? tokens.accent : tokens.border,
                          },
                        ]}
                      >
                        <NumericText
                          style={[
                            styles.choicePillText,
                            {
                              color: selected ? tokens.accentText : tokens.textSecondary,
                              fontWeight: selected ? '800' : '700',
                            },
                          ]}
                        >
                          {formatRestDuration(sec)}
                        </NumericText>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* Rest Timer Sound Toggle */}
              <View style={[styles.settingRow, { borderBottomColor: tokens.border }]}>
                <View style={styles.settingCopy}>
                  <Text style={[styles.settingLabel, { color: tokens.textPrimary }]}>
                    {STRINGS.settings.timerSoundLabel}
                  </Text>
                  <Text style={[styles.settingHint, { color: tokens.textMuted }]}>
                    {STRINGS.settings.timerSoundSub}
                  </Text>
                </View>

                <Switch
                  value={settings.timer_sound_enabled}
                  onValueChange={handleToggleTimerSound}
                  trackColor={{ false: tokens.border, true: tokens.accent }}
                  thumbColor={settings.timer_sound_enabled ? tokens.accentText : '#FFFFFF'}
                />
              </View>

              {/* Rest Timer Haptics Toggle */}
              <View style={styles.settingRowLast}>
                <View style={styles.settingCopy}>
                  <Text style={[styles.settingLabel, { color: tokens.textPrimary }]}>
                    {STRINGS.settings.timerHapticsLabel}
                  </Text>
                  <Text style={[styles.settingHint, { color: tokens.textMuted }]}>
                    {STRINGS.settings.timerHapticsSub}
                  </Text>
                </View>

                <Switch
                  value={settings.timer_haptics_enabled}
                  onValueChange={handleToggleTimerHaptics}
                  trackColor={{ false: tokens.border, true: tokens.accent }}
                  thumbColor={settings.timer_haptics_enabled ? tokens.accentText : '#FFFFFF'}
                />
              </View>
            </View>
          </View>

          {/* 3. Plate Calculator Configuration */}
          <View style={styles.section}>
            <View style={styles.sectionHeaderRow}>
              <Disc size={17} color={tokens.accent} />
              <Text style={[styles.sectionTitle, { color: tokens.textPrimary }]}>
                {STRINGS.settings.plateSection}
              </Text>
            </View>
            <Text style={[styles.sectionSubtitle, { color: tokens.textSecondary }]}>
              {STRINGS.settings.plateSubtitle}
            </Text>

            <View
              style={[
                styles.groupCardNoTopMargin,
                { backgroundColor: tokens.surface, borderColor: tokens.border },
              ]}
            >
              {/* Default Bar Weight: 20 kg | 15 kg | Custom */}
              <View style={[styles.settingBlock, { borderBottomColor: tokens.border }]}>
                <View style={styles.blockTopRow}>
                  <Text style={[styles.settingLabel, { color: tokens.textPrimary }]}>
                    {STRINGS.settings.barWeightLabel}
                  </Text>
                  <NumericText style={[styles.activeBarBadge, { color: tokens.accent }]}>
                    {formatWeight(settings.default_bar_weight_kg, unit)}
                  </NumericText>
                </View>

                <View style={styles.pillsWrap}>
                  <Pressable
                    onPress={() => handleSelectPresetBar(20)}
                    style={[
                      styles.choicePill,
                      {
                        backgroundColor: !customBarMode && isBar20 ? tokens.accent : innerBg,
                        borderColor: !customBarMode && isBar20 ? tokens.accent : tokens.border,
                      },
                    ]}
                  >
                    <NumericText
                      style={[
                        styles.choicePillText,
                        {
                          color:
                            !customBarMode && isBar20
                              ? tokens.accentText
                              : tokens.textSecondary,
                          fontWeight: !customBarMode && isBar20 ? '800' : '700',
                        },
                      ]}
                    >
                      {unit === 'kg' ? '20 kg' : `20 kg (${formatWeight(20, 'lb')})`}
                    </NumericText>
                  </Pressable>

                  <Pressable
                    onPress={() => handleSelectPresetBar(15)}
                    style={[
                      styles.choicePill,
                      {
                        backgroundColor: !customBarMode && isBar15 ? tokens.accent : innerBg,
                        borderColor: !customBarMode && isBar15 ? tokens.accent : tokens.border,
                      },
                    ]}
                  >
                    <NumericText
                      style={[
                        styles.choicePillText,
                        {
                          color:
                            !customBarMode && isBar15
                              ? tokens.accentText
                              : tokens.textSecondary,
                          fontWeight: !customBarMode && isBar15 ? '800' : '700',
                        },
                      ]}
                    >
                      {unit === 'kg' ? '15 kg' : `15 kg (${formatWeight(15, 'lb')})`}
                    </NumericText>
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setCustomBarMode(true);
                    }}
                    style={[
                      styles.choicePill,
                      {
                        backgroundColor: customBarMode ? tokens.accent : innerBg,
                        borderColor: customBarMode ? tokens.accent : tokens.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.choicePillText,
                        {
                          color: customBarMode ? tokens.accentText : tokens.textSecondary,
                          fontWeight: customBarMode ? '800' : '700',
                        },
                      ]}
                    >
                      {STRINGS.settings.customBarPlaceholder}
                    </Text>
                  </Pressable>
                </View>

                {customBarMode ? (
                  <View style={styles.customBarRow}>
                    <View
                      style={[
                        styles.customBarInputWrap,
                        { backgroundColor: innerBg, borderColor: tokens.accent },
                      ]}
                    >
                      <TextInput
                        value={customBarText}
                        onChangeText={(txt) =>
                          setCustomBarText(txt.replace(/[^0-9.]/g, ''))
                        }
                        onBlur={handleCommitCustomBar}
                        onSubmitEditing={handleCommitCustomBar}
                        keyboardType="decimal-pad"
                        returnKeyType="done"
                        selectTextOnFocus
                        style={[styles.customBarInput, { color: tokens.textPrimary }]}
                        placeholder={unit === 'kg' ? '20' : '45'}
                        placeholderTextColor={tokens.textMuted}
                      />
                      <Text style={[styles.customBarUnit, { color: tokens.textMuted }]}>
                        {unit}
                      </Text>
                    </View>

                    <Pressable
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        handleCommitCustomBar();
                      }}
                      style={[styles.applyCustomBtn, { backgroundColor: tokens.accent }]}
                    >
                      <Text style={[styles.applyCustomText, { color: tokens.accentText }]}>
                        {STRINGS.common.save}
                      </Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>

              {/* Toggleable Plate Denominations Inventory */}
              <View style={styles.settingBlockLast}>
                <View style={styles.blockTopRow}>
                  <Text style={[styles.settingLabel, { color: tokens.textPrimary }]}>
                    {STRINGS.settings.availablePlatesLabel}
                  </Text>
                  {platesModified ? (
                    <Pressable
                      onPress={handleResetDefaultPlates}
                      hitSlop={8}
                      style={styles.resetLink}
                    >
                      <RotateCcw size={12} color={tokens.accent} />
                      <Text style={[styles.resetLinkText, { color: tokens.accent }]}>
                        Reset
                      </Text>
                    </Pressable>
                  ) : null}
                </View>

                <View style={styles.platesGrid}>
                  {ALL_PLATE_DENOMINATIONS_KG.map((plateKg) => {
                    const enabled = settings.available_plates_kg.some(
                      (p) => Math.abs(p - plateKg) < 0.01
                    );
                    const visual = getPlateVisualStyle(plateKg);

                    return (
                      <Pressable
                        key={plateKg}
                        onPress={() => handleTogglePlateDenom(plateKg)}
                        style={[
                          styles.plateToggleChip,
                          {
                            backgroundColor: enabled ? tokens.accentSoft : innerBg,
                            borderColor: enabled ? tokens.accent : tokens.border,
                            opacity: enabled ? 1 : 0.65,
                          },
                        ]}
                      >
                        <View
                          style={[
                            styles.plateDot,
                            {
                              backgroundColor: visual.color,
                              borderColor: tokens.border,
                            },
                          ]}
                        />
                        <NumericText
                          style={[
                            styles.plateToggleText,
                            {
                              color: enabled ? tokens.textPrimary : tokens.textMuted,
                              fontWeight: enabled ? '800' : '600',
                            },
                          ]}
                        >
                          {formatWeight(plateKg, unit)}
                        </NumericText>
                        {enabled ? (
                          <Check size={13} color={tokens.accent} strokeWidth={3} />
                        ) : null}
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </View>
          </View>

          {/* 4. Data Ownership & Portability (JSON Backup/Restore & CSV Export) */}
          <View style={styles.section}>
            <View style={styles.sectionHeaderRow}>
              <Database size={17} color={tokens.accent} />
              <Text style={[styles.sectionTitle, { color: tokens.textPrimary }]}>
                {STRINGS.settings.dataSection}
              </Text>
            </View>
            <Text style={[styles.sectionSubtitle, { color: tokens.textSecondary }]}>
              {STRINGS.settings.dataSubtitle}
            </Text>

            {feedback ? (
              <View
                style={[
                  styles.feedbackBanner,
                  {
                    backgroundColor: hexWithAlpha(
                      feedback.type === 'success' ? tokens.success : tokens.danger,
                      theme.isDark ? 0.16 : 0.11
                    ),
                    borderColor: hexWithAlpha(
                      feedback.type === 'success' ? tokens.success : tokens.danger,
                      0.45
                    ),
                  },
                ]}
              >
                {feedback.type === 'success' ? (
                  <CheckCircle2 size={16} color={tokens.success} />
                ) : (
                  <AlertCircle size={16} color={tokens.danger} />
                )}
                <Text style={[styles.feedbackText, { color: tokens.textPrimary }]}>
                  {feedback.message}
                </Text>
                <Pressable onPress={() => setFeedback(null)} hitSlop={8}>
                  <X size={15} color={tokens.textMuted} />
                </Pressable>
              </View>
            ) : null}

            <View
              style={[
                styles.groupCardNoTopMargin,
                { backgroundColor: tokens.surface, borderColor: tokens.border },
              ]}
            >
              {/* Export Full Backup (JSON) */}
              <Pressable
                onPress={handleExportJson}
                disabled={busyAction !== null}
                style={({ pressed }) => [
                  styles.portabilityRow,
                  {
                    backgroundColor: pressed ? tokens.surfacePressed : 'transparent',
                    borderBottomColor: tokens.border,
                    borderBottomWidth: StyleSheet.hairlineWidth,
                  },
                ]}
              >
                <View style={[styles.actionIconBox, { backgroundColor: tokens.accentSoft }]}>
                  <Download size={18} color={tokens.accent} />
                </View>
                <View style={styles.settingCopy}>
                  <Text style={[styles.settingLabel, { color: tokens.textPrimary }]}>
                    {STRINGS.settings.exportJsonLabel}
                  </Text>
                  <Text style={[styles.settingHint, { color: tokens.textMuted }]}>
                    {STRINGS.settings.exportJsonSub}
                  </Text>
                </View>
                {busyAction === 'export_json' ? (
                  <ActivityIndicator size="small" color={tokens.accent} />
                ) : null}
              </Pressable>

              {/* Import Backup (JSON) */}
              <Pressable
                onPress={handlePickImportJson}
                disabled={busyAction !== null}
                style={({ pressed }) => [
                  styles.portabilityRow,
                  {
                    backgroundColor: pressed ? tokens.surfacePressed : 'transparent',
                    borderBottomColor: tokens.border,
                    borderBottomWidth: StyleSheet.hairlineWidth,
                  },
                ]}
              >
                <View style={[styles.actionIconBox, { backgroundColor: tokens.accentSoft }]}>
                  <Upload size={18} color={tokens.accent} />
                </View>
                <View style={styles.settingCopy}>
                  <Text style={[styles.settingLabel, { color: tokens.textPrimary }]}>
                    {STRINGS.settings.importJsonLabel}
                  </Text>
                  <Text style={[styles.settingHint, { color: tokens.textMuted }]}>
                    {STRINGS.settings.importJsonSub}
                  </Text>
                </View>
                {busyAction === 'import_json' ? (
                  <ActivityIndicator size="small" color={tokens.accent} />
                ) : null}
              </Pressable>

              {/* Export Workout History (CSV) */}
              <Pressable
                onPress={handleExportCsv}
                disabled={busyAction !== null}
                style={({ pressed }) => [
                  styles.portabilityRow,
                  {
                    backgroundColor: pressed ? tokens.surfacePressed : 'transparent',
                  },
                ]}
              >
                <View style={[styles.actionIconBox, { backgroundColor: tokens.accentSoft }]}>
                  <FileSpreadsheet size={18} color={tokens.accent} />
                </View>
                <View style={styles.settingCopy}>
                  <Text style={[styles.settingLabel, { color: tokens.textPrimary }]}>
                    {STRINGS.settings.exportCsvLabel}
                  </Text>
                  <Text style={[styles.settingHint, { color: tokens.textMuted }]}>
                    {STRINGS.settings.exportCsvSub}
                  </Text>
                </View>
                {busyAction === 'export_csv' ? (
                  <ActivityIndicator size="small" color={tokens.accent} />
                ) : null}
              </Pressable>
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
      </KeyboardAvoidingView>

      <RestoreBackupModal
        visible={Boolean(pendingImport)}
        summary={pendingImport?.summary ?? null}
        restoring={restoring}
        onCancel={() => setPendingImport(null)}
        onConfirmRestore={handleConfirmRestore}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 38,
  },
  scrollWithMiniBar: {
    paddingBottom: 112,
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
    marginTop: 10,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  groupCardNoTopMargin: {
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
  settingBlock: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  settingBlockLast: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  blockTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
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
    lineHeight: 16,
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
  restStepperCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  miniStepBtn: {
    width: 30,
    height: 30,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  restReadout: {
    minWidth: 58,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 9,
    alignItems: 'center',
  },
  restReadoutText: {
    fontSize: 12.5,
    fontWeight: '900',
  },
  pillsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  choicePill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  choicePillText: {
    fontSize: 12.5,
  },
  activeBarBadge: {
    fontSize: 13.5,
    fontWeight: '900',
  },
  customBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  customBarInputWrap: {
    flex: 1,
    height: 42,
    borderRadius: 11,
    borderWidth: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    gap: 6,
  },
  customBarInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    paddingVertical: 0,
  },
  customBarUnit: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  applyCustomBtn: {
    height: 42,
    paddingHorizontal: 16,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyCustomText: {
    fontSize: 13,
    fontWeight: '800',
  },
  resetLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  resetLinkText: {
    fontSize: 12,
    fontWeight: '800',
  },
  platesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  plateToggleChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 11,
    borderWidth: StyleSheet.hairlineWidth,
  },
  plateDot: {
    width: 11,
    height: 11,
    borderRadius: 5.5,
    borderWidth: StyleSheet.hairlineWidth,
  },
  plateToggleText: {
    fontSize: 13,
  },
  feedbackBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderRadius: 13,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 12,
  },
  feedbackText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    lineHeight: 17,
  },
  portabilityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 13,
  },
  actionIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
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
