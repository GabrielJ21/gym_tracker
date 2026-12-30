import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { ChevronDown, Disc, Dumbbell, Link2, Plus, Trash2 } from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import {
  AppState,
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
import { SingleExercisePickerModal } from '../../src/components/exercises/SingleExercisePickerModal';
import { Button } from '../../src/components/ui/Button';
import { ConfirmDialog } from '../../src/components/ui/ConfirmDialog';
import { ModalSheet } from '../../src/components/ui/ModalSheet';
import { NumericText } from '../../src/components/ui/NumericText';
import { ActiveExerciseCard } from '../../src/components/workout/ActiveExerciseCard';
import { PlateCalculatorSheet } from '../../src/components/workout/PlateCalculatorSheet';
import { RestTimerFloatingPill } from '../../src/components/workout/RestTimerFloatingPill';
import { WarmupGeneratorSheet } from '../../src/components/workout/WarmupGeneratorSheet';
import { WorkoutFinishModal } from '../../src/components/workout/WorkoutFinishModal';
import { STRINGS } from '../../src/constants/strings';
import { useSettingsStore } from '../../src/store/useSettingsStore';
import { useWorkoutStore } from '../../src/store/useWorkoutStore';
import { useTheme } from '../../src/theme/ThemeContext';
import type { ActiveWorkoutExerciseBlock } from '../../src/types/models';
import { formatTimerClock } from '../../src/utils/format';
import { formatWeight } from '../../src/utils/units';

export default function ActiveWorkoutScreen() {
  const { tokens } = useTheme();
  const unit = useSettingsStore((s) => s.settings.weight_unit);

  const session = useWorkoutStore((s) => s.session);
  const setMinimized = useWorkoutStore((s) => s.setMinimized);
  const addExercises = useWorkoutStore((s) => s.addExercises);
  const swapExerciseTodayOnly = useWorkoutStore((s) => s.swapExerciseTodayOnly);
  const linkSuperset = useWorkoutStore((s) => s.linkSuperset);
  const prependWarmupSets = useWorkoutStore((s) => s.prependWarmupSets);
  const updateSetValues = useWorkoutStore((s) => s.updateSetValues);
  const updateWorkoutNotes = useWorkoutStore((s) => s.updateWorkoutNotes);
  const hasTemplateChanges = useWorkoutStore((s) => s.hasTemplateChanges);
  const finishWorkout = useWorkoutStore((s) => s.finishWorkout);
  const discardWorkout = useWorkoutStore((s) => s.discardWorkout);

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [notesDraft, setNotesDraft] = useState<string>(session?.workout.notes ?? '');

  // Modals & sheets state
  const [addPickerOpen, setAddPickerOpen] = useState(false);
  const [swapTargetBlock, setSwapTargetBlock] = useState<ActiveWorkoutExerciseBlock | null>(null);
  const [supersetSourceBlock, setSupersetSourceBlock] =
    useState<ActiveWorkoutExerciseBlock | null>(null);
  const [plateCalcContext, setPlateCalcContext] = useState<{
    block: ActiveWorkoutExerciseBlock | null;
    initialWeightKg: number;
  } | null>(null);
  const [warmupContext, setWarmupContext] = useState<{
    block: ActiveWorkoutExerciseBlock;
    workingWeightKg: number;
  } | null>(null);

  const [discardDialogOpen, setDiscardDialogOpen] = useState(false);
  const [noSetsDialogOpen, setNoSetsDialogOpen] = useState(false);
  const [finishModalOpen, setFinishModalOpen] = useState(false);
  const [canOfferTemplateUpdate, setCanOfferTemplateUpdate] = useState(false);
  const [finishing, setFinishing] = useState(false);

  // Sync workout notes when session loads
  useEffect(() => {
    if (session) {
      setNotesDraft(session.workout.notes);
    }
  }, [session?.workout.id]);

  // Elapsed workout clock recomputed from started_at timestamp on tick & foreground
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') setNowMs(Date.now());
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!session) return;
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [session?.workout.id]);

  // Map superset group IDs to palette colors & labels (Superset A, B...)
  const supersetMap = useMemo(() => {
    const map = new Map<string, { color: string; label: string }>();
    if (!session) return map;
    let counter = 0;
    for (const ex of session.exercises) {
      if (ex.superset_group_id && !map.has(ex.superset_group_id)) {
        const color = tokens.supersetPalette[counter % tokens.supersetPalette.length];
        const letter = String.fromCharCode(65 + (counter % 26));
        map.set(ex.superset_group_id, {
          color,
          label: `${STRINGS.routineEditor.supersetBadge} ${letter}`,
        });
        counter++;
      }
    }
    return map;
  }, [session?.exercises, tokens.supersetPalette]);

  if (!session) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: tokens.bg }]}>
        <View style={styles.emptyFallback}>
          <Text style={[styles.emptyTitle, { color: tokens.textPrimary }]}>
            No Active Workout
          </Text>
          <Button label="Back to Workout Hub" onPress={() => router.back()} />
        </View>
      </SafeAreaView>
    );
  }

  const startedMs = new Date(session.workout.started_at).getTime();
  const elapsedSec = Math.max(
    0,
    Math.floor((nowMs - (Number.isNaN(startedMs) ? nowMs : startedMs)) / 1000)
  );

  let completedWorkingSets = 0;
  let totalCompletedSets = 0;
  let liveVolumeKg = 0;
  let hasTodayOnlySwap = false;

  for (const block of session.exercises) {
    if (block.swappedTodayOnly) hasTodayOnlySwap = true;
    for (const s of block.sets) {
      if (s.is_completed) {
        totalCompletedSets++;
        if (s.set_type !== 'warmup') {
          completedWorkingSets++;
          liveVolumeKg += s.weight_kg * s.reps;
        }
      }
    }
  }

  const handleMinimize = () => {
    Haptics.selectionAsync().catch(() => {});
    setMinimized(true);
    router.back();
  };

  const handlePressFinish = async () => {
    if (totalCompletedSets === 0) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      setNoSetsDialogOpen(true);
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    const changed = await hasTemplateChanges();
    setCanOfferTemplateUpdate(changed && !hasTodayOnlySwap);
    setFinishModalOpen(true);
  };

  const handleConfirmFinish = async (updateTemplate: boolean) => {
    setFinishing(true);
    try {
      await finishWorkout({
        updateRoutineTemplate: updateTemplate,
        notes: notesDraft.trim(),
      });
      setFinishModalOpen(false);
      router.back();
    } finally {
      setFinishing(false);
    }
  };

  const handleConfirmDiscard = async () => {
    setDiscardDialogOpen(false);
    await discardWorkout();
    router.back();
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: tokens.bg }]} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Top Sticky Header: Minimize | Live Clock & Stats | Plate Icon | Finish */}
        <View style={[styles.topBar, { borderBottomColor: tokens.border }]}>
          <Pressable
            onPress={handleMinimize}
            hitSlop={10}
            style={({ pressed }) => [
              styles.iconCircle,
              { backgroundColor: pressed ? tokens.surfacePressed : tokens.surfaceElevated },
            ]}
          >
            <ChevronDown size={21} color={tokens.textPrimary} />
          </Pressable>

          <View style={styles.headerCenter}>
            <Text style={[styles.workoutTitle, { color: tokens.textPrimary }]} numberOfLines={1}>
              {session.workout.name}
            </Text>
            <View style={styles.liveSubRow}>
              <View style={[styles.pulseDot, { backgroundColor: tokens.accent }]} />
              <NumericText style={[styles.liveClockText, { color: tokens.accent }]}>
                {formatTimerClock(elapsedSec)}
              </NumericText>
              <Text style={[styles.liveSep, { color: tokens.textMuted }]}>•</Text>
              <NumericText style={[styles.liveMetaText, { color: tokens.textSecondary }]}>
                {completedWorkingSets} {STRINGS.common.sets}
              </NumericText>
              <Text style={[styles.liveSep, { color: tokens.textMuted }]}>•</Text>
              <NumericText style={[styles.liveMetaText, { color: tokens.textSecondary }]}>
                {formatWeight(liveVolumeKg, unit)}
              </NumericText>
            </View>
          </View>

          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setPlateCalcContext({ block: null, initialWeightKg: 60 });
            }}
            hitSlop={8}
            style={({ pressed }) => [
              styles.iconCircleSmall,
              { backgroundColor: pressed ? tokens.surfacePressed : tokens.surfaceElevated },
            ]}
          >
            <Disc size={17} color={tokens.textSecondary} />
          </Pressable>

          <Pressable
            onPress={handlePressFinish}
            style={({ pressed }) => [
              styles.finishBtn,
              {
                backgroundColor: tokens.accent,
                opacity: pressed ? 0.86 : 1,
              },
            ]}
          >
            <Text style={[styles.finishBtnText, { color: tokens.accentText }]}>
              {STRINGS.activeWorkout.finishButton}
            </Text>
          </Pressable>
        </View>

        {/* Scrollable Active Workout Canvas */}
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Optional Session-Level Notes */}
          <TextInput
            value={notesDraft}
            onChangeText={(txt) => {
              setNotesDraft(txt);
              updateWorkoutNotes(txt);
            }}
            placeholder={STRINGS.activeWorkout.workoutNotesPlaceholder}
            placeholderTextColor={tokens.textMuted}
            style={[
              styles.workoutNoteInput,
              {
                backgroundColor: tokens.surface,
                color: tokens.textPrimary,
                borderColor: tokens.border,
              },
            ]}
          />

          {/* Exercise Cards or Empty Workout Prompt */}
          {session.exercises.length === 0 ? (
            <View
              style={[
                styles.emptySessionCard,
                { backgroundColor: tokens.surface, borderColor: tokens.border },
              ]}
            >
              <View style={[styles.emptyIconWrap, { backgroundColor: tokens.accentSoft }]}>
                <Dumbbell size={26} color={tokens.accent} />
              </View>
              <Text style={[styles.emptyTitle, { color: tokens.textPrimary }]}>
                {STRINGS.activeWorkout.emptySessionTitle}
              </Text>
              <Text style={[styles.emptySub, { color: tokens.textSecondary }]}>
                {STRINGS.activeWorkout.emptySessionSubtitle}
              </Text>
            </View>
          ) : (
            <View style={styles.exerciseStack}>
              {session.exercises.map((block, idx) => {
                const ss = block.superset_group_id
                  ? supersetMap.get(block.superset_group_id) ?? null
                  : null;
                return (
                  <ActiveExerciseCard
                    key={block.id}
                    block={block}
                    index={idx}
                    totalExercises={session.exercises.length}
                    supersetColor={ss?.color ?? null}
                    supersetLabel={ss?.label ?? null}
                    onOpenPlateCalculator={(targetBlock, weightKg) =>
                      setPlateCalcContext({ block: targetBlock, initialWeightKg: weightKg })
                    }
                    onOpenWarmupGenerator={(targetBlock, workingWeightKg) =>
                      setWarmupContext({ block: targetBlock, workingWeightKg })
                    }
                    onOpenSwapPicker={(targetBlock) => setSwapTargetBlock(targetBlock)}
                    onOpenSupersetPicker={(targetBlock) => setSupersetSourceBlock(targetBlock)}
                  />
                );
              })}
            </View>
          )}

          {/* Thumb-First Primary Bottom Actions */}
          <View style={styles.bottomActionsStack}>
            <Button
              label={STRINGS.activeWorkout.addExercise}
              onPress={() => setAddPickerOpen(true)}
              variant="soft"
              size="lg"
              fullWidth
              icon={<Plus size={18} color={tokens.accent} strokeWidth={2.8} />}
            />

            <Pressable
              onPress={() => setDiscardDialogOpen(true)}
              style={({ pressed }) => [
                styles.discardBtn,
                { backgroundColor: pressed ? tokens.surfacePressed : 'transparent' },
              ]}
            >
              <Trash2 size={15} color={tokens.danger} />
              <Text style={[styles.discardBtnText, { color: tokens.danger }]}>
                {STRINGS.activeWorkout.discardWorkout}
              </Text>
            </Pressable>
          </View>
        </ScrollView>

        {/* Floating Native Rest Timer Pill */}
        <View pointerEvents="box-none" style={styles.floatingTimerWrap}>
          <RestTimerFloatingPill />
        </View>

        {/* Add Exercises Modal */}
        <ExercisePickerModal
          visible={addPickerOpen}
          onClose={() => setAddPickerOpen(false)}
          onConfirmSelection={(picked) => addExercises(picked.map((e) => e.id))}
        />

        {/* Quick Swap (Today Only) Modal */}
        <SingleExercisePickerModal
          visible={Boolean(swapTargetBlock)}
          onClose={() => setSwapTargetBlock(null)}
          onPickExercise={(picked) => {
            if (swapTargetBlock) {
              swapExerciseTodayOnly(swapTargetBlock.id, picked.id);
            }
          }}
        />

        {/* Active Session Superset Link Modal */}
        <ModalSheet
          visible={Boolean(supersetSourceBlock)}
          onClose={() => setSupersetSourceBlock(null)}
          title={STRINGS.routineEditor.linkSupersetModalTitle}
          subtitle={
            supersetSourceBlock
              ? `Pair "${supersetSourceBlock.exercise_name}" with another exercise`
              : STRINGS.routineEditor.linkSupersetModalSubtitle
          }
        >
          <ScrollView contentContainerStyle={styles.supersetCandidateList}>
            {session.exercises
              .filter((ex) => ex.id !== supersetSourceBlock?.id)
              .map((candidate) => {
                const orderIdx = session.exercises.findIndex((x) => x.id === candidate.id);
                return (
                  <Pressable
                    key={candidate.id}
                    onPress={() => {
                      if (!supersetSourceBlock) return;
                      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
                        () => {}
                      );
                      linkSuperset(supersetSourceBlock.id, candidate.id);
                      setSupersetSourceBlock(null);
                    }}
                    style={({ pressed }) => [
                      styles.supersetCandidateRow,
                      {
                        backgroundColor: pressed
                          ? tokens.surfacePressed
                          : tokens.surfaceElevated,
                        borderColor: tokens.border,
                      },
                    ]}
                  >
                    <View style={[styles.candidateNum, { backgroundColor: tokens.surface }]}>
                      <NumericText
                        style={[styles.candidateNumText, { color: tokens.textSecondary }]}
                      >
                        {orderIdx + 1}
                      </NumericText>
                    </View>
                    <View style={styles.flex}>
                      <Text
                        style={[styles.candidateName, { color: tokens.textPrimary }]}
                        numberOfLines={1}
                      >
                        {candidate.exercise_name}
                      </Text>
                      <Text style={[styles.candidateMeta, { color: tokens.textMuted }]}>
                        {candidate.muscle_group} • {candidate.equipment}
                      </Text>
                    </View>
                    <Link2 size={17} color={tokens.accent} />
                  </Pressable>
                );
              })}
          </ScrollView>
        </ModalSheet>

        {/* Integrated Visual Plate Calculator Sheet */}
        <PlateCalculatorSheet
          visible={Boolean(plateCalcContext)}
          initialWeightKg={plateCalcContext?.initialWeightKg ?? 60}
          onClose={() => setPlateCalcContext(null)}
          onApplyWeightKg={
            plateCalcContext?.block
              ? (appliedKg) => {
                  const blk = plateCalcContext.block!;
                  const targetSet =
                    blk.sets.find((s) => !s.is_completed && s.set_type !== 'warmup') ??
                    blk.sets.find((s) => !s.is_completed) ??
                    blk.sets[0];
                  if (targetSet) {
                    updateSetValues(blk.id, targetSet.id, { weight_kg: appliedKg });
                  }
                }
              : undefined
          }
        />

        {/* Smart Warm-up Set Generator Sheet */}
        <WarmupGeneratorSheet
          visible={Boolean(warmupContext)}
          exerciseName={warmupContext?.block.exercise_name ?? ''}
          equipment={warmupContext?.block.equipment ?? 'Barbell'}
          initialWorkingWeightKg={warmupContext?.workingWeightKg ?? 60}
          onClose={() => setWarmupContext(null)}
          onInsertWarmups={(warmups) => {
            if (warmupContext) {
              prependWarmupSets(warmupContext.block.id, warmups);
            }
          }}
        />

        {/* Celebratory Workout Finish Summary Modal */}
        <WorkoutFinishModal
          visible={finishModalOpen}
          session={session}
          canOfferRoutineUpdate={canOfferTemplateUpdate}
          hasTodayOnlySwap={hasTodayOnlySwap}
          saving={finishing}
          onClose={() => setFinishModalOpen(false)}
          onConfirmFinish={handleConfirmFinish}
        />

        {/* Discard Confirmation */}
        <ConfirmDialog
          visible={discardDialogOpen}
          title={STRINGS.activeWorkout.discardConfirmTitle}
          message={STRINGS.activeWorkout.discardConfirmBody}
          confirmLabel={STRINGS.workoutHub.discardAction}
          destructive
          onConfirm={handleConfirmDiscard}
          onCancel={() => setDiscardDialogOpen(false)}
        />

        {/* Zero Completed Sets Guard */}
        <ConfirmDialog
          visible={noSetsDialogOpen}
          title={STRINGS.activeWorkout.noCompletedSetsTitle}
          message={STRINGS.activeWorkout.noCompletedSetsBody}
          confirmLabel="Got It"
          hideCancel
          onConfirm={() => setNoSetsDialogOpen(false)}
          onCancel={() => setNoSetsDialogOpen(false)}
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
  emptyFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    padding: 24,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 9,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircleSmall: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    flex: 1,
  },
  workoutTitle: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  liveSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  pulseDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  liveClockText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  liveSep: {
    fontSize: 11,
  },
  liveMetaText: {
    fontSize: 12,
    fontWeight: '600',
  },
  finishBtn: {
    height: 38,
    paddingHorizontal: 16,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  finishBtnText: {
    fontSize: 14,
    fontWeight: '900',
  },
  scrollContent: {
    padding: 15,
    paddingBottom: 130,
  },
  workoutNoteInput: {
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 13.5,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 14,
  },
  emptySessionCard: {
    padding: 26,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    marginBottom: 14,
  },
  emptyIconWrap: {
    width: 54,
    height: 54,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 4,
  },
  emptySub: {
    fontSize: 13.5,
    textAlign: 'center',
  },
  exerciseStack: {
    gap: 14,
  },
  bottomActionsStack: {
    marginTop: 18,
    gap: 12,
    alignItems: 'center',
  },
  discardBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 12,
  },
  discardBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  floatingTimerWrap: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 12,
  },
  supersetCandidateList: {
    padding: 16,
    gap: 8,
  },
  supersetCandidateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 13,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  candidateNum: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  candidateNumText: {
    fontSize: 12,
    fontWeight: '800',
  },
  candidateName: {
    fontSize: 15,
    fontWeight: '700',
  },
  candidateMeta: {
    fontSize: 12,
    marginTop: 2,
  },
});
