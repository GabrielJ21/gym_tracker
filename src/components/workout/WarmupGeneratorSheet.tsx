import { Flame } from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { STRINGS } from '../../constants/strings';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTheme } from '../../theme/ThemeContext';
import type { Equipment } from '../../types/models';
import { generateWarmupSets } from '../../utils/plates';
import { displayToKg, formatWeight, kgToDisplay } from '../../utils/units';
import { Button } from '../ui/Button';
import { ModalSheet } from '../ui/ModalSheet';
import { NumericText } from '../ui/NumericText';

interface WarmupGeneratorSheetProps {
  visible: boolean;
  exerciseName: string;
  equipment: Equipment;
  initialWorkingWeightKg: number;
  onClose: () => void;
  onInsertWarmups: (warmups: Array<{ weightKg: number; reps: number }>) => void;
}

export function WarmupGeneratorSheet({
  visible,
  exerciseName,
  equipment,
  initialWorkingWeightKg,
  onClose,
  onInsertWarmups,
}: WarmupGeneratorSheetProps) {
  const { tokens } = useTheme();
  const settings = useSettingsStore((s) => s.settings);
  const unit = settings.weight_unit;

  const [targetInput, setTargetInput] = useState('');

  useEffect(() => {
    if (!visible) return;
    const defaultKg = initialWorkingWeightKg > 0 ? initialWorkingWeightKg : 60;
    setTargetInput(String(kgToDisplay(defaultKg, unit)));
  }, [visible, initialWorkingWeightKg, unit]);

  const workingWeightKg = useMemo(() => {
    const val = Number(targetInput);
    if (!Number.isFinite(val) || val <= 0) return 0;
    return displayToKg(val, unit);
  }, [targetInput, unit]);

  const generated = useMemo(
    () =>
      generateWarmupSets({
        workingWeightKg,
        barWeightKg: settings.default_bar_weight_kg,
        equipment,
        unit,
      }),
    [workingWeightKg, settings.default_bar_weight_kg, equipment, unit]
  );

  return (
    <ModalSheet
      visible={visible}
      onClose={onClose}
      title={STRINGS.activeWorkout.warmupGenTitle}
      subtitle={`${exerciseName} • ${STRINGS.activeWorkout.warmupGenSubtitle}`}
      footer={
        <Button
          label={`${STRINGS.activeWorkout.warmupInsertCta} (${generated.length})`}
          onPress={() => {
            onInsertWarmups(
              generated.map((g) => ({ weightKg: g.weightKg, reps: g.reps }))
            );
            onClose();
          }}
          disabled={generated.length === 0}
          fullWidth
          size="lg"
        />
      }
    >
      <View style={styles.body}>
        <Text style={[styles.label, { color: tokens.textSecondary }]}>
          {STRINGS.activeWorkout.warmupTargetLabel} ({unit})
        </Text>
        <TextInput
          value={targetInput}
          onChangeText={(txt) => setTargetInput(txt.replace(/[^0-9.]/g, ''))}
          keyboardType="decimal-pad"
          selectTextOnFocus
          style={[
            styles.input,
            {
              backgroundColor: tokens.surfaceElevated,
              color: tokens.textPrimary,
              borderColor: tokens.border,
            },
          ]}
        />

        {generated.length === 0 ? (
          <Text style={[styles.emptyHint, { color: tokens.textMuted }]}>
            Enter a working weight above bar weight to generate progressive warm-up sets.
          </Text>
        ) : (
          <View style={styles.previewList}>
            {generated.map((step, idx) => (
              <View
                key={`${step.label}-${idx}`}
                style={[
                  styles.previewRow,
                  { backgroundColor: tokens.surfaceElevated, borderColor: tokens.border },
                ]}
              >
                <View style={[styles.wBadge, { backgroundColor: tokens.surface }]}>
                  <Text style={[styles.wBadgeText, { color: tokens.warning }]}>W</Text>
                </View>
                <View style={styles.stepInfo}>
                  <Text style={[styles.stepPct, { color: tokens.textSecondary }]}>
                    {step.label}
                  </Text>
                </View>
                <NumericText style={[styles.stepPrescription, { color: tokens.textPrimary }]}>
                  {formatWeight(step.weightKg, unit)} × {step.reps}
                </NumericText>
              </View>
            ))}
          </View>
        )}

        <View style={styles.noteRow}>
          <Flame size={13} color={tokens.warning} />
          <Text style={[styles.noteText, { color: tokens.textMuted }]}>
            Warm-up sets are excluded from working volume and PR records.
          </Text>
        </View>
      </View>
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  body: {
    padding: 18,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 8,
  },
  input: {
    height: 48,
    borderRadius: 13,
    paddingHorizontal: 15,
    fontSize: 18,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    borderWidth: StyleSheet.hairlineWidth,
  },
  emptyHint: {
    fontSize: 13,
    marginTop: 16,
    textAlign: 'center',
  },
  previewList: {
    marginTop: 16,
    gap: 8,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderRadius: 13,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  wBadge: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wBadgeText: {
    fontSize: 12,
    fontWeight: '900',
  },
  stepInfo: {
    flex: 1,
  },
  stepPct: {
    fontSize: 13,
    fontWeight: '700',
  },
  stepPrescription: {
    fontSize: 15,
    fontWeight: '800',
  },
  noteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 14,
  },
  noteText: {
    fontSize: 12,
    flex: 1,
  },
});
