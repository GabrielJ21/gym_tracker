import * as Haptics from 'expo-haptics';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Disc,
  FileText,
  Flame,
  Link2,
  Link2Off,
  MoreHorizontal,
  Pin,
  Plus,
  Repeat,
  Trash2,
} from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { STRINGS } from '../../constants/strings';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useWorkoutStore } from '../../store/useWorkoutStore';
import { useTheme } from '../../theme/ThemeContext';
import type { ActiveWorkoutExerciseBlock } from '../../types/models';
import { formatRepRange, formatRestDuration } from '../../utils/format';
import { ModalSheet } from '../ui/ModalSheet';
import { NumericText } from '../ui/NumericText';
import { WorkoutSetRow } from './WorkoutSetRow';

interface ActiveExerciseCardProps {
  block: ActiveWorkoutExerciseBlock;
  index: number;
  totalExercises: number;
  supersetColor: string | null;
  supersetLabel: string | null;
  onOpenPlateCalculator: (block: ActiveWorkoutExerciseBlock, initialWeightKg: number) => void;
  onOpenWarmupGenerator: (block: ActiveWorkoutExerciseBlock, workingWeightKg: number) => void;
  onOpenSwapPicker: (block: ActiveWorkoutExerciseBlock) => void;
  onOpenSupersetPicker: (block: ActiveWorkoutExerciseBlock) => void;
}

export function ActiveExerciseCard({
  block,
  index,
  totalExercises,
  supersetColor,
  supersetLabel,
  onOpenPlateCalculator,
  onOpenWarmupGenerator,
  onOpenSwapPicker,
  onOpenSupersetPicker,
}: ActiveExerciseCardProps) {
  const { tokens } = useTheme();
  const settings = useSettingsStore((s) => s.settings);
  const unit = settings.weight_unit;
  const showRir = settings.show_rir_column;

  const addSet = useWorkoutStore((s) => s.addSet);
  const updateSetValues = useWorkoutStore((s) => s.updateSetValues);
  const toggleSetComplete = useWorkoutStore((s) => s.toggleSetComplete);
  const changeSetType = useWorkoutStore((s) => s.changeSetType);
  const deleteSet = useWorkoutStore((s) => s.deleteSet);
  const updatePinnedNote = useWorkoutStore((s) => s.updatePinnedNote);
  const updateSessionNote = useWorkoutStore((s) => s.updateSessionNote);
  const moveExercise = useWorkoutStore((s) => s.moveExercise);
  const unlinkSuperset = useWorkoutStore((s) => s.unlinkSuperset);
  const removeExercise = useWorkoutStore((s) => s.removeExercise);

  const [menuOpen, setMenuOpen] = useState(false);
  const [editingPinned, setEditingPinned] = useState(false);
  const [pinnedDraft, setPinnedDraft] = useState(block.pinned_note);
  const [showSessionNote, setShowSessionNote] = useState(Boolean(block.session_note));
  const [sessionNoteDraft, setSessionNoteDraft] = useState(block.session_note);

  const supportsPlates =
    block.equipment === 'Barbell' ||
    block.equipment === 'EZ Bar' ||
    block.equipment === 'Machine';

  const effectiveRestSeconds =
    settings.default_rest_seconds <= 0
      ? 0
      : block.has_custom_rest
        ? block.rest_seconds
        : settings.default_rest_seconds;

  // Compute primary working weight hint (first working set's entered weight or ghost weight)
  const firstWorkingSet = block.sets.find((s) => s.set_type !== 'warmup');
  const firstGhostWorking = block.previousWorkingSets[0];
  const primaryWorkingWeightKg =
    firstWorkingSet && firstWorkingSet.weight_kg > 0
      ? firstWorkingSet.weight_kg
      : firstGhostWorking?.weight_kg ?? 60;

  const incrementText = unit === 'kg' ? '2.5 kg' : '5 lb';

  // Precompute working-set numbering & ghost matching so warm-up rows never shift working-set ghosts
  let workingCounter = 0;
  let warmupCounter = 0;
  let lastCompletedWorkingInSession: { weightKg: number; reps: number } | null = null;

  const rowDescriptors = block.sets.map((s) => {
    if (s.set_type === 'warmup') {
      const prevWarm = block.previousWarmupSets[warmupCounter] ?? null;
      warmupCounter++;
      return {
        set: s,
        workingSetNumber: null,
        previousWeightKg: prevWarm ? prevWarm.weight_kg : null,
        previousReps: prevWarm ? prevWarm.reps : null,
        ghostWeightKg: s.weight_kg > 0 ? s.weight_kg : prevWarm ? prevWarm.weight_kg : null,
        ghostReps: s.reps > 0 ? s.reps : prevWarm ? prevWarm.reps : null,
      };
    }

    const prevWork = block.previousWorkingSets[workingCounter] ?? null;
    workingCounter++;

    const ghostWeightKg = prevWork
      ? prevWork.weight_kg
      : lastCompletedWorkingInSession
        ? lastCompletedWorkingInSession.weightKg
        : null;

    const ghostReps = prevWork
      ? prevWork.reps
      : lastCompletedWorkingInSession
        ? lastCompletedWorkingInSession.reps
        : null;

    if (s.is_completed && s.reps > 0) {
      lastCompletedWorkingInSession = { weightKg: s.weight_kg, reps: s.reps };
    }

    return {
      set: s,
      workingSetNumber: workingCounter,
      previousWeightKg: prevWork ? prevWork.weight_kg : null,
      previousReps: prevWork ? prevWork.reps : null,
      ghostWeightKg,
      ghostReps,
    };
  });

  const handleSavePinnedNote = () => {
    setEditingPinned(false);
    const trimmed = pinnedDraft.trim();
    if (trimmed !== block.pinned_note) {
      updatePinnedNote(block.exercise_id, trimmed);
    }
  };

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: tokens.surface,
          borderColor: supersetColor ?? tokens.border,
        },
      ]}
    >
      {/* Colored Vertical Superset Connector Bar */}
      {supersetColor ? (
        <View style={[styles.supersetBar, { backgroundColor: supersetColor }]} />
      ) : null}

      <View style={styles.inner}>
        {/* Header Row: Title, Prescription & Quick Buttons */}
        <View style={styles.headerRow}>
          <View style={styles.titleCol}>
            {supersetColor && supersetLabel ? (
              <View style={styles.supersetBadgeRow}>
                <View
                  style={[
                    styles.supersetBadge,
                    { backgroundColor: tokens.surfaceElevated, borderColor: supersetColor },
                  ]}
                >
                  <View style={[styles.supersetDot, { backgroundColor: supersetColor }]} />
                  <Text style={[styles.supersetBadgeText, { color: supersetColor }]}>
                    {supersetLabel}
                  </Text>
                </View>
              </View>
            ) : null}

            <Text style={[styles.exerciseTitle, { color: tokens.textPrimary }]}>
              {block.exercise_name}
            </Text>

            <View style={styles.subMetaRow}>
              <Text style={[styles.subMetaText, { color: tokens.textMuted }]}>
                {block.muscle_group} • {block.equipment}
              </Text>
              {block.target_rep_min != null || block.target_rep_max != null ? (
                <>
                  <Text style={[styles.subMetaText, { color: tokens.textMuted }]}>•</Text>
                  <NumericText style={[styles.subMetaAccent, { color: tokens.textSecondary }]}>
                    Target {formatRepRange(block.target_rep_min, block.target_rep_max)}
                  </NumericText>
                </>
              ) : null}
              <Text style={[styles.subMetaText, { color: tokens.textMuted }]}>•</Text>
              <NumericText style={[styles.subMetaText, { color: tokens.textMuted }]}>
                {formatRestDuration(effectiveRestSeconds)}
              </NumericText>
            </View>
          </View>

          <View style={styles.headerActions}>
            {supportsPlates ? (
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  onOpenPlateCalculator(block, primaryWorkingWeightKg);
                }}
                hitSlop={8}
                style={({ pressed }) => [
                  styles.headerIconBtn,
                  { backgroundColor: pressed ? tokens.surfacePressed : tokens.surfaceElevated },
                ]}
              >
                <Disc size={17} color={tokens.accent} />
              </Pressable>
            ) : null}

            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setMenuOpen(true);
              }}
              hitSlop={8}
              style={({ pressed }) => [
                styles.headerIconBtn,
                { backgroundColor: pressed ? tokens.surfacePressed : tokens.surfaceElevated },
              ]}
            >
              <MoreHorizontal size={18} color={tokens.textSecondary} />
            </Pressable>
          </View>
        </View>

        {/* Double Progression Target-Hit Hint Chip */}
        {block.hitRepTargetLastTime ? (
          <View
            style={[
              styles.progressionChip,
              { backgroundColor: tokens.accentSoft, borderColor: tokens.accent },
            ]}
          >
            <ArrowUpRight size={14} color={tokens.accent} strokeWidth={2.6} />
            <NumericText style={[styles.progressionText, { color: tokens.accent }]}>
              {STRINGS.activeWorkout.doubleProgressionHint(incrementText)}
            </NumericText>
          </View>
        ) : null}

        {/* Pinned Note (Persistent Across All Workouts) */}
        {editingPinned ? (
          <View
            style={[
              styles.noteEditorWrap,
              { backgroundColor: tokens.surfaceElevated, borderColor: tokens.warning },
            ]}
          >
            <Pin size={13} color={tokens.warning} style={styles.noteIcon} />
            <TextInput
              value={pinnedDraft}
              onChangeText={setPinnedDraft}
              onBlur={handleSavePinnedNote}
              placeholder={STRINGS.activeWorkout.pinnedNotePlaceholder}
              placeholderTextColor={tokens.textMuted}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={handleSavePinnedNote}
              style={[styles.noteInput, { color: tokens.textPrimary }]}
            />
          </View>
        ) : block.pinned_note ? (
          <Pressable
            onPress={() => {
              setPinnedDraft(block.pinned_note);
              setEditingPinned(true);
            }}
            style={[styles.pinnedBanner, { backgroundColor: tokens.surfaceElevated }]}
          >
            <Pin size={12} color={tokens.warning} />
            <Text style={[styles.pinnedBannerText, { color: tokens.warning }]}>
              {block.pinned_note}
            </Text>
          </Pressable>
        ) : null}

        {/* Session Note (Specific Only to Today's Workout) */}
        {showSessionNote ? (
          <View
            style={[
              styles.noteEditorWrap,
              { backgroundColor: tokens.surfaceElevated, borderColor: tokens.border },
            ]}
          >
            <FileText size={13} color={tokens.textMuted} style={styles.noteIcon} />
            <TextInput
              value={sessionNoteDraft}
              onChangeText={(txt) => {
                setSessionNoteDraft(txt);
                updateSessionNote(block.id, txt);
              }}
              placeholder={STRINGS.activeWorkout.sessionNotePlaceholder}
              placeholderTextColor={tokens.textMuted}
              style={[styles.noteInput, { color: tokens.textPrimary }]}
            />
          </View>
        ) : null}

        {/* Set Table Column Headers */}
        <View style={styles.tableHeader}>
          <Text style={[styles.colHeader, styles.colSet, { color: tokens.textMuted }]}>
            {STRINGS.activeWorkout.colSet}
          </Text>
          <Text style={[styles.colHeader, styles.colPrev, { color: tokens.textMuted }]}>
            {STRINGS.activeWorkout.colPrevious}
          </Text>
          <Text style={[styles.colHeader, styles.colNum, { color: tokens.textMuted }]}>
            {unit}
          </Text>
          <Text style={[styles.colHeader, styles.colNum, { color: tokens.textMuted }]}>
            {STRINGS.activeWorkout.colReps}
          </Text>
          {showRir ? (
            <Text style={[styles.colHeader, styles.colRir, { color: tokens.textMuted }]}>
              {STRINGS.activeWorkout.colRir}
            </Text>
          ) : null}
          <View style={styles.colCheckSpacer} />
        </View>

        {/* Set Rows */}
        <View style={styles.setsList}>
          {rowDescriptors.map((desc) => (
            <WorkoutSetRow
              key={desc.set.id}
              set={desc.set}
              workingSetNumber={desc.workingSetNumber}
              previousWeightKg={desc.previousWeightKg}
              previousReps={desc.previousReps}
              ghostWeightKg={desc.ghostWeightKg}
              ghostReps={desc.ghostReps}
              fallbackTargetReps={block.target_rep_min}
              unit={unit}
              showRir={showRir}
              onUpdateValues={(patch) => updateSetValues(block.id, desc.set.id, patch)}
              onToggleComplete={(committed) =>
                toggleSetComplete(block.id, desc.set.id, committed)
              }
              onChangeSetType={(type) => changeSetType(block.id, desc.set.id, type)}
              onDeleteSet={() => deleteSet(block.id, desc.set.id)}
            />
          ))}
        </View>

        {/* Thumb-Friendly + Add Set Button */}
        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            addSet(block.id);
          }}
          style={({ pressed }) => [
            styles.addSetBtn,
            { backgroundColor: pressed ? tokens.surfacePressed : tokens.surfaceElevated },
          ]}
        >
          <Plus size={15} color={tokens.textSecondary} strokeWidth={2.6} />
          <Text style={[styles.addSetText, { color: tokens.textPrimary }]}>
            {STRINGS.activeWorkout.addSet}
          </Text>
        </Pressable>
      </View>

      {/* Exercise ••• Progressive Disclosure Action Menu */}
      <ModalSheet
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        title={block.exercise_name}
        subtitle={`${block.muscle_group} • ${block.equipment}`}
      >
        <View style={styles.menuList}>
          <ExerciseMenuRow
            icon={<Flame size={18} color={tokens.warning} />}
            label={STRINGS.activeWorkout.menuGenerateWarmups}
            color={tokens.textPrimary}
            onPress={() => {
              setMenuOpen(false);
              onOpenWarmupGenerator(block, primaryWorkingWeightKg);
            }}
          />

          <ExerciseMenuRow
            icon={<Disc size={18} color={tokens.accent} />}
            label={STRINGS.activeWorkout.menuPlateCalculator}
            color={tokens.textPrimary}
            onPress={() => {
              setMenuOpen(false);
              onOpenPlateCalculator(block, primaryWorkingWeightKg);
            }}
          />

          <ExerciseMenuRow
            icon={<Repeat size={18} color={tokens.accent} />}
            label={STRINGS.activeWorkout.menuSwapExercise}
            color={tokens.textPrimary}
            onPress={() => {
              setMenuOpen(false);
              onOpenSwapPicker(block);
            }}
          />

          {totalExercises > 1 ? (
            block.superset_group_id ? (
              <ExerciseMenuRow
                icon={<Link2Off size={18} color={tokens.textPrimary} />}
                label={STRINGS.activeWorkout.menuUnlinkSuperset}
                color={tokens.textPrimary}
                onPress={() => {
                  setMenuOpen(false);
                  unlinkSuperset(block.id);
                }}
              />
            ) : (
              <ExerciseMenuRow
                icon={<Link2 size={18} color={tokens.accent} />}
                label={STRINGS.activeWorkout.menuLinkSuperset}
                color={tokens.textPrimary}
                onPress={() => {
                  setMenuOpen(false);
                  onOpenSupersetPicker(block);
                }}
              />
            )
          ) : null}

          <ExerciseMenuRow
            icon={<Pin size={18} color={tokens.warning} />}
            label={STRINGS.activeWorkout.menuEditPinnedNote}
            color={tokens.textPrimary}
            onPress={() => {
              setMenuOpen(false);
              setPinnedDraft(block.pinned_note);
              setEditingPinned(true);
            }}
          />

          <ExerciseMenuRow
            icon={<FileText size={18} color={tokens.textSecondary} />}
            label={STRINGS.activeWorkout.menuToggleSessionNote}
            color={tokens.textPrimary}
            onPress={() => {
              setMenuOpen(false);
              setShowSessionNote(true);
            }}
          />

          {index > 0 ? (
            <ExerciseMenuRow
              icon={<ArrowUp size={18} color={tokens.textSecondary} />}
              label={STRINGS.activeWorkout.menuMoveUp}
              color={tokens.textPrimary}
              onPress={() => {
                setMenuOpen(false);
                moveExercise(index, 'up');
              }}
            />
          ) : null}

          {index < totalExercises - 1 ? (
            <ExerciseMenuRow
              icon={<ArrowDown size={18} color={tokens.textSecondary} />}
              label={STRINGS.activeWorkout.menuMoveDown}
              color={tokens.textPrimary}
              onPress={() => {
                setMenuOpen(false);
                moveExercise(index, 'down');
              }}
            />
          ) : null}

          <ExerciseMenuRow
            icon={<Trash2 size={18} color={tokens.danger} />}
            label={STRINGS.activeWorkout.menuRemoveExercise}
            color={tokens.danger}
            onPress={() => {
              setMenuOpen(false);
              removeExercise(block.id);
            }}
          />
        </View>
      </ModalSheet>
    </View>
  );
}

function ExerciseMenuRow({
  icon,
  label,
  color,
  onPress,
}: {
  icon: React.ReactNode;
  label: string;
  color: string;
  onPress: () => void;
}) {
  const { tokens } = useTheme();
  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onPress();
      }}
      style={({ pressed }) => [
        styles.menuRow,
        { backgroundColor: pressed ? tokens.surfacePressed : tokens.surfaceElevated },
      ]}
    >
      {icon}
      <Text style={[styles.menuRowText, { color }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  supersetBar: {
    width: 5,
  },
  inner: {
    flex: 1,
    padding: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  titleCol: {
    flex: 1,
  },
  supersetBadgeRow: {
    flexDirection: 'row',
    marginBottom: 5,
  },
  supersetBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 7,
    borderWidth: StyleSheet.hairlineWidth,
  },
  supersetDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  supersetBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  exerciseTitle: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  subMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 3,
  },
  subMetaText: {
    fontSize: 12,
    fontWeight: '600',
  },
  subMetaAccent: {
    fontSize: 12,
    fontWeight: '700',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  headerIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    marginTop: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  progressionText: {
    fontSize: 12,
    fontWeight: '800',
  },
  pinnedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 10,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 11,
  },
  pinnedBannerText: {
    fontSize: 12.5,
    fontWeight: '600',
    flex: 1,
  },
  noteEditorWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    paddingHorizontal: 11,
    borderRadius: 11,
    borderWidth: StyleSheet.hairlineWidth,
  },
  noteIcon: {
    marginRight: 7,
  },
  noteInput: {
    flex: 1,
    fontSize: 13,
    paddingVertical: 9,
  },
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
    marginBottom: 6,
    paddingHorizontal: 6,
    gap: 7,
  },
  colHeader: {
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    textAlign: 'center',
  },
  colSet: {
    width: 34,
  },
  colPrev: {
    flex: 1,
  },
  colNum: {
    width: 68,
  },
  colRir: {
    width: 44,
  },
  colCheckSpacer: {
    width: 40,
  },
  setsList: {
    marginTop: 2,
  },
  addSetBtn: {
    marginTop: 6,
    height: 40,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  addSetText: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  menuList: {
    padding: 16,
    gap: 8,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 15,
    height: 48,
    borderRadius: 13,
  },
  menuRowText: {
    fontSize: 14.5,
    fontWeight: '700',
  },
});
