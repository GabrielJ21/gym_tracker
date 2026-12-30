import * as Haptics from 'expo-haptics';
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { EQUIPMENT_TYPES, MUSCLE_GROUPS } from '../../constants/config';
import { STRINGS } from '../../constants/strings';
import { exerciseRepo } from '../../db/repositories/exerciseRepo';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTheme } from '../../theme/ThemeContext';
import type { Equipment, Exercise, MuscleGroup } from '../../types/models';
import { formatRestDuration } from '../../utils/format';
import { Button } from '../ui/Button';
import { ModalSheet } from '../ui/ModalSheet';
import { NumericText } from '../ui/NumericText';

interface CreateExerciseModalProps {
  visible: boolean;
  initialName?: string;
  editingExercise?: Exercise | null;
  onClose: () => void;
  onSaved: (exercise: Exercise) => void;
}

const REST_PRESETS = [60, 90, 120, 150, 180] as const;

export function CreateExerciseModal({
  visible,
  initialName = '',
  editingExercise = null,
  onClose,
  onSaved,
}: CreateExerciseModalProps) {
  const { tokens } = useTheme();
  const globalDefaultRest = useSettingsStore((s) => s.settings.default_rest_seconds);

  const [name, setName] = useState('');
  const [muscleGroup, setMuscleGroup] = useState<MuscleGroup>('Chest');
  const [secondaryMuscles, setSecondaryMuscles] = useState<MuscleGroup[]>([]);
  const [equipment, setEquipment] = useState<Equipment>('Barbell');
  const [restSeconds, setRestSeconds] = useState<number>(
    globalDefaultRest > 0 ? globalDefaultRest : 90
  );
  const [pinnedNote, setPinnedNote] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    if (editingExercise) {
      setName(editingExercise.name);
      setMuscleGroup(editingExercise.muscle_group);
      setSecondaryMuscles(editingExercise.secondary_muscles);
      setEquipment(editingExercise.equipment);
      setRestSeconds(editingExercise.default_rest_seconds);
      setPinnedNote(editingExercise.pinned_note);
    } else {
      setName(initialName.trim());
      setMuscleGroup('Chest');
      setSecondaryMuscles([]);
      setEquipment('Barbell');
      setRestSeconds(globalDefaultRest > 0 ? globalDefaultRest : 90);
      setPinnedNote('');
    }
    setErrorMsg(null);
  }, [visible, initialName, editingExercise, globalDefaultRest]);

  const toggleSecondaryMuscle = (m: MuscleGroup) => {
    if (m === muscleGroup) return;
    Haptics.selectionAsync().catch(() => {});
    setSecondaryMuscles((prev) =>
      prev.includes(m) ? prev.filter((item) => item !== m) : [...prev, m]
    );
  };

  const handlePrimaryMuscleChange = (m: MuscleGroup) => {
    Haptics.selectionAsync().catch(() => {});
    setMuscleGroup(m);
    setSecondaryMuscles((prev) => prev.filter((item) => item !== m));
  };

  const handleSave = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setErrorMsg('Please enter an exercise name.');
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      let saved: Exercise | null;
      if (editingExercise) {
        saved = await exerciseRepo.update(editingExercise.id, {
          name: trimmed,
          muscle_group: muscleGroup,
          secondary_muscles: secondaryMuscles,
          equipment,
          default_rest_seconds: restSeconds,
          pinned_note: pinnedNote.trim(),
        });
      } else {
        saved = await exerciseRepo.createCustom({
          name: trimmed,
          muscle_group: muscleGroup,
          secondary_muscles: secondaryMuscles,
          equipment,
          default_rest_seconds: restSeconds,
          pinned_note: pinnedNote.trim(),
          is_custom: true,
        });
      }

      if (saved) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        onSaved(saved);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save exercise.');
    } finally {
      setSaving(false);
    }
  };

  const isEditingBuiltIn = Boolean(editingExercise && !editingExercise.is_custom);

  return (
    <ModalSheet
      visible={visible}
      onClose={onClose}
      title={
        editingExercise
          ? isEditingBuiltIn
            ? editingExercise.name
            : 'Edit Custom Exercise'
          : STRINGS.exerciseLibrary.createModalTitle
      }
      subtitle={
        isEditingBuiltIn
          ? 'Customize default rest timer & persistent pinned setup note'
          : undefined
      }
      fullHeight
      footer={
        <Button
          label={editingExercise ? STRINGS.common.save : STRINGS.common.create}
          onPress={handleSave}
          loading={saving}
          fullWidth
          size="lg"
        />
      }
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {errorMsg ? (
          <View
            style={[
              styles.errorBanner,
              { backgroundColor: tokens.surfaceElevated, borderColor: tokens.danger },
            ]}
          >
            <Text style={[styles.errorText, { color: tokens.danger }]}>{errorMsg}</Text>
          </View>
        ) : null}

        {!isEditingBuiltIn ? (
          <>
            <Text style={[styles.fieldLabel, { color: tokens.textSecondary }]}>
              {STRINGS.exerciseLibrary.exerciseNameLabel}
            </Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder={STRINGS.exerciseLibrary.exerciseNamePlaceholder}
              placeholderTextColor={tokens.textMuted}
              style={[
                styles.input,
                {
                  backgroundColor: tokens.surfaceElevated,
                  color: tokens.textPrimary,
                  borderColor: tokens.border,
                },
              ]}
              autoFocus={!editingExercise}
            />

            <Text style={[styles.fieldLabel, { color: tokens.textSecondary }]}>
              {STRINGS.exerciseLibrary.equipmentLabel}
            </Text>
            <View style={styles.wrapRow}>
              {EQUIPMENT_TYPES.map((eq) => {
                const active = equipment === eq;
                return (
                  <Pressable
                    key={eq}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setEquipment(eq);
                    }}
                    style={[
                      styles.pillChoice,
                      {
                        backgroundColor: active ? tokens.accent : tokens.surfaceElevated,
                        borderColor: active ? tokens.accent : tokens.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.pillChoiceText,
                        {
                          color: active ? tokens.accentText : tokens.textSecondary,
                          fontWeight: active ? '700' : '600',
                        },
                      ]}
                    >
                      {eq}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[styles.fieldLabel, { color: tokens.textSecondary }]}>
              {STRINGS.exerciseLibrary.primaryMuscleLabel}
            </Text>
            <View style={styles.wrapRow}>
              {MUSCLE_GROUPS.map((m) => {
                const active = muscleGroup === m;
                return (
                  <Pressable
                    key={m}
                    onPress={() => handlePrimaryMuscleChange(m)}
                    style={[
                      styles.pillChoice,
                      {
                        backgroundColor: active ? tokens.accent : tokens.surfaceElevated,
                        borderColor: active ? tokens.accent : tokens.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.pillChoiceText,
                        {
                          color: active ? tokens.accentText : tokens.textSecondary,
                          fontWeight: active ? '700' : '600',
                        },
                      ]}
                    >
                      {m}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[styles.fieldLabel, { color: tokens.textSecondary }]}>
              {STRINGS.exerciseLibrary.secondaryMusclesLabel}
            </Text>
            <View style={styles.wrapRow}>
              {MUSCLE_GROUPS.filter((m) => m !== muscleGroup).map((m) => {
                const active = secondaryMuscles.includes(m);
                return (
                  <Pressable
                    key={m}
                    onPress={() => toggleSecondaryMuscle(m)}
                    style={[
                      styles.pillChoice,
                      {
                        backgroundColor: active ? tokens.accentSoft : tokens.surfaceElevated,
                        borderColor: active ? tokens.accent : tokens.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.pillChoiceText,
                        {
                          color: active ? tokens.accent : tokens.textSecondary,
                          fontWeight: active ? '700' : '500',
                        },
                      ]}
                    >
                      {m}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </>
        ) : null}

        <Text style={[styles.fieldLabel, { color: tokens.textSecondary }]}>
          {STRINGS.exerciseLibrary.defaultRestLabel}
        </Text>
        <View style={styles.wrapRow}>
          {REST_PRESETS.map((sec) => {
            const active = restSeconds === sec;
            return (
              <Pressable
                key={sec}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setRestSeconds(sec);
                }}
                style={[
                  styles.pillChoice,
                  {
                    backgroundColor: active ? tokens.accent : tokens.surfaceElevated,
                    borderColor: active ? tokens.accent : tokens.border,
                  },
                ]}
              >
                <NumericText
                  style={[
                    styles.pillChoiceText,
                    {
                      color: active ? tokens.accentText : tokens.textSecondary,
                      fontWeight: active ? '700' : '600',
                    },
                  ]}
                >
                  {formatRestDuration(sec)}
                </NumericText>
              </Pressable>
            );
          })}
        </View>

        <Text style={[styles.fieldLabel, { color: tokens.textSecondary }]}>
          {STRINGS.exerciseLibrary.pinnedNoteLabel}
        </Text>
        <TextInput
          value={pinnedNote}
          onChangeText={setPinnedNote}
          placeholder={STRINGS.exerciseLibrary.pinnedNotePlaceholder}
          placeholderTextColor={tokens.textMuted}
          multiline
          style={[
            styles.input,
            styles.multilineInput,
            {
              backgroundColor: tokens.surfaceElevated,
              color: tokens.textPrimary,
              borderColor: tokens.border,
            },
          ]}
        />
      </ScrollView>
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    padding: 20,
    paddingBottom: 36,
  },
  errorBanner: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 14,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '600',
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.2,
    marginBottom: 8,
    marginTop: 14,
  },
  input: {
    borderRadius: 14,
    paddingHorizontal: 15,
    paddingVertical: 13,
    fontSize: 15,
    borderWidth: StyleSheet.hairlineWidth,
  },
  multilineInput: {
    minHeight: 82,
    textAlignVertical: 'top',
  },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pillChoice: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  pillChoiceText: {
    fontSize: 13,
  },
});
