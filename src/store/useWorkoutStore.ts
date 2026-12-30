import * as Haptics from 'expo-haptics';
import { create } from 'zustand';
import { generateId, nowIso } from '../db/repositories/base';
import { exerciseRepo } from '../db/repositories/exerciseRepo';
import { routineRepo } from '../db/repositories/routineRepo';
import { workoutRepo } from '../db/repositories/workoutRepo';
import {
  cancelRestEndNotification,
  scheduleRestEndNotification,
} from '../services/restTimerNotifications';
import type {
  ActiveWorkoutExerciseBlock,
  HistoricalPRBaseline,
  HydratedActiveWorkout,
  SetType,
  WorkoutSet,
} from '../types/models';
import { computeEpley1RM } from '../utils/format';
import { useSettingsStore } from './useSettingsStore';

export type PRKind = 'weight' | '1rm' | 'volume';

export interface RestTimerState {
  endTimestamp: number | null;
  totalDurationSeconds: number;
  notificationId: string | null;
  exerciseName: string | null;
  justCompletedAt: number | null;
}

function normalizeOrphanBlockSupersets(
  blocks: ActiveWorkoutExerciseBlock[]
): ActiveWorkoutExerciseBlock[] {
  const counts = new Map<string, number>();
  for (const b of blocks) {
    if (b.superset_group_id) {
      counts.set(b.superset_group_id, (counts.get(b.superset_group_id) ?? 0) + 1);
    }
  }
  return blocks.map((b, idx) => ({
    ...b,
    sort_order: idx,
    superset_group_id:
      b.superset_group_id && (counts.get(b.superset_group_id) ?? 0) >= 2
        ? b.superset_group_id
        : null,
  }));
}

/**
 * Re-evaluates Weight, Epley 1RM, and Single-Set Volume PR flags across all sets
 * of an exercise in the active session against historical all-time bests.
 * Warm-up sets are strictly excluded from PRs.
 */
function evaluateExercisePRFlags(
  sets: WorkoutSet[],
  historical: HistoricalPRBaseline
): {
  nextSets: WorkoutSet[];
  changedFlags: Array<{
    id: string;
    is_pr_weight: boolean;
    is_pr_1rm: boolean;
    is_pr_volume: boolean;
  }>;
} {
  let runningMaxWeight = historical.maxWeightKg;
  let runningMax1RM = historical.max1RM;
  let runningMaxVol = historical.maxSetVolume;

  const changedFlags: Array<{
    id: string;
    is_pr_weight: boolean;
    is_pr_1rm: boolean;
    is_pr_volume: boolean;
  }> = [];

  const nextSets = sets.map((s) => {
    let prWeight = false;
    let pr1RM = false;
    let prVol = false;

    if (s.is_completed && s.set_type !== 'warmup' && s.weight_kg > 0 && s.reps > 0) {
      if (s.weight_kg > runningMaxWeight + 1e-6) {
        prWeight = true;
        runningMaxWeight = s.weight_kg;
      }
      const e1rm = computeEpley1RM(s.weight_kg, s.reps);
      if (e1rm > runningMax1RM + 1e-6) {
        pr1RM = true;
        runningMax1RM = e1rm;
      }
      const vol = s.weight_kg * s.reps;
      if (vol > runningMaxVol + 1e-6) {
        prVol = true;
        runningMaxVol = vol;
      }
    }

    if (
      prWeight !== s.is_pr_weight ||
      pr1RM !== s.is_pr_1rm ||
      prVol !== s.is_pr_volume
    ) {
      changedFlags.push({
        id: s.id,
        is_pr_weight: prWeight,
        is_pr_1rm: pr1RM,
        is_pr_volume: prVol,
      });
    }

    return {
      ...s,
      is_pr_weight: prWeight,
      is_pr_1rm: pr1RM,
      is_pr_volume: prVol,
    };
  });

  return { nextSets, changedFlags };
}

interface ActiveWorkoutStoreState {
  session: HydratedActiveWorkout | null;
  isMinimized: boolean;
  pendingCrashResumePrompt: boolean;
  restTimer: RestTimerState;

  hydrateRecoveredWorkout: () => Promise<void>;
  acknowledgeResumePrompt: () => void;
  startNewWorkout: (options?: { routineId?: string | null; name?: string }) => Promise<void>;
  repeatPastWorkout: (sourceWorkoutId: string) => Promise<void>;
  resetStoreForRestore: () => Promise<void>;
  setMinimized: (minimized: boolean) => void;

  updateWorkoutName: (name: string) => Promise<void>;
  updateWorkoutNotes: (notes: string) => Promise<void>;

  addExercises: (exerciseIds: string[]) => Promise<void>;
  swapExerciseTodayOnly: (workoutExerciseId: string, newExerciseId: string) => Promise<void>;
  removeExercise: (workoutExerciseId: string) => Promise<void>;
  moveExercise: (index: number, direction: 'up' | 'down') => Promise<void>;
  linkSuperset: (sourceWeId: string, targetWeId: string) => Promise<void>;
  unlinkSuperset: (workoutExerciseId: string) => Promise<void>;

  updatePinnedNote: (exerciseId: string, pinnedNote: string) => Promise<void>;
  updateSessionNote: (workoutExerciseId: string, sessionNote: string) => Promise<void>;

  addSet: (workoutExerciseId: string) => Promise<void>;
  prependWarmupSets: (
    workoutExerciseId: string,
    warmups: Array<{ weightKg: number; reps: number }>
  ) => Promise<void>;
  updateSetValues: (
    workoutExerciseId: string,
    setId: string,
    patch: { weight_kg?: number; reps?: number; rir?: number | null }
  ) => Promise<void>;
  changeSetType: (
    workoutExerciseId: string,
    setId: string,
    setType: SetType
  ) => Promise<void>;
  deleteSet: (workoutExerciseId: string, setId: string) => Promise<void>;
  toggleSetComplete: (
    workoutExerciseId: string,
    setId: string,
    committedValues: { weight_kg: number; reps: number; rir: number | null }
  ) => Promise<{ completed: boolean; prs: PRKind[] }>;

  startRestTimer: (durationSeconds: number, exerciseName?: string | null) => Promise<void>;
  adjustRestTimer: (deltaSeconds: number) => Promise<void>;
  skipRestTimer: () => Promise<void>;
  rescheduleActiveRestNotification: () => Promise<void>;
  reconcileRestTimer: () => Promise<void>;

  hasTemplateChanges: () => Promise<boolean>;
  finishWorkout: (options?: {
    updateRoutineTemplate?: boolean;
    notes?: string;
  }) => Promise<void>;
  discardWorkout: () => Promise<void>;
}

const INITIAL_REST_TIMER: RestTimerState = {
  endTimestamp: null,
  totalDurationSeconds: 0,
  notificationId: null,
  exerciseName: null,
  justCompletedAt: null,
};

export const useWorkoutStore = create<ActiveWorkoutStoreState>((set, get) => ({
  session: null,
  isMinimized: false,
  pendingCrashResumePrompt: false,
  restTimer: INITIAL_REST_TIMER,

  hydrateRecoveredWorkout: async () => {
    const recovered = await workoutRepo.getHydratedActiveWorkout();
    if (recovered) {
      set({
        session: recovered,
        isMinimized: true,
        pendingCrashResumePrompt: true,
      });
    }
  },

  acknowledgeResumePrompt: () => {
    set({ pendingCrashResumePrompt: false, isMinimized: false });
  },

  startNewWorkout: async (options) => {
    const existing = get().session;
    if (existing) {
      await cancelRestEndNotification(get().restTimer.notificationId);
      await workoutRepo.softDeleteWorkout(existing.workout.id);
    }

    const fresh = await workoutRepo.startWorkout(options);
    set({
      session: fresh,
      isMinimized: false,
      pendingCrashResumePrompt: false,
      restTimer: INITIAL_REST_TIMER,
    });
  },

  repeatPastWorkout: async (sourceWorkoutId) => {
    const existing = get().session;
    if (existing) {
      await cancelRestEndNotification(get().restTimer.notificationId);
      await workoutRepo.softDeleteWorkout(existing.workout.id);
    }

    const fresh = await workoutRepo.repeatWorkoutAsNew(sourceWorkoutId);
    set({
      session: fresh,
      isMinimized: false,
      pendingCrashResumePrompt: false,
      restTimer: INITIAL_REST_TIMER,
    });
  },

  resetStoreForRestore: async () => {
    await cancelRestEndNotification(get().restTimer.notificationId);
    const recovered = await workoutRepo.getHydratedActiveWorkout();
    set({
      session: recovered,
      isMinimized: Boolean(recovered),
      pendingCrashResumePrompt: false,
      restTimer: INITIAL_REST_TIMER,
    });
  },

  setMinimized: (minimized) => set({ isMinimized: minimized }),

  updateWorkoutName: async (name) => {
    const cur = get().session;
    if (!cur) return;
    set({
      session: {
        ...cur,
        workout: { ...cur.workout, name },
      },
    });
    await workoutRepo.updateWorkoutMeta(cur.workout.id, { name });
  },

  updateWorkoutNotes: async (notes) => {
    const cur = get().session;
    if (!cur) return;
    set({
      session: {
        ...cur,
        workout: { ...cur.workout, notes },
      },
    });
    await workoutRepo.updateWorkoutMeta(cur.workout.id, { notes });
  },

  addExercises: async (exerciseIds) => {
    const cur = get().session;
    if (!cur || exerciseIds.length === 0) return;
    const addedBlocks = await workoutRepo.addExercisesToWorkout(cur.workout.id, exerciseIds, 3);
    const latest = get().session;
    if (!latest) return;
    set({
      session: {
        ...latest,
        exercises: [...latest.exercises, ...addedBlocks],
      },
    });
  },

  swapExerciseTodayOnly: async (workoutExerciseId, newExerciseId) => {
    const cur = get().session;
    if (!cur) return;
    const oldBlock = cur.exercises.find((e) => e.id === workoutExerciseId);
    const workingCount =
      oldBlock?.sets.filter((s) => s.set_type !== 'warmup').length || 3;

    const swapped = await workoutRepo.swapWorkoutExercise(
      cur.workout.id,
      workoutExerciseId,
      newExerciseId,
      workingCount
    );
    if (!swapped) return;

    const latest = get().session;
    if (!latest) return;
    set({
      session: {
        ...latest,
        exercises: latest.exercises.map((b) => (b.id === workoutExerciseId ? swapped : b)),
      },
    });
  },

  removeExercise: async (workoutExerciseId) => {
    const cur = get().session;
    if (!cur) return;
    const filtered = normalizeOrphanBlockSupersets(
      cur.exercises.filter((e) => e.id !== workoutExerciseId)
    );
    set({
      session: {
        ...cur,
        exercises: filtered,
      },
    });
    await workoutRepo.removeWorkoutExercise(workoutExerciseId);
    await workoutRepo.syncExerciseOrderAndSupersets(
      filtered.map((b) => ({
        id: b.id,
        sort_order: b.sort_order,
        superset_group_id: b.superset_group_id,
      }))
    );
  },

  moveExercise: async (index, direction) => {
    const cur = get().session;
    if (!cur) return;
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= cur.exercises.length) return;

    const reordered = [...cur.exercises];
    const tmp = reordered[targetIdx];
    reordered[targetIdx] = reordered[index];
    reordered[index] = tmp;

    const normalized = reordered.map((b, idx) => ({ ...b, sort_order: idx }));
    set({
      session: {
        ...cur,
        exercises: normalized,
      },
    });

    await workoutRepo.syncExerciseOrderAndSupersets(
      normalized.map((b) => ({
        id: b.id,
        sort_order: b.sort_order,
        superset_group_id: b.superset_group_id,
      }))
    );
  },

  linkSuperset: async (sourceWeId, targetWeId) => {
    const cur = get().session;
    if (!cur || sourceWeId === targetWeId) return;

    const src = cur.exercises.find((e) => e.id === sourceWeId);
    const tgt = cur.exercises.find((e) => e.id === targetWeId);
    if (!src || !tgt) return;

    const groupId = tgt.superset_group_id ?? src.superset_group_id ?? generateId();
    const list = cur.exercises.map((b) =>
      b.id === sourceWeId || b.id === targetWeId ? { ...b, superset_group_id: groupId } : b
    );

    const srcIdx = list.findIndex((b) => b.id === sourceWeId);
    const tgtIdx = list.findIndex((b) => b.id === targetWeId);
    if (Math.abs(srcIdx - tgtIdx) > 1) {
      const [moved] = list.splice(tgtIdx, 1);
      const nextSrcIdx = list.findIndex((b) => b.id === sourceWeId);
      list.splice(nextSrcIdx + 1, 0, moved);
    }

    const normalized = normalizeOrphanBlockSupersets(list);
    set({
      session: {
        ...cur,
        exercises: normalized,
      },
    });

    await workoutRepo.syncExerciseOrderAndSupersets(
      normalized.map((b) => ({
        id: b.id,
        sort_order: b.sort_order,
        superset_group_id: b.superset_group_id,
      }))
    );
  },

  unlinkSuperset: async (workoutExerciseId) => {
    const cur = get().session;
    if (!cur) return;
    const normalized = normalizeOrphanBlockSupersets(
      cur.exercises.map((b) =>
        b.id === workoutExerciseId ? { ...b, superset_group_id: null } : b
      )
    );
    set({
      session: {
        ...cur,
        exercises: normalized,
      },
    });
    await workoutRepo.syncExerciseOrderAndSupersets(
      normalized.map((b) => ({
        id: b.id,
        sort_order: b.sort_order,
        superset_group_id: b.superset_group_id,
      }))
    );
  },

  updatePinnedNote: async (exerciseId, pinnedNote) => {
    const cur = get().session;
    if (cur) {
      set({
        session: {
          ...cur,
          exercises: cur.exercises.map((b) =>
            b.exercise_id === exerciseId ? { ...b, pinned_note: pinnedNote } : b
          ),
        },
      });
    }
    await exerciseRepo.update(exerciseId, { pinned_note: pinnedNote });
  },

  updateSessionNote: async (workoutExerciseId, sessionNote) => {
    const cur = get().session;
    if (!cur) return;
    set({
      session: {
        ...cur,
        exercises: cur.exercises.map((b) =>
          b.id === workoutExerciseId ? { ...b, session_note: sessionNote } : b
        ),
      },
    });
    await workoutRepo.updateSessionNote(workoutExerciseId, sessionNote);
  },

  addSet: async (workoutExerciseId) => {
    const cur = get().session;
    if (!cur) return;
    const block = cur.exercises.find((b) => b.id === workoutExerciseId);
    if (!block) return;

    const newSet = await workoutRepo.addSetToExercise(workoutExerciseId, block.sets.length, {
      setType: 'normal',
      weightKg: 0,
      reps: 0,
    });

    const latest = get().session;
    if (!latest) return;
    set({
      session: {
        ...latest,
        exercises: latest.exercises.map((b) =>
          b.id === workoutExerciseId ? { ...b, sets: [...b.sets, newSet] } : b
        ),
      },
    });
  },

  prependWarmupSets: async (workoutExerciseId, warmups) => {
    const cur = get().session;
    if (!cur || warmups.length === 0) return;

    const refreshedSets = await workoutRepo.prependWarmupSets(workoutExerciseId, warmups);
    const latest = get().session;
    if (!latest) return;
    set({
      session: {
        ...latest,
        exercises: latest.exercises.map((b) =>
          b.id === workoutExerciseId ? { ...b, sets: refreshedSets } : b
        ),
      },
    });
  },

  updateSetValues: async (workoutExerciseId, setId, patch) => {
    const cur = get().session;
    if (!cur) return;
    const block = cur.exercises.find((b) => b.id === workoutExerciseId);
    if (!block) return;

    const rawUpdated = block.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s));
    const { nextSets, changedFlags } = evaluateExercisePRFlags(rawUpdated, block.historicalPRs);

    set({
      session: {
        ...cur,
        exercises: cur.exercises.map((b) =>
          b.id === workoutExerciseId ? { ...b, sets: nextSets } : b
        ),
      },
    });

    await workoutRepo.updateSet(setId, patch);
    if (changedFlags.length > 0) {
      await workoutRepo.syncExerciseSetsPRFlags(changedFlags);
    }
  },

  changeSetType: async (workoutExerciseId, setId, setType) => {
    const cur = get().session;
    if (!cur) return;
    const block = cur.exercises.find((b) => b.id === workoutExerciseId);
    if (!block) return;

    const rawUpdated = block.sets.map((s) =>
      s.id === setId ? { ...s, set_type: setType } : s
    );
    const { nextSets, changedFlags } = evaluateExercisePRFlags(rawUpdated, block.historicalPRs);

    set({
      session: {
        ...cur,
        exercises: cur.exercises.map((b) =>
          b.id === workoutExerciseId ? { ...b, sets: nextSets } : b
        ),
      },
    });

    await workoutRepo.updateSet(setId, { set_type: setType });
    if (changedFlags.length > 0) {
      await workoutRepo.syncExerciseSetsPRFlags(changedFlags);
    }
  },

  deleteSet: async (workoutExerciseId, setId) => {
    const cur = get().session;
    if (!cur) return;
    const block = cur.exercises.find((b) => b.id === workoutExerciseId);
    if (!block) return;

    const remaining = block.sets
      .filter((s) => s.id !== setId)
      .map((s, idx) => ({ ...s, set_order: idx }));

    const { nextSets, changedFlags } = evaluateExercisePRFlags(remaining, block.historicalPRs);

    set({
      session: {
        ...cur,
        exercises: cur.exercises.map((b) =>
          b.id === workoutExerciseId ? { ...b, sets: nextSets } : b
        ),
      },
    });

    await workoutRepo.deleteSetAndReindex(setId, workoutExerciseId);
    if (changedFlags.length > 0) {
      await workoutRepo.syncExerciseSetsPRFlags(changedFlags);
    }
  },

  toggleSetComplete: async (workoutExerciseId, setId, committedValues) => {
    const cur = get().session;
    if (!cur) return { completed: false, prs: [] };
    const block = cur.exercises.find((b) => b.id === workoutExerciseId);
    if (!block) return { completed: false, prs: [] };
    const existingSet = block.sets.find((s) => s.id === setId);
    if (!existingSet) return { completed: false, prs: [] };

    const willComplete = !existingSet.is_completed;
    const completedAt = willComplete ? nowIso() : null;

    const updatedRawSets = block.sets.map((s) =>
      s.id === setId
        ? {
            ...s,
            weight_kg: committedValues.weight_kg,
            reps: committedValues.reps,
            rir: committedValues.rir,
            is_completed: willComplete,
            completed_at: completedAt,
          }
        : s
    );

    const { nextSets, changedFlags } = evaluateExercisePRFlags(
      updatedRawSets,
      block.historicalPRs
    );
    const updatedTarget = nextSets.find((s) => s.id === setId)!;

    const prs: PRKind[] = [];
    if (willComplete) {
      if (updatedTarget.is_pr_weight) prs.push('weight');
      if (updatedTarget.is_pr_1rm) prs.push('1rm');
      if (updatedTarget.is_pr_volume) prs.push('volume');
    }

    set({
      session: {
        ...cur,
        exercises: cur.exercises.map((b) =>
          b.id === workoutExerciseId ? { ...b, sets: nextSets } : b
        ),
      },
    });

    const currentSettings = useSettingsStore.getState().settings;
    if (currentSettings.timer_haptics_enabled) {
      if (willComplete) {
        if (prs.length > 0) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        } else {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
        }
      } else {
        Haptics.selectionAsync().catch(() => {});
      }
    }

    await workoutRepo.updateSet(setId, {
      weight_kg: committedValues.weight_kg,
      reps: committedValues.reps,
      rir: committedValues.rir,
      is_completed: willComplete,
      completed_at: completedAt,
      is_pr_weight: updatedTarget.is_pr_weight,
      is_pr_1rm: updatedTarget.is_pr_1rm,
      is_pr_volume: updatedTarget.is_pr_volume,
    });

    const otherFlagChanges = changedFlags.filter((f) => f.id !== setId);
    if (otherFlagChanges.length > 0) {
      await workoutRepo.syncExerciseSetsPRFlags(otherFlagChanges);
    }

    const effectiveRestSeconds =
      currentSettings.default_rest_seconds <= 0
        ? 0
        : block.has_custom_rest
          ? block.rest_seconds
          : currentSettings.default_rest_seconds;

    if (willComplete && effectiveRestSeconds > 0) {
      await get().startRestTimer(effectiveRestSeconds, block.exercise_name);
    }

    return { completed: willComplete, prs };
  },

  startRestTimer: async (durationSeconds, exerciseName = null) => {
    const prevNotif = get().restTimer.notificationId;
    if (prevNotif) {
      cancelRestEndNotification(prevNotif).catch(() => {});
    }

    if (durationSeconds <= 0) {
      set({ restTimer: INITIAL_REST_TIMER });
      return;
    }

    const endTimestamp = Date.now() + durationSeconds * 1000;
    set({
      restTimer: {
        endTimestamp,
        totalDurationSeconds: durationSeconds,
        notificationId: null,
        exerciseName,
        justCompletedAt: null,
      },
    });

    const notifId = await scheduleRestEndNotification({ endTimestamp, exerciseName });
    // Guard against race if timer was skipped/changed while scheduling
    if (get().restTimer.endTimestamp === endTimestamp) {
      set((state) => ({
        restTimer: {
          ...state.restTimer,
          notificationId: notifId,
        },
      }));
    } else if (notifId) {
      cancelRestEndNotification(notifId).catch(() => {});
    }
  },

  adjustRestTimer: async (deltaSeconds) => {
    const current = get().restTimer;
    if (!current.endTimestamp) return;

    if (useSettingsStore.getState().settings.timer_haptics_enabled) {
      Haptics.selectionAsync().catch(() => {});
    }

    if (current.notificationId) {
      cancelRestEndNotification(current.notificationId).catch(() => {});
    }

    const nextEnd = current.endTimestamp + deltaSeconds * 1000;
    if (nextEnd <= Date.now() + 300) {
      set({ restTimer: INITIAL_REST_TIMER });
      return;
    }

    const remainingSeconds = Math.ceil((nextEnd - Date.now()) / 1000);
    const nextTotal = Math.max(
      remainingSeconds,
      Math.max(15, current.totalDurationSeconds + deltaSeconds)
    );

    set({
      restTimer: {
        ...current,
        endTimestamp: nextEnd,
        totalDurationSeconds: nextTotal,
        notificationId: null,
      },
    });

    const notifId = await scheduleRestEndNotification({
      endTimestamp: nextEnd,
      exerciseName: current.exerciseName,
    });

    if (get().restTimer.endTimestamp === nextEnd) {
      set((state) => ({
        restTimer: {
          ...state.restTimer,
          notificationId: notifId,
        },
      }));
    } else if (notifId) {
      cancelRestEndNotification(notifId).catch(() => {});
    }
  },

  skipRestTimer: async () => {
    const current = get().restTimer;
    if (useSettingsStore.getState().settings.timer_haptics_enabled) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    if (current.notificationId) {
      cancelRestEndNotification(current.notificationId).catch(() => {});
    }
    set({ restTimer: INITIAL_REST_TIMER });
  },

  rescheduleActiveRestNotification: async () => {
    const current = get().restTimer;
    if (!current.endTimestamp || current.endTimestamp <= Date.now() + 800) {
      return;
    }
    if (current.notificationId) {
      await cancelRestEndNotification(current.notificationId);
    }
    const targetEnd = current.endTimestamp;
    const notifId = await scheduleRestEndNotification({
      endTimestamp: targetEnd,
      exerciseName: current.exerciseName,
    });
    if (get().restTimer.endTimestamp === targetEnd) {
      set((state) => ({
        restTimer: {
          ...state.restTimer,
          notificationId: notifId,
        },
      }));
    } else if (notifId) {
      cancelRestEndNotification(notifId).catch(() => {});
    }
  },

  reconcileRestTimer: async () => {
    const current = get().restTimer;
    if (!current.endTimestamp) {
      if (current.justCompletedAt && Date.now() - current.justCompletedAt > 2600) {
        set({ restTimer: INITIAL_REST_TIMER });
      }
      return;
    }

    if (Date.now() >= current.endTimestamp) {
      const { timer_haptics_enabled: hapticsOn, timer_sound_enabled: soundOn } =
        useSettingsStore.getState().settings;
      if (hapticsOn) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
      if (current.notificationId && !soundOn) {
        cancelRestEndNotification(current.notificationId).catch(() => {});
      }
      set({
        restTimer: {
          endTimestamp: null,
          totalDurationSeconds: 0,
          notificationId: null,
          exerciseName: current.exerciseName,
          justCompletedAt: Date.now(),
        },
      });
    }
  },

  hasTemplateChanges: async () => {
    const cur = get().session;
    if (!cur || !cur.workout.routine_id) return false;

    const routine = await routineRepo.getByIdWithExercises(cur.workout.routine_id);
    if (!routine) return false;

    const performedExercises = cur.exercises.filter((b) =>
      b.sets.some((s) => s.is_completed)
    );
    if (performedExercises.length !== routine.exercises.length) return true;

    for (let i = 0; i < performedExercises.length; i++) {
      const perf = performedExercises[i];
      const orig = routine.exercises[i];
      if (perf.exercise_id !== orig.exercise_id) return true;
      const completedWorkingCount = perf.sets.filter(
        (s) => s.is_completed && s.set_type !== 'warmup'
      ).length;
      if (completedWorkingCount > 0 && completedWorkingCount !== orig.target_sets) {
        return true;
      }
    }

    return false;
  },

  finishWorkout: async (options) => {
    const cur = get().session;
    if (!cur) return;

    await cancelRestEndNotification(get().restTimer.notificationId);

    const startedMs = new Date(cur.workout.started_at).getTime();
    const durationSeconds = Math.max(
      1,
      Math.floor((Date.now() - (Number.isNaN(startedMs) ? Date.now() : startedMs)) / 1000)
    );

    if (options?.updateRoutineTemplate && cur.workout.routine_id) {
      const existingRoutine = await routineRepo.getByIdWithExercises(cur.workout.routine_id);
      if (existingRoutine) {
        const performedBlocks = cur.exercises.filter((b) =>
          b.sets.some((s) => s.is_completed)
        );
        if (performedBlocks.length > 0) {
          await routineRepo.saveRoutine({
            id: existingRoutine.id,
            name: existingRoutine.name,
            description: existingRoutine.description,
            color_accent: existingRoutine.color_accent,
            exercises: performedBlocks.map((b) => {
              const workingCount = b.sets.filter(
                (s) => s.is_completed && s.set_type !== 'warmup'
              ).length;
              return {
                exercise_id: b.exercise_id,
                superset_group_id: b.superset_group_id,
                target_sets: Math.max(1, workingCount || 1),
                target_rep_min: b.target_rep_min,
                target_rep_max: b.target_rep_max,
                rest_seconds: b.rest_seconds,
              };
            }),
          });
        }
      }
    }

    await workoutRepo.finishWorkout(cur.workout.id, {
      durationSeconds,
      notes: options?.notes,
    });

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});

    set({
      session: null,
      isMinimized: false,
      pendingCrashResumePrompt: false,
      restTimer: INITIAL_REST_TIMER,
    });
  },

  discardWorkout: async () => {
    const cur = get().session;
    await cancelRestEndNotification(get().restTimer.notificationId);
    if (cur) {
      await workoutRepo.softDeleteWorkout(cur.workout.id);
    }
    set({
      session: null,
      isMinimized: false,
      pendingCrashResumePrompt: false,
      restTimer: INITIAL_REST_TIMER,
    });
  },
}));
