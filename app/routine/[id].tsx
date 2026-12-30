import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { Check, ChevronLeft, Plus } from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ExercisePickerModal } from '../../src/components/exercises/ExercisePickerModal';
import {
  RoutineExerciseEditorCard,
  type EditableRoutineExerciseItem,
} from '../../src/components/routines/RoutineExerciseEditorCard';
import { SupersetLinkModal } from '../../src/components/routines/SupersetLinkModal';
import { Button } from '../../src/components/ui/Button';
import { NumericText } from '../../src/components/ui/NumericText';
import { ROUTINE_ACCENT_SWATCHES } from '../../src/constants/config';
import { STRINGS } from '../../src/constants/strings';
import { generateId } from '../../src/db/repositories/base';
import { routineRepo } from '../../src/db/repositories/routineRepo';
import { useTheme } from '../../src/theme/ThemeContext';
import type { Exercise } from '../../src/types/models';

function normalizeOrphanSupersets(
  list: EditableRoutineExerciseItem[]
): EditableRoutineExerciseItem[] {
  const counts = new Map<string, number>();
  for (const item of list) {
    if (item.superset_group_id) {
      counts.set(item.superset_group_id, (counts.get(item.superset_group_id) ?? 0) + 1);
    }
  }

  let changed = false;
  const cleaned = list.map((item) => {
    if (item.superset_group_id && (counts.get(item.superset_group_id) ?? 0) < 2) {
      changed = true;
      return { ...item, superset_group_id: null };
    }
    return item;
  });

  return changed ? cleaned : list;
}

export default function RoutineEditorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = !id || id === 'new';
  const { tokens } = useTheme();

  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [colorAccent, setColorAccent] = useState<string>(ROUTINE_ACCENT_SWATCHES[0]);
  const [items, setItems] = useState<EditableRoutineExerciseItem[]>([]);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [supersetSourceKey, setSupersetSourceKey] = useState<string | null>(null);

  useEffect(() => {
    if (isNew || !id) return;
    let mounted = true;
    (async () => {
      try {
        const loaded = await routineRepo.getByIdWithExercises(id);
        if (!mounted) return;
        if (!loaded) {
          setErrorMsg('Routine not found.');
          return;
        }
        setName(loaded.name);
        setDescription(loaded.description);
        setColorAccent(loaded.color_accent || ROUTINE_ACCENT_SWATCHES[0]);
        setItems(
          loaded.exercises.map((re) => ({
            localKey: re.id,
            id: re.id,
            exercise_id: re.exercise_id,
            exercise_name: re.exercise_name,
            muscle_group: re.muscle_group,
            equipment: re.equipment,
            default_rest_seconds: re.default_rest_seconds,
            superset_group_id: re.superset_group_id,
            target_sets: re.target_sets,
            target_rep_min: re.target_rep_min != null ? String(re.target_rep_min) : '',
            target_rep_max: re.target_rep_max != null ? String(re.target_rep_max) : '',
            rest_seconds: re.rest_seconds ?? re.default_rest_seconds ?? 90,
          }))
        );
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [id, isNew]);

  // Assign stable superset letters (A, B, C...) & palette colors
  const supersetVisualMap = useMemo(() => {
    const map = new Map<string, { color: string; label: string }>();
    let groupCounter = 0;
    for (const item of items) {
      if (item.superset_group_id && !map.has(item.superset_group_id)) {
        const color = tokens.supersetPalette[groupCounter % tokens.supersetPalette.length];
        const letter = String.fromCharCode(65 + (groupCounter % 26));
        map.set(item.superset_group_id, {
          color,
          label: `${STRINGS.routineEditor.supersetBadge} ${letter}`,
        });
        groupCounter++;
      }
    }
    return map;
  }, [items, tokens.supersetPalette]);

  const handleAddExercises = (selected: Exercise[]) => {
    setErrorMsg(null);
    setItems((prev) => [
      ...prev,
      ...selected.map((ex) => ({
        localKey: generateId(),
        exercise_id: ex.id,
        exercise_name: ex.name,
        muscle_group: ex.muscle_group,
        equipment: ex.equipment,
        default_rest_seconds: ex.default_rest_seconds,
        superset_group_id: null,
        target_sets: 3,
        target_rep_min: ex.target_rep_min != null ? String(ex.target_rep_min) : '8',
        target_rep_max: ex.target_rep_max != null ? String(ex.target_rep_max) : '12',
        rest_seconds: ex.default_rest_seconds ?? 90,
      })),
    ]);
  };

  const handleChangeItem = (
    localKey: string,
    patch: Partial<EditableRoutineExerciseItem>
  ) => {
    setItems((prev) =>
      prev.map((item) => (item.localKey === localKey ? { ...item, ...patch } : item))
    );
  };

  const handleMoveUp = (index: number) => {
    if (index <= 0) return;
    setItems((prev) => {
      const next = [...prev];
      const temp = next[index - 1];
      next[index - 1] = next[index];
      next[index] = temp;
      return next;
    });
  };

  const handleMoveDown = (index: number) => {
    setItems((prev) => {
      if (index >= prev.length - 1) return prev;
      const next = [...prev];
      const temp = next[index + 1];
      next[index + 1] = next[index];
      next[index] = temp;
      return next;
    });
  };

  const handleRemoveItem = (localKey: string) => {
    setItems((prev) => normalizeOrphanSupersets(prev.filter((i) => i.localKey !== localKey)));
  };

  const handleLinkSuperset = (sourceKey: string, targetKey: string) => {
    setItems((prev) => {
      const source = prev.find((i) => i.localKey === sourceKey);
      const target = prev.find((i) => i.localKey === targetKey);
      if (!source || !target) return prev;

      const sharedGroupId =
        target.superset_group_id ?? source.superset_group_id ?? generateId();

      const updated = prev.map((item) => {
        if (item.localKey === sourceKey || item.localKey === targetKey) {
          return { ...item, superset_group_id: sharedGroupId };
        }
        return item;
      });

      // Place newly paired exercises adjacent if they weren't already adjacent
      const srcIdx = updated.findIndex((i) => i.localKey === sourceKey);
      const tgtIdx = updated.findIndex((i) => i.localKey === targetKey);
      if (Math.abs(srcIdx - tgtIdx) > 1) {
        const [moved] = updated.splice(tgtIdx, 1);
        const newSrcIdx = updated.findIndex((i) => i.localKey === sourceKey);
        updated.splice(newSrcIdx + 1, 0, moved);
      }

      return normalizeOrphanSupersets(updated);
    });
  };

  const handleUnlinkSuperset = (localKey: string) => {
    setItems((prev) =>
      normalizeOrphanSupersets(
        prev.map((item) =>
          item.localKey === localKey ? { ...item, superset_group_id: null } : item
        )
      )
    );
  };

  const handleSave = async () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      setErrorMsg(STRINGS.routineEditor.validationMissingName);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      return;
    }
    if (items.length === 0) {
      setErrorMsg(STRINGS.routineEditor.validationNoExercises);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      await routineRepo.saveRoutine({
        id: isNew ? undefined : id,
        name: trimmedName,
        description,
        color_accent: colorAccent,
        exercises: items.map((item) => {
          const parsedMin = item.target_rep_min.trim() ? Number(item.target_rep_min) : null;
          const parsedMax = item.target_rep_max.trim() ? Number(item.target_rep_max) : null;
          return {
            id: item.id,
            exercise_id: item.exercise_id,
            superset_group_id: item.superset_group_id,
            target_sets: Math.max(1, item.target_sets),
            target_rep_min: Number.isFinite(parsedMin) ? parsedMin : null,
            target_rep_max: Number.isFinite(parsedMax) ? parsedMax : null,
            rest_seconds: item.rest_seconds,
          };
        }),
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      router.back();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save routine.');
    } finally {
      setSaving(false);
    }
  };

  const totalSets = items.reduce((acc, i) => acc + i.target_sets, 0);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: tokens.bg }]} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Top Bar */}
        <View style={[styles.topBar, { borderBottomColor: tokens.border }]}>
          <Pressable
            onPress={() => router.back()}
            hitSlop={10}
            style={({ pressed }) => [
              styles.backBtn,
              { backgroundColor: pressed ? tokens.surfacePressed : tokens.surfaceElevated },
            ]}
          >
            <ChevronLeft size={20} color={tokens.textPrimary} />
          </Pressable>

          <Text style={[styles.screenTitle, { color: tokens.textPrimary }]}>
            {isNew ? STRINGS.routineEditor.createTitle : STRINGS.routineEditor.editTitle}
          </Text>

          <Button
            label={STRINGS.common.save}
            onPress={handleSave}
            loading={saving}
            size="sm"
          />
        </View>

        {loading ? (
          <View style={styles.loaderWrap}>
            <ActivityIndicator size="large" color={tokens.accent} />
          </View>
        ) : (
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {errorMsg ? (
              <View
                style={[
                  styles.errorBox,
                  { backgroundColor: tokens.surfaceElevated, borderColor: tokens.danger },
                ]}
              >
                <Text style={[styles.errorText, { color: tokens.danger }]}>{errorMsg}</Text>
              </View>
            ) : null}

            {/* Routine Details Card */}
            <View
              style={[
                styles.metaCard,
                { backgroundColor: tokens.surface, borderColor: tokens.border },
              ]}
            >
              <Text style={[styles.label, { color: tokens.textSecondary }]}>
                {STRINGS.routineEditor.nameLabel}
              </Text>
              <TextInput
                value={name}
                onChangeText={(txt) => {
                  setName(txt);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder={STRINGS.routineEditor.namePlaceholder}
                placeholderTextColor={tokens.textMuted}
                style={[
                  styles.input,
                  {
                    backgroundColor: tokens.surfaceElevated,
                    color: tokens.textPrimary,
                    borderColor: tokens.border,
                  },
                ]}
              />

              <Text style={[styles.label, styles.labelSpaced, { color: tokens.textSecondary }]}>
                {STRINGS.routineEditor.descriptionLabel}
              </Text>
              <TextInput
                value={description}
                onChangeText={setDescription}
                placeholder={STRINGS.routineEditor.descriptionPlaceholder}
                placeholderTextColor={tokens.textMuted}
                style={[
                  styles.input,
                  {
                    backgroundColor: tokens.surfaceElevated,
                    color: tokens.textPrimary,
                    borderColor: tokens.border,
                  },
                ]}
              />

              <Text style={[styles.label, styles.labelSpaced, { color: tokens.textSecondary }]}>
                {STRINGS.routineEditor.accentLabel}
              </Text>
              <View style={styles.swatchRow}>
                {ROUTINE_ACCENT_SWATCHES.map((swatch) => {
                  const selected = colorAccent === swatch;
                  return (
                    <Pressable
                      key={swatch}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setColorAccent(swatch);
                      }}
                      style={[
                        styles.swatchDot,
                        {
                          backgroundColor: swatch,
                          borderColor: selected ? tokens.textPrimary : 'transparent',
                        },
                      ]}
                    >
                      {selected ? <Check size={14} color="#0A0A0A" strokeWidth={3} /> : null}
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Exercises Section Header */}
            <View style={styles.exercisesHeader}>
              <Text style={[styles.sectionTitle, { color: tokens.textPrimary }]}>
                {STRINGS.routineEditor.exercisesSection}
              </Text>
              <NumericText style={[styles.summaryStat, { color: tokens.textSecondary }]}>
                {items.length}{' '}
                {items.length === 1 ? STRINGS.common.exercise : STRINGS.common.exercises} •{' '}
                {totalSets} {STRINGS.common.sets}
              </NumericText>
            </View>

            {/* Exercise Cards */}
            {items.length === 0 ? (
              <View
                style={[
                  styles.emptyExercisesCard,
                  { backgroundColor: tokens.surface, borderColor: tokens.border },
                ]}
              >
                <Text style={[styles.emptyTitle, { color: tokens.textPrimary }]}>
                  {STRINGS.routineEditor.emptyExercisesTitle}
                </Text>
                <Text style={[styles.emptySubtitle, { color: tokens.textSecondary }]}>
                  {STRINGS.routineEditor.emptyExercisesSubtitle}
                </Text>
              </View>
            ) : (
              <View style={styles.exerciseStack}>
                {items.map((item, idx) => {
                  const supersetVisual = item.superset_group_id
                    ? supersetVisualMap.get(item.superset_group_id) ?? null
                    : null;
                  return (
                    <RoutineExerciseEditorCard
                      key={item.localKey}
                      item={item}
                      index={idx}
                      totalCount={items.length}
                      supersetColor={supersetVisual?.color ?? null}
                      supersetLabel={supersetVisual?.label ?? null}
                      onChange={handleChangeItem}
                      onMoveUp={handleMoveUp}
                      onMoveDown={handleMoveDown}
                      onRemove={handleRemoveItem}
                      onOpenSupersetLink={(key) => setSupersetSourceKey(key)}
                      onUnlinkSuperset={handleUnlinkSuperset}
                    />
                  );
                })}
              </View>
            )}

            {/* Thumb-First Add Exercise CTA */}
            <View style={styles.addExerciseBtnWrap}>
              <Button
                label={STRINGS.routineEditor.addExercise}
                onPress={() => setPickerOpen(true)}
                variant="soft"
                size="lg"
                fullWidth
                icon={<Plus size={18} color={tokens.accent} strokeWidth={2.8} />}
              />
            </View>
          </ScrollView>
        )}

        <ExercisePickerModal
          visible={pickerOpen}
          onClose={() => setPickerOpen(false)}
          onConfirmSelection={handleAddExercises}
        />

        <SupersetLinkModal
          visible={Boolean(supersetSourceKey)}
          sourceLocalKey={supersetSourceKey}
          items={items}
          onClose={() => setSupersetSourceKey(null)}
          onSelectTarget={handleLinkSuperset}
        />
      </KeyboardAvoidingView>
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
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  screenTitle: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  loaderWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    padding: 18,
    paddingBottom: 42,
  },
  errorBox: {
    padding: 13,
    borderRadius: 13,
    borderWidth: 1,
    marginBottom: 14,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '700',
  },
  metaCard: {
    padding: 16,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.2,
    marginBottom: 7,
  },
  labelSpaced: {
    marginTop: 14,
  },
  input: {
    borderRadius: 13,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    borderWidth: StyleSheet.hairlineWidth,
  },
  swatchRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 2,
  },
  swatchDot: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exercisesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 24,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  summaryStat: {
    fontSize: 13,
    fontWeight: '700',
  },
  emptyExercisesCard: {
    padding: 24,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 4,
  },
  emptySubtitle: {
    fontSize: 13,
    textAlign: 'center',
  },
  exerciseStack: {
    gap: 12,
  },
  addExerciseBtnWrap: {
    marginTop: 16,
  },
});
