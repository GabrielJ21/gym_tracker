import * as Haptics from 'expo-haptics';
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { STRINGS } from '../../constants/strings';
import { useTheme } from '../../theme/ThemeContext';
import type { WeightUnit } from '../../types/models';
import { toLocalDateKey } from '../../utils/color';
import { displayToKg, kgToDisplay } from '../../utils/units';
import { Button } from '../ui/Button';
import { ModalSheet } from '../ui/ModalSheet';
import { NumericText } from '../ui/NumericText';

interface LogBodyweightModalProps {
  visible: boolean;
  unit: WeightUnit;
  initialDate?: string;
  initialWeightKg?: number | null;
  initialNote?: string | null;
  onClose: () => void;
  onSave: (loggedDate: string, weightKg: number, note: string | null) => Promise<void>;
}

function isValidCalendarDate(ymd: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
  if (!m) return false;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (year < 1970 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const dt = new Date(year, month - 1, day);
  return dt.getFullYear() === year && dt.getMonth() === month - 1 && dt.getDate() === day;
}

function shiftDateString(ymd: string, deltaDays: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
  const base = m
    ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
    : new Date();
  if (Number.isNaN(base.getTime())) {
    return toLocalDateKey(new Date());
  }
  base.setDate(base.getDate() + deltaDays);
  return toLocalDateKey(base);
}

export function LogBodyweightModal({
  visible,
  unit,
  initialDate,
  initialWeightKg,
  initialNote,
  onClose,
  onSave,
}: LogBodyweightModalProps) {
  const { theme, tokens } = useTheme();

  const [dateInput, setDateInput] = useState<string>(() => toLocalDateKey(new Date()));
  const [weightInput, setWeightInput] = useState<string>('');
  const [noteInput, setNoteInput] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    const today = toLocalDateKey(new Date());
    setDateInput(initialDate || today);
    setWeightInput(
      initialWeightKg != null && initialWeightKg > 0
        ? String(kgToDisplay(initialWeightKg, unit))
        : ''
    );
    setNoteInput(initialNote ?? '');
    setErrorMsg(null);
  }, [visible, initialDate, initialWeightKg, initialNote, unit]);

  const stepAmount = unit === 'kg' ? 0.5 : 1;

  const bumpWeight = (delta: number) => {
    Haptics.selectionAsync().catch(() => {});
    const fallback = unit === 'kg' ? 75 : 165;
    const cur = Number(weightInput);
    const base = Number.isFinite(cur) && cur > 0 ? cur : fallback;
    const next = Math.max(0.5, Math.round((base + delta) * 10) / 10);
    setWeightInput(String(next));
    if (errorMsg) setErrorMsg(null);
  };

  const handleConfirmSave = async () => {
    const cleanDate = dateInput.trim();
    if (!isValidCalendarDate(cleanDate)) {
      setErrorMsg('Enter a valid calendar date in YYYY-MM-DD format.');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      return;
    }

    const parsedWeight = Number(weightInput);
    if (!Number.isFinite(parsedWeight) || parsedWeight <= 0) {
      setErrorMsg(`Enter a valid bodyweight in ${unit}.`);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      return;
    }

    const canonicalKg = displayToKg(parsedWeight, unit);
    if (canonicalKg < 15 || canonicalKg > 450) {
      setErrorMsg('Entered bodyweight is outside supported range.');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      await onSave(cleanDate, canonicalKg, noteInput.trim() || null);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save bodyweight entry.');
    } finally {
      setSaving(false);
    }
  };

  const fieldBg = theme.isDark ? tokens.surfaceElevated : tokens.surface;
  const todayKey = toLocalDateKey(new Date());

  return (
    <ModalSheet
      visible={visible}
      onClose={onClose}
      title={STRINGS.progress.logWeightModalTitle}
      subtitle={`Stored canonically in kg • Displayed in ${unit}`}
      footer={
        <Button
          label={STRINGS.common.save}
          onPress={handleConfirmSave}
          loading={saving}
          fullWidth
          size="lg"
        />
      }
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {errorMsg ? (
          <View
            style={[
              styles.errorBanner,
              { backgroundColor: fieldBg, borderColor: tokens.danger },
            ]}
          >
            <Text style={[styles.errorText, { color: tokens.danger }]}>{errorMsg}</Text>
          </View>
        ) : null}

        {/* Date Field + Quick Steppers */}
        <View style={styles.fieldGroup}>
          <View style={styles.labelRow}>
            <Text style={[styles.label, { color: tokens.textSecondary }]}>
              {STRINGS.progress.dateLabel}
            </Text>
            <View style={styles.dateQuickRow}>
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setDateInput((prev) => shiftDateString(prev, -1));
                }}
                style={[
                  styles.dateQuickChip,
                  { backgroundColor: fieldBg, borderColor: tokens.border },
                ]}
              >
                <Text style={[styles.dateQuickText, { color: tokens.textSecondary }]}>-1d</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setDateInput(todayKey);
                }}
                style={[
                  styles.dateQuickChip,
                  {
                    backgroundColor:
                      dateInput.trim() === todayKey ? tokens.accentSoft : fieldBg,
                    borderColor:
                      dateInput.trim() === todayKey ? tokens.accent : tokens.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.dateQuickText,
                    {
                      color:
                        dateInput.trim() === todayKey ? tokens.accent : tokens.textSecondary,
                    },
                  ]}
                >
                  Today
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setDateInput((prev) => shiftDateString(prev, 1));
                }}
                style={[
                  styles.dateQuickChip,
                  { backgroundColor: fieldBg, borderColor: tokens.border },
                ]}
              >
                <Text style={[styles.dateQuickText, { color: tokens.textSecondary }]}>+1d</Text>
              </Pressable>
            </View>
          </View>

          <TextInput
            value={dateInput}
            onChangeText={(txt) => {
              setDateInput(txt.replace(/[^0-9-]/g, ''));
              if (errorMsg) setErrorMsg(null);
            }}
            placeholder={todayKey}
            placeholderTextColor={tokens.textMuted}
            maxLength={10}
            style={[
              styles.input,
              {
                backgroundColor: fieldBg,
                color: tokens.textPrimary,
                borderColor: tokens.border,
              },
            ]}
          />
        </View>

        {/* Weight Input + Quick +/- Steppers */}
        <View style={styles.fieldGroup}>
          <Text style={[styles.label, { color: tokens.textSecondary }]}>
            {STRINGS.progress.weightLabel} ({unit})
          </Text>

          <View style={styles.weightStepperRow}>
            <Pressable
              onPress={() => bumpWeight(-stepAmount)}
              style={[
                styles.stepBtn,
                { backgroundColor: fieldBg, borderColor: tokens.border },
              ]}
            >
              <NumericText style={[styles.stepBtnText, { color: tokens.textSecondary }]}>
                -{stepAmount}
              </NumericText>
            </Pressable>

            <View
              style={[
                styles.weightBox,
                { backgroundColor: fieldBg, borderColor: tokens.accent },
              ]}
            >
              <TextInput
                value={weightInput}
                onChangeText={(txt) => {
                  setWeightInput(txt.replace(/[^0-9.]/g, ''));
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder={unit === 'kg' ? '75.0' : '165.0'}
                placeholderTextColor={tokens.textMuted}
                keyboardType="decimal-pad"
                selectTextOnFocus
                autoFocus
                style={[styles.weightTextInput, { color: tokens.textPrimary }]}
              />
              <Text style={[styles.weightUnitTag, { color: tokens.textMuted }]}>{unit}</Text>
            </View>

            <Pressable
              onPress={() => bumpWeight(stepAmount)}
              style={[
                styles.stepBtn,
                { backgroundColor: fieldBg, borderColor: tokens.border },
              ]}
            >
              <NumericText style={[styles.stepBtnText, { color: tokens.textPrimary }]}>
                +{stepAmount}
              </NumericText>
            </Pressable>
          </View>
        </View>

        {/* Optional Note */}
        <View style={styles.fieldGroup}>
          <Text style={[styles.label, { color: tokens.textSecondary }]}>
            {STRINGS.progress.noteLabel}
          </Text>
          <TextInput
            value={noteInput}
            onChangeText={setNoteInput}
            placeholder={STRINGS.progress.notePlaceholder}
            placeholderTextColor={tokens.textMuted}
            style={[
              styles.input,
              {
                backgroundColor: fieldBg,
                color: tokens.textPrimary,
                borderColor: tokens.border,
              },
            ]}
          />
        </View>
      </ScrollView>
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 18,
    gap: 16,
  },
  errorBanner: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '700',
  },
  fieldGroup: {
    gap: 7,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  label: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  dateQuickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dateQuickChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
  },
  dateQuickText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  input: {
    height: 46,
    borderRadius: 13,
    paddingHorizontal: 14,
    fontSize: 15,
    fontVariant: ['tabular-nums'],
    borderWidth: StyleSheet.hairlineWidth,
  },
  weightStepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  stepBtn: {
    height: 50,
    paddingHorizontal: 15,
    borderRadius: 13,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: {
    fontSize: 14,
    fontWeight: '800',
  },
  weightBox: {
    flex: 1,
    height: 50,
    borderRadius: 14,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    gap: 5,
  },
  weightTextInput: {
    fontSize: 21,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
    minWidth: 64,
    paddingVertical: 0,
  },
  weightUnitTag: {
    fontSize: 13.5,
    fontWeight: '700',
  },
});
