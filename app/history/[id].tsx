import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { Award, ChevronLeft, Clock, Dumbbell, Plus, RotateCcw, Trash2 } from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
import { Button } from '../../src/components/ui/Button';
import { ConfirmDialog } from '../../src/components/ui/ConfirmDialog';
import { NumericText } from '../../src/components/ui/NumericText';
import { SetTypePickerSheet } from '../../src/components/workout/SetTypePickerSheet';
import { STRINGS } from '../../src/constants/strings';
import { workoutRepo } from '../../src/db/repositories/workoutRepo';
import { useSettingsStore } from '../../src/store/useSettingsStore';
import { useWorkoutStore } from '../../src/store/useWorkoutStore';
import { useTheme } from '../../src/theme/ThemeContext';
import type {
  ActiveWorkoutExerciseBlock,
  HydratedActiveWorkout,
  SetType,
  WeightUnit,
  WorkoutSet,
} from '../../src/types/models';
import { formatTimerClock } from '../../src/utils/format';
import { displayToKg, formatWeight, kgToDisplay } from '../../src/utils/units';

export default function WorkoutHistoryDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { tokens } = useTheme();
  const settings = useSettingsStore((s) => s.settings);
  const unit = settings.weight_unit;
  const showRir = settings.show_rir_column;

  const activeSession = useWorkoutStore((s) => s.session);
  const repeatPastWorkout = useWorkoutStore((s) => s.repeatPastWorkout);

  const [detail, setDetail] = useState<HydratedActiveWorkout | null>(null);
  const [loading, setLoading] = useState(true);
  const [workoutName, setWorkoutName] = useState('');
  const [workoutNotes, setWorkoutNotes] = useState('');

  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [repeatConflictOpen, setRepeatConflictOpen] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!id) return;
    try {
      const data = await workoutRepo.getHydratedActiveWorkout(id);
      setDetail(data);
      if (data) {
        setWorkoutName(data.workout.name);
        setWorkoutNotes(data.workout.notes);
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const supersetMap = useMemo(() => {
    const map = new Map<string, { color: string; label: string }>();
    if (!detail) return map;
    let idx = 0;
    for (const ex of detail.exercises) {
      if (ex.superset_group_id && !map.has(ex.superset_group_id)) {
        const color = tokens.supersetPalette[idx % tokens.supersetPalette.length];
        const letter = String.fromCharCode(65 + (idx % 26));
        map.set(ex.superset_group_id, { color, label: `Superset ${letter}` });
        idx++;
      }
    }
    return map;
  }, [detail, tokens.supersetPalette]);

  const summaryStats = useMemo(() => {
    if (!detail) return { workingSets: 0, totalVolumeKg: 0, prCount: 0 };
    let workingSets = 0;
    let totalVolumeKg = 0;
    let prCount = 0;
    for (const ex of detail.exercises) {
      for (const s of ex.sets) {
        if (s.set_type !== 'warmup') {
          workingSets++;
          totalVolumeKg += s.weight_kg * s.reps;
        }
        if (s.is_pr_weight || s.is_pr_1rm || s.is_pr_volume) {
          prCount++;
        }
      }
    }
    return { workingSets, totalVolumeKg, prCount };
  }, [detail]);

  const handleSaveMeta = async () => {
    if (!detail) return;
    const cleanName = workoutName.trim() || detail.workout.name;
    setWorkoutName(cleanName);
    await workoutRepo.updateWorkoutMeta(detail.workout.id, {
      name: cleanName,
      notes: workoutNotes,
    });
  };

  const handleUpdateSet = async (
    weId: string,
    setId: string,
    patch: Partial<{ weight_kg: number; reps: number; rir: number | null; set_type: SetType }>
  ) => {
    await workoutRepo.updateSet(setId, patch);
    setDetail((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        exercises: prev.exercises.map((ex) =>
          ex.id === weId
            ? {
                ...ex,
                sets: ex.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)),
              }
            : ex
        ),
      };
    });
  };

  const handleDeleteSet = async (weId: string, setId: string) => {
    await workoutRepo.deleteSetAndReindex(setId, weId);
    await loadDetail();
  };

  const handleAddSet = async (block: ActiveWorkoutExerciseBlock) => {
    Haptics.selectionAsync().catch(() => {});
    const lastSet = block.sets[block.sets.length - 1];
    const added = await workoutRepo.addCompletedSetToHistoryExercise(block.id, {
      weightKg: lastSet?.weight_kg ?? 0,
      reps: lastSet?.reps || 8,
      setType: 'normal',
    });
    setDetail((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        exercises: prev.exercises.map((ex) =>
          ex.id === block.id ? { ...ex, sets: [...ex.sets, added] } : ex
        ),
      };
    });
  };

  const handleConfirmDeleteWorkout = async () => {
    if (!detail) return;
    setDeleteConfirmOpen(false);
    await workoutRepo.softDeleteWorkout(detail.workout.id);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    router.back();
  };

  const executeRepeatWorkout = async () => {
    if (!detail) return;
    setRepeatConflictOpen(false);
    await repeatPastWorkout(detail.workout.id);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    router.replace('/workout/active');
  };

  const sessionDateText = useMemo(() => {
    if (!detail) return '';
    const ts = detail.workout.finished_at ?? detail.workout.started_at;
    const dt = new Date(ts);
    if (Number.isNaN(dt.getTime())) return ts;
    return dt.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }, [detail]);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: tokens.bg }]} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Header */}
        <View style={[styles.topBar, { borderBottomColor: tokens.border }]}>
          <Pressable
            onPress={() => router.back()}
            hitSlop={10}
            style={({ pressed }) => [
              styles.iconBtn,
              { backgroundColor: pressed ? tokens.surfacePressed : tokens.surfaceElevated },
            ]}
          >
            <ChevronLeft size={20} color={tokens.textPrimary} />
          </Pressable>

          <Text style={[styles.headerTitle, { color: tokens.textPrimary }]}>
            {STRINGS.history.detailTitle}
          </Text>

          <Pressable
            onPress={() => setDeleteConfirmOpen(true)}
            hitSlop={10}
            style={({ pressed }) => [
              styles.iconBtn,
              { backgroundColor: pressed ? tokens.surfacePressed : tokens.surfaceElevated },
            ]}
          >
            <Trash2 size={18} color={tokens.danger} />
          </Pressable>
        </View>

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={tokens.accent} />
          </View>
        ) : !detail ? (
          <View style={styles.center}>
            <Text style={{ color: tokens.textSecondary }}>Workout not found.</Text>
          </View>
        ) : (
          <>
            <ScrollView
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {/* Editable Workout Summary Card */}
              <View
                style={[
                  styles.heroCard,
                  { backgroundColor: tokens.surface, borderColor: tokens.border },
                ]}
              >
                <Text style={[styles.dateLabel, { color: tokens.textMuted }]}>
                  {sessionDateText}
                </Text>

                <TextInput
                  value={workoutName}
                  onChangeText={setWorkoutName}
                  onBlur={handleSaveMeta}
                  style={[styles.workoutTitleInput, { color: tokens.textPrimary }]}
                  placeholder="Workout Name"
                  placeholderTextColor={tokens.textMuted}
                />

                <TextInput
                  value={workoutNotes}
                  onChangeText={setWorkoutNotes}
                  onBlur={handleSaveMeta}
                  placeholder={STRINGS.activeWorkout.workoutNotesPlaceholder}
                  placeholderTextColor={tokens.textMuted}
                  multiline
                  style={[
                    styles.notesInput,
                    {
                      backgroundColor: tokens.surfaceElevated,
                      color: tokens.textPrimary,
                      borderColor: tokens.border,
                    },
                  ]}
                />

                <View style={styles.statsRow}>
                  <View style={[styles.statBox, { backgroundColor: tokens.surfaceElevated }]}>
                    <Clock size={14} color={tokens.accent} />
                    <NumericText style={[styles.statVal, { color: tokens.textPrimary }]}>
                      {formatTimerClock(detail.workout.duration_seconds)}
                    </NumericText>
                    <Text style={[styles.statLbl, { color: tokens.textMuted }]}>Duration</Text>
                  </View>

                  <View style={[styles.statBox, { backgroundColor: tokens.surfaceElevated }]}>
                    <Dumbbell size={14} color={tokens.accent} />
                    <NumericText style={[styles.statVal, { color: tokens.textPrimary }]}>
                      {summaryStats.workingSets}
                    </NumericText>
                    <Text style={[styles.statLbl, { color: tokens.textMuted }]}>Working Sets</Text>
                  </View>

                  <View style={[styles.statBox, { backgroundColor: tokens.surfaceElevated }]}>
                    <Award size={14} color={tokens.warning} />
                    <NumericText style={[styles.statVal, { color: tokens.textPrimary }]}>
                      {formatWeight(summaryStats.totalVolumeKg, unit)}
                    </NumericText>
                    <Text style={[styles.statLbl, { color: tokens.textMuted }]}>Volume</Text>
                  </View>
                </View>
              </View>

              {/* Editable Past Exercises & Sets */}
              <View style={styles.exerciseStack}>
                {detail.exercises.map((block) => {
                  const ss = block.superset_group_id
                    ? supersetMap.get(block.superset_group_id) ?? null
                    : null;
                  let workIdx = 0;

                  return (
                    <View
                      key={block.id}
                      style={[
                        styles.exCard,
                        {
                          backgroundColor: tokens.surface,
                          borderColor: ss?.color ?? tokens.border,
                        },
                      ]}
                    >
                      {ss ? <View style={[styles.ssBar, { backgroundColor: ss.color }]} /> : null}

                      <View style={styles.exInner}>
                        <View style={styles.exHeader}>
                          <View style={styles.flex}>
                            <Text style={[styles.exName, { color: tokens.textPrimary }]}>
                              {block.exercise_name}
                            </Text>
                            <Text style={[styles.exMeta, { color: tokens.textMuted }]}>
                              {block.muscle_group} • {block.equipment}
                            </Text>
                          </View>
                          {ss ? (
                            <View
                              style={[
                                styles.ssPill,
                                { backgroundColor: tokens.surfaceElevated, borderColor: ss.color },
                              ]}
                            >
                              <Text style={[styles.ssPillText, { color: ss.color }]}>
                                {ss.label}
                              </Text>
                            </View>
                          ) : null}
                        </View>

                        {/* Editable Session Note */}
                        <EditableSessionNoteInput
                          initialNote={block.session_note}
                          onSave={(note) => workoutRepo.updateSessionNote(block.id, note)}
                        />

                        {/* Set Table Header */}
                        <View style={styles.tableHeader}>
                          <Text style={[styles.colHdr, styles.colSet, { color: tokens.textMuted }]}>
                            Set
                          </Text>
                          <Text style={[styles.colHdr, styles.colFlex, { color: tokens.textMuted }]}>
                            {unit}
                          </Text>
                          <Text style={[styles.colHdr, styles.colFlex, { color: tokens.textMuted }]}>
                            Reps
                          </Text>
                          {showRir ? (
                            <Text
                              style={[styles.colHdr, styles.colRir, { color: tokens.textMuted }]}
                            >
                              RIR
                            </Text>
                          ) : null}
                        </View>

                        {block.sets.map((s) => {
                          const num = s.set_type === 'warmup' ? null : ++workIdx;
                          return (
                            <EditableHistorySetRow
                              key={s.id}
                              set={s}
                              workingNumber={num}
                              unit={unit}
                              showRir={showRir}
                              onUpdate={(patch) => handleUpdateSet(block.id, s.id, patch)}
                              onDelete={() => handleDeleteSet(block.id, s.id)}
                            />
                          );
                        })}

                        <Pressable
                          onPress={() => handleAddSet(block)}
                          style={({ pressed }) => [
                            styles.addSetBtn,
                            {
                              backgroundColor: pressed
                                ? tokens.surfacePressed
                                : tokens.surfaceElevated,
                            },
                          ]}
                        >
                          <Plus size={14} color={tokens.textSecondary} />
                          <Text style={[styles.addSetText, { color: tokens.textPrimary }]}>
                            {STRINGS.activeWorkout.addSet}
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  );
                })}
              </View>
            </ScrollView>

            {/* Bottom Sticky "Repeat as New Workout" CTA */}
            <View
              style={[
                styles.bottomFooter,
                { backgroundColor: tokens.bg, borderTopColor: tokens.border },
              ]}
            >
              <Button
                label={STRINGS.history.repeatAsNew}
                onPress={() => {
                  if (activeSession) {
                    setRepeatConflictOpen(true);
                  } else {
                    executeRepeatWorkout();
                  }
                }}
                icon={<RotateCcw size={17} color={tokens.accentText} strokeWidth={2.5} />}
                fullWidth
                size="lg"
              />
            </View>
          </>
        )}

        <ConfirmDialog
          visible={deleteConfirmOpen}
          title={STRINGS.history.deleteWorkoutTitle}
          message={STRINGS.history.deleteWorkoutBody}
          confirmLabel={STRINGS.common.delete}
          destructive
          onConfirm={handleConfirmDeleteWorkout}
          onCancel={() => setDeleteConfirmOpen(false)}
        />

        <ConfirmDialog
          visible={repeatConflictOpen}
          title={STRINGS.workoutHub.activeConflictTitle}
          message={STRINGS.workoutHub.activeConflictBody(activeSession?.workout.name ?? 'Workout')}
          confirmLabel={STRINGS.workoutHub.discardAndStartNew}
          destructive
          onConfirm={executeRepeatWorkout}
          onCancel={() => setRepeatConflictOpen(false)}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function EditableSessionNoteInput({
  initialNote,
  onSave,
}: {
  initialNote: string;
  onSave: (note: string) => void;
}) {
  const { tokens } = useTheme();
  const [note, setNote] = useState(initialNote);

  useEffect(() => {
    setNote(initialNote);
  }, [initialNote]);

  return (
    <TextInput
      value={note}
      onChangeText={setNote}
      onBlur={() => onSave(note.trim())}
      placeholder={STRINGS.activeWorkout.sessionNotePlaceholder}
      placeholderTextColor={tokens.textMuted}
      style={[
        styles.sessionNoteInput,
        {
          backgroundColor: tokens.surfaceElevated,
          color: tokens.textPrimary,
          borderColor: tokens.border,
        },
      ]}
    />
  );
}

function EditableHistorySetRow({
  set,
  workingNumber,
  unit,
  showRir,
  onUpdate,
  onDelete,
}: {
  set: WorkoutSet;
  workingNumber: number | null;
  unit: WeightUnit;
  showRir: boolean;
  onUpdate: (
    patch: Partial<{ weight_kg: number; reps: number; rir: number | null; set_type: SetType }>
  ) => void;
  onDelete: () => void;
}) {
  const { tokens } = useTheme();
  const [pickerOpen, setPickerOpen] = useState(false);

  const [wText, setWText] = useState(() => String(kgToDisplay(set.weight_kg, unit)));
  const [rText, setRText] = useState(() => String(set.reps));
  const [rirText, setRirText] = useState(() => (set.rir != null ? String(set.rir) : ''));

  useEffect(() => {
    setWText(String(kgToDisplay(set.weight_kg, unit)));
  }, [set.weight_kg, unit]);

  useEffect(() => {
    setRText(String(set.reps));
  }, [set.reps]);

  const badge = (() => {
    if (set.set_type === 'warmup') return { label: 'W', color: tokens.warning };
    if (set.set_type === 'drop') return { label: 'D', color: tokens.supersetPalette[1] };
    if (set.set_type === 'failure') return { label: 'F', color: tokens.danger };
    return { label: String(workingNumber ?? 1), color: tokens.accent };
  })();

  const hasPR = set.is_pr_weight || set.is_pr_1rm || set.is_pr_volume;

  return (
    <View style={styles.setRowWrap}>
      <View style={styles.setRow}>
        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            setPickerOpen(true);
          }}
          style={[
            styles.setBadge,
            { backgroundColor: tokens.surfaceElevated, borderColor: tokens.border },
          ]}
        >
          <NumericText style={[styles.setBadgeText, { color: badge.color }]}>
            {badge.label}
          </NumericText>
        </Pressable>

        <TextInput
          value={wText}
          onChangeText={(t) => setWText(t.replace(/[^0-9.]/g, ''))}
          onBlur={() => {
            const parsed = Math.max(0, Number(wText) || 0);
            onUpdate({ weight_kg: displayToKg(parsed, unit) });
          }}
          keyboardType="decimal-pad"
          selectTextOnFocus
          style={[
            styles.cellInput,
            {
              backgroundColor: tokens.surfaceElevated,
              color: tokens.textPrimary,
              borderColor: tokens.border,
            },
          ]}
        />

        <TextInput
          value={rText}
          onChangeText={(t) => setRText(t.replace(/[^0-9]/g, ''))}
          onBlur={() => {
            const parsed = Math.max(0, Math.floor(Number(rText) || 0));
            onUpdate({ reps: parsed });
          }}
          keyboardType="number-pad"
          selectTextOnFocus
          style={[
            styles.cellInput,
            {
              backgroundColor: tokens.surfaceElevated,
              color: tokens.textPrimary,
              borderColor: tokens.border,
            },
          ]}
        />

        {showRir ? (
          <TextInput
            value={rirText}
            onChangeText={(t) => setRirText(t.replace(/[^0-9]/g, ''))}
            onBlur={() => {
              const trimmed = rirText.trim();
              onUpdate({
                rir: trimmed === '' ? null : Math.max(0, Math.min(10, Math.floor(Number(trimmed)))),
              });
            }}
            placeholder="—"
            placeholderTextColor={tokens.textMuted}
            keyboardType="number-pad"
            selectTextOnFocus
            style={[
              styles.rirInput,
              {
                backgroundColor: tokens.surfaceElevated,
                color: tokens.textPrimary,
                borderColor: tokens.border,
              },
            ]}
          />
        ) : null}
      </View>

      {hasPR ? (
        <View style={styles.prBadgesLine}>
          {set.is_pr_weight ? (
            <Text style={[styles.prTag, { color: tokens.accent }]}>PR • Weight</Text>
          ) : null}
          {set.is_pr_1rm ? (
            <Text style={[styles.prTag, { color: tokens.accent }]}>PR • 1RM</Text>
          ) : null}
          {set.is_pr_volume ? (
            <Text style={[styles.prTag, { color: tokens.accent }]}>PR • Volume</Text>
          ) : null}
        </View>
      ) : null}

      <SetTypePickerSheet
        visible={pickerOpen}
        currentType={set.set_type}
        displayBadge={badge.label}
        onClose={() => setPickerOpen(false)}
        onSelectType={(type) => onUpdate({ set_type: type })}
        onDeleteSet={onDelete}
      />
    </View>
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
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  heroCard: {
    padding: 16,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 16,
  },
  dateLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 4,
  },
  workoutTitleInput: {
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: -0.4,
    paddingVertical: 4,
  },
  notesInput: {
    marginTop: 8,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13.5,
    borderWidth: StyleSheet.hairlineWidth,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
  },
  statBox: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 13,
    alignItems: 'center',
    gap: 3,
  },
  statVal: {
    fontSize: 14.5,
    fontWeight: '800',
  },
  statLbl: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  exerciseStack: {
    gap: 12,
  },
  exCard: {
    flexDirection: 'row',
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  ssBar: {
    width: 5,
  },
  exInner: {
    flex: 1,
    padding: 14,
  },
  exHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  exName: {
    fontSize: 16,
    fontWeight: '800',
  },
  exMeta: {
    fontSize: 12,
    marginTop: 2,
  },
  ssPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 7,
    borderWidth: StyleSheet.hairlineWidth,
  },
  ssPillText: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  sessionNoteInput: {
    marginTop: 10,
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 8,
    fontSize: 12.5,
    borderWidth: StyleSheet.hairlineWidth,
  },
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    marginBottom: 6,
  },
  colHdr: {
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    textAlign: 'center',
  },
  colSet: {
    width: 36,
  },
  colFlex: {
    flex: 1,
  },
  colRir: {
    width: 48,
  },
  setRowWrap: {
    marginBottom: 7,
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  setBadge: {
    width: 36,
    height: 38,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  setBadgeText: {
    fontSize: 13,
    fontWeight: '900',
  },
  cellInput: {
    flex: 1,
    height: 38,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    textAlign: 'center',
    fontSize: 14.5,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    paddingVertical: 0,
  },
  rirInput: {
    width: 48,
    height: 38,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    paddingVertical: 0,
  },
  prBadgesLine: {
    flexDirection: 'row',
    gap: 10,
    paddingLeft: 44,
    marginTop: 3,
  },
  prTag: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  addSetBtn: {
    marginTop: 6,
    height: 38,
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  addSetText: {
    fontSize: 13,
    fontWeight: '800',
  },
  bottomFooter: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
