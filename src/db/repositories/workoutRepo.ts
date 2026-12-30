import { STRINGS } from '../../constants/strings';
import type {
  ActiveWorkoutExerciseBlock,
  CompletedWorkoutSummary,
  Equipment,
  HistoricalPRBaseline,
  HydratedActiveWorkout,
  MuscleGroup,
  SetType,
  SyncStatus,
  Workout,
  WorkoutExercise,
  WorkoutSet,
} from '../../types/models';
import { computeEpley1RM } from '../../utils/format';
import { getDatabase } from '../database';
import { createSyncMetadata, generateId, nowIso, safeJsonParse } from './base';
import { routineRepo } from './routineRepo';
import { settingsRepo } from './settingsRepo';

interface WorkoutRow {
  id: string;
  routine_id: string | null;
  name: string;
  started_at: string;
  finished_at: string | null;
  duration_seconds: number;
  notes: string;
  is_completed: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  sync_status: SyncStatus;
}

interface JoinedWorkoutExerciseRow {
  id: string;
  workout_id: string;
  exercise_id: string;
  sort_order: number;
  superset_group_id: string | null;
  session_note: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  sync_status: SyncStatus;
  exercise_name: string;
  muscle_group: MuscleGroup;
  secondary_muscles: string;
  equipment: Equipment;
  pinned_note: string;
  is_custom: number;
  default_rest_seconds: number;
  ex_created_at: string;
  ex_updated_at: string;
  ex_target_rep_min: number | null;
  ex_target_rep_max: number | null;
}

interface WorkoutSetRow {
  id: string;
  workout_exercise_id: string;
  set_order: number;
  set_type: SetType;
  weight_kg: number;
  reps: number;
  rir: number | null;
  is_completed: number;
  completed_at: string | null;
  is_pr_weight: number;
  is_pr_1rm: number;
  is_pr_volume: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  sync_status: SyncStatus;
}

function mapWorkoutRow(row: WorkoutRow): Workout {
  return {
    id: row.id,
    routine_id: row.routine_id,
    name: row.name,
    started_at: row.started_at,
    finished_at: row.finished_at,
    duration_seconds: row.duration_seconds,
    notes: row.notes ?? '',
    is_completed: row.is_completed === 1,
    created_at: row.created_at,
    updated_at: row.updated_at,
    deleted_at: row.deleted_at,
    sync_status: row.sync_status,
  };
}

function mapWorkoutSetRow(row: WorkoutSetRow): WorkoutSet {
  return {
    id: row.id,
    workout_exercise_id: row.workout_exercise_id,
    set_order: row.set_order,
    set_type: row.set_type,
    weight_kg: row.weight_kg,
    reps: row.reps,
    rir: row.rir,
    is_completed: row.is_completed === 1,
    completed_at: row.completed_at,
    is_pr_weight: row.is_pr_weight === 1,
    is_pr_1rm: row.is_pr_1rm === 1,
    is_pr_volume: row.is_pr_volume === 1,
    created_at: row.created_at,
    updated_at: row.updated_at,
    deleted_at: row.deleted_at,
    sync_status: row.sync_status,
  };
}

export const workoutRepo = {
  async getActiveWorkout(): Promise<Workout | null> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<WorkoutRow>(
      `SELECT * FROM workouts
       WHERE is_completed = 0 AND deleted_at IS NULL
       ORDER BY started_at DESC
       LIMIT 1`
    );
    return row ? mapWorkoutRow(row) : null;
  },

  async getHydratedActiveWorkout(explicitWorkoutId?: string): Promise<HydratedActiveWorkout | null> {
    const db = await getDatabase();
    const workoutRow = explicitWorkoutId
      ? await db.getFirstAsync<WorkoutRow>(
          'SELECT * FROM workouts WHERE id = ? AND deleted_at IS NULL',
          [explicitWorkoutId]
        )
      : await db.getFirstAsync<WorkoutRow>(
          `SELECT * FROM workouts
           WHERE is_completed = 0 AND deleted_at IS NULL
           ORDER BY started_at DESC
           LIMIT 1`
        );

    if (!workoutRow) return null;
    const workout = mapWorkoutRow(workoutRow);
    const appSettings = await settingsRepo.getSettings();

    // Optional routine prescriptions (rest_seconds, target_rep_min, target_rep_max)
    const routinePrescriptionByExercise = new Map<
      string,
      { rest_seconds: number | null; target_rep_min: number | null; target_rep_max: number | null }
    >();

    if (workout.routine_id) {
      const routine = await routineRepo.getByIdWithExercises(workout.routine_id);
      if (routine) {
        for (const re of routine.exercises) {
          if (!routinePrescriptionByExercise.has(re.exercise_id)) {
            routinePrescriptionByExercise.set(re.exercise_id, {
              rest_seconds: re.rest_seconds,
              target_rep_min: re.target_rep_min,
              target_rep_max: re.target_rep_max,
            });
          }
        }
      }
    }

    const weRows = await db.getAllAsync<JoinedWorkoutExerciseRow>(
      `SELECT we.*,
              e.name AS exercise_name,
              e.muscle_group,
              e.secondary_muscles,
              e.equipment,
              e.pinned_note,
              e.is_custom,
              e.default_rest_seconds,
              e.created_at AS ex_created_at,
              e.updated_at AS ex_updated_at,
              e.target_rep_min AS ex_target_rep_min,
              e.target_rep_max AS ex_target_rep_max
       FROM workout_exercises we
       INNER JOIN exercises e ON e.id = we.exercise_id
       WHERE we.workout_id = ? AND we.deleted_at IS NULL
       ORDER BY we.sort_order ASC`,
      [workout.id]
    );

    const setRows = await db.getAllAsync<WorkoutSetRow>(
      `SELECT ws.*
       FROM workout_sets ws
       INNER JOIN workout_exercises we ON we.id = ws.workout_exercise_id
       WHERE we.workout_id = ?
         AND we.deleted_at IS NULL
         AND ws.deleted_at IS NULL
       ORDER BY ws.set_order ASC`,
      [workout.id]
    );

    const setsByWeId = new Map<string, WorkoutSet[]>();
    for (const sr of setRows) {
      const mapped = mapWorkoutSetRow(sr);
      const bucket = setsByWeId.get(sr.workout_exercise_id);
      if (bucket) {
        bucket.push(mapped);
      } else {
        setsByWeId.set(sr.workout_exercise_id, [mapped]);
      }
    }

    const blocks: ActiveWorkoutExerciseBlock[] = [];
    for (const row of weRows) {
      const rx = routinePrescriptionByExercise.get(row.exercise_id);
      const hasCustomRest =
        rx?.rest_seconds != null ||
        row.is_custom === 1 ||
        row.ex_updated_at !== row.ex_created_at;
      const restSeconds =
        rx?.rest_seconds ??
        (hasCustomRest ? row.default_rest_seconds : appSettings.default_rest_seconds);
      const targetRepMin = rx?.target_rep_min ?? row.ex_target_rep_min;
      const targetRepMax = rx?.target_rep_max ?? row.ex_target_rep_max;

      const prevSets = await this.getLastCompletedSetsForExercise(row.exercise_id, workout.id);
      const prevWorking = prevSets.filter((s) => s.set_type !== 'warmup' && s.is_completed);
      const prevWarmup = prevSets.filter((s) => s.set_type === 'warmup' && s.is_completed);
      const historicalPRs = await this.getHistoricalPRsForExercise(row.exercise_id, workout.id);

      const hitRepTargetLastTime =
        targetRepMax != null &&
        prevWorking.length > 0 &&
        prevWorking.every((s) => s.reps >= targetRepMax);

      blocks.push({
        id: row.id,
        workout_id: row.workout_id,
        exercise_id: row.exercise_id,
        sort_order: row.sort_order,
        superset_group_id: row.superset_group_id,
        session_note: row.session_note ?? '',
        created_at: row.created_at,
        updated_at: row.updated_at,
        deleted_at: row.deleted_at,
        sync_status: row.sync_status,
        exercise_name: row.exercise_name,
        muscle_group: row.muscle_group,
        secondary_muscles: safeJsonParse<MuscleGroup[]>(row.secondary_muscles, []),
        equipment: row.equipment,
        pinned_note: row.pinned_note ?? '',
        rest_seconds: restSeconds,
        has_custom_rest: hasCustomRest,
        target_rep_min: targetRepMin,
        target_rep_max: targetRepMax,
        sets: setsByWeId.get(row.id) ?? [],
        previousWorkingSets: prevWorking,
        previousWarmupSets: prevWarmup,
        historicalPRs,
        hitRepTargetLastTime,
      });
    }

    return { workout, exercises: blocks };
  },

  async startWorkout(options?: {
    routineId?: string | null;
    name?: string;
  }): Promise<HydratedActiveWorkout> {
    const db = await getDatabase();
    const workoutMeta = createSyncMetadata();
    const startedAt = workoutMeta.created_at;

    const routine =
      options?.routineId ? await routineRepo.getByIdWithExercises(options.routineId) : null;

    const workoutName =
      options?.name?.trim() ||
      routine?.name ||
      STRINGS.activeWorkout.defaultEmptyName;

    await db.withTransactionAsync(async () => {
      await db.runAsync(
        `INSERT INTO workouts (
          id, routine_id, name, started_at, finished_at, duration_seconds,
          notes, is_completed, created_at, updated_at, deleted_at, sync_status
        ) VALUES (?, ?, ?, ?, NULL, 0, '', 0, ?, ?, NULL, 'dirty')`,
        [
          workoutMeta.id,
          routine?.id ?? null,
          workoutName,
          startedAt,
          workoutMeta.created_at,
          workoutMeta.updated_at,
        ]
      );

      if (routine && routine.exercises.length > 0) {
        const supersetRemap = new Map<string, string>();

        for (let idx = 0; idx < routine.exercises.length; idx++) {
          const re = routine.exercises[idx];
          const weMeta = createSyncMetadata();

          let mappedSuperset: string | null = null;
          if (re.superset_group_id) {
            const existing = supersetRemap.get(re.superset_group_id);
            if (existing) {
              mappedSuperset = existing;
            } else {
              const fresh = generateId();
              supersetRemap.set(re.superset_group_id, fresh);
              mappedSuperset = fresh;
            }
          }

          await db.runAsync(
            `INSERT INTO workout_exercises (
              id, workout_id, exercise_id, sort_order, superset_group_id,
              session_note, created_at, updated_at, deleted_at, sync_status
            ) VALUES (?, ?, ?, ?, ?, '', ?, ?, NULL, 'dirty')`,
            [
              weMeta.id,
              workoutMeta.id,
              re.exercise_id,
              idx,
              mappedSuperset,
              weMeta.created_at,
              weMeta.updated_at,
            ]
          );

          const count = Math.max(1, re.target_sets);
          for (let sIdx = 0; sIdx < count; sIdx++) {
            const setMeta = createSyncMetadata();
            await db.runAsync(
              `INSERT INTO workout_sets (
                id, workout_exercise_id, set_order, set_type, weight_kg, reps, rir,
                is_completed, completed_at, is_pr_weight, is_pr_1rm, is_pr_volume,
                created_at, updated_at, deleted_at, sync_status
              ) VALUES (?, ?, ?, 'normal', 0, 0, NULL, 0, NULL, 0, 0, 0, ?, ?, NULL, 'dirty')`,
              [setMeta.id, weMeta.id, sIdx, setMeta.created_at, setMeta.updated_at]
            );
          }
        }
      }
    });

    const hydrated = await this.getHydratedActiveWorkout(workoutMeta.id);
    if (!hydrated) {
      throw new Error('Failed to hydrate newly started workout.');
    }
    return hydrated;
  },

  async updateWorkoutMeta(
    workoutId: string,
    patch: { name?: string; notes?: string }
  ): Promise<void> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<WorkoutRow>(
      'SELECT * FROM workouts WHERE id = ? AND deleted_at IS NULL',
      [workoutId]
    );
    if (!row) return;
    const nextName = patch.name !== undefined ? patch.name : row.name;
    const nextNotes = patch.notes !== undefined ? patch.notes : row.notes;
    await db.runAsync(
      `UPDATE workouts
       SET name = ?, notes = ?, updated_at = ?, sync_status = 'dirty'
       WHERE id = ?`,
      [nextName, nextNotes, nowIso(), workoutId]
    );
  },

  async addExercisesToWorkout(
    workoutId: string,
    exerciseIds: string[],
    defaultSetsCount = 3
  ): Promise<ActiveWorkoutExerciseBlock[]> {
    const db = await getDatabase();
    const maxOrderRow = await db.getFirstAsync<{ max_order: number | null }>(
      'SELECT MAX(sort_order) AS max_order FROM workout_exercises WHERE workout_id = ? AND deleted_at IS NULL',
      [workoutId]
    );
    let nextOrder = (maxOrderRow?.max_order ?? -1) + 1;
    const insertedWeIds: string[] = [];

    await db.withTransactionAsync(async () => {
      for (const exerciseId of exerciseIds) {
        const weMeta = createSyncMetadata();
        insertedWeIds.push(weMeta.id);

        await db.runAsync(
          `INSERT INTO workout_exercises (
            id, workout_id, exercise_id, sort_order, superset_group_id,
            session_note, created_at, updated_at, deleted_at, sync_status
          ) VALUES (?, ?, ?, ?, NULL, '', ?, ?, NULL, 'dirty')`,
          [
            weMeta.id,
            workoutId,
            exerciseId,
            nextOrder++,
            weMeta.created_at,
            weMeta.updated_at,
          ]
        );

        for (let sIdx = 0; sIdx < defaultSetsCount; sIdx++) {
          const setMeta = createSyncMetadata();
          await db.runAsync(
            `INSERT INTO workout_sets (
              id, workout_exercise_id, set_order, set_type, weight_kg, reps, rir,
              is_completed, completed_at, is_pr_weight, is_pr_1rm, is_pr_volume,
              created_at, updated_at, deleted_at, sync_status
            ) VALUES (?, ?, ?, 'normal', 0, 0, NULL, 0, NULL, 0, 0, 0, ?, ?, NULL, 'dirty')`,
            [setMeta.id, weMeta.id, sIdx, setMeta.created_at, setMeta.updated_at]
          );
        }
      }
    });

    const hydrated = await this.getHydratedActiveWorkout(workoutId);
    if (!hydrated) return [];
    const idSet = new Set(insertedWeIds);
    return hydrated.exercises.filter((b) => idSet.has(b.id));
  },

  async swapWorkoutExercise(
    workoutId: string,
    workoutExerciseId: string,
    newExerciseId: string,
    desiredSetCount = 3
  ): Promise<ActiveWorkoutExerciseBlock | null> {
    const db = await getDatabase();
    const ts = nowIso();

    await db.withTransactionAsync(async () => {
      // Tombstone old sets on the swapped exercise
      await db.runAsync(
        `UPDATE workout_sets
         SET deleted_at = ?, updated_at = ?, sync_status = 'dirty'
         WHERE workout_exercise_id = ? AND deleted_at IS NULL`,
        [ts, ts, workoutExerciseId]
      );

      // Update workout_exercises to point to new exercise (does NOT alter saved routine)
      await db.runAsync(
        `UPDATE workout_exercises
         SET exercise_id = ?, session_note = '', updated_at = ?, sync_status = 'dirty'
         WHERE id = ?`,
        [newExerciseId, ts, workoutExerciseId]
      );

      // Create fresh blank sets for the replacement exercise
      const count = Math.max(1, desiredSetCount);
      for (let i = 0; i < count; i++) {
        const setMeta = createSyncMetadata();
        await db.runAsync(
          `INSERT INTO workout_sets (
            id, workout_exercise_id, set_order, set_type, weight_kg, reps, rir,
            is_completed, completed_at, is_pr_weight, is_pr_1rm, is_pr_volume,
            created_at, updated_at, deleted_at, sync_status
          ) VALUES (?, ?, ?, 'normal', 0, 0, NULL, 0, NULL, 0, 0, 0, ?, ?, NULL, 'dirty')`,
          [setMeta.id, workoutExerciseId, i, setMeta.created_at, setMeta.updated_at]
        );
      }
    });

    const hydrated = await this.getHydratedActiveWorkout(workoutId);
    const block = hydrated?.exercises.find((e) => e.id === workoutExerciseId) ?? null;
    return block ? { ...block, swappedTodayOnly: true } : null;
  },

  async removeWorkoutExercise(workoutExerciseId: string): Promise<void> {
    const db = await getDatabase();
    const ts = nowIso();
    await db.withTransactionAsync(async () => {
      await db.runAsync(
        `UPDATE workout_sets
         SET deleted_at = ?, updated_at = ?, sync_status = 'dirty'
         WHERE workout_exercise_id = ? AND deleted_at IS NULL`,
        [ts, ts, workoutExerciseId]
      );
      await db.runAsync(
        `UPDATE workout_exercises
         SET deleted_at = ?, updated_at = ?, sync_status = 'dirty'
         WHERE id = ?`,
        [ts, ts, workoutExerciseId]
      );
    });
  },

  async syncExerciseOrderAndSupersets(
    updates: Array<{ id: string; sort_order: number; superset_group_id: string | null }>
  ): Promise<void> {
    const db = await getDatabase();
    const ts = nowIso();
    await db.withTransactionAsync(async () => {
      for (const u of updates) {
        await db.runAsync(
          `UPDATE workout_exercises
           SET sort_order = ?, superset_group_id = ?, updated_at = ?, sync_status = 'dirty'
           WHERE id = ?`,
          [u.sort_order, u.superset_group_id, ts, u.id]
        );
      }
    });
  },

  async updateSessionNote(workoutExerciseId: string, sessionNote: string): Promise<void> {
    const db = await getDatabase();
    await db.runAsync(
      `UPDATE workout_exercises
       SET session_note = ?, updated_at = ?, sync_status = 'dirty'
       WHERE id = ?`,
      [sessionNote, nowIso(), workoutExerciseId]
    );
  },

  async addSetToExercise(
    workoutExerciseId: string,
    setOrder: number,
    defaults?: { setType?: SetType; weightKg?: number; reps?: number }
  ): Promise<WorkoutSet> {
    const db = await getDatabase();
    const meta = createSyncMetadata();
    const setType = defaults?.setType ?? 'normal';
    const weightKg = defaults?.weightKg ?? 0;
    const reps = defaults?.reps ?? 0;

    await db.runAsync(
      `INSERT INTO workout_sets (
        id, workout_exercise_id, set_order, set_type, weight_kg, reps, rir,
        is_completed, completed_at, is_pr_weight, is_pr_1rm, is_pr_volume,
        created_at, updated_at, deleted_at, sync_status
      ) VALUES (?, ?, ?, ?, ?, ?, NULL, 0, NULL, 0, 0, 0, ?, ?, NULL, 'dirty')`,
      [meta.id, workoutExerciseId, setOrder, setType, weightKg, reps, meta.created_at, meta.updated_at]
    );

    return {
      ...meta,
      workout_exercise_id: workoutExerciseId,
      set_order: setOrder,
      set_type: setType,
      weight_kg: weightKg,
      reps,
      rir: null,
      is_completed: false,
      completed_at: null,
      is_pr_weight: false,
      is_pr_1rm: false,
      is_pr_volume: false,
    };
  },

  async prependWarmupSets(
    workoutExerciseId: string,
    warmups: Array<{ weightKg: number; reps: number }>
  ): Promise<WorkoutSet[]> {
    const db = await getDatabase();
    const ts = nowIso();

    const existingRows = await db.getAllAsync<WorkoutSetRow>(
      `SELECT * FROM workout_sets
       WHERE workout_exercise_id = ? AND deleted_at IS NULL
       ORDER BY set_order ASC`,
      [workoutExerciseId]
    );

    const createdSets: WorkoutSet[] = [];

    await db.withTransactionAsync(async () => {
      for (let i = 0; i < warmups.length; i++) {
        const meta = createSyncMetadata();
        const w = warmups[i];
        await db.runAsync(
          `INSERT INTO workout_sets (
            id, workout_exercise_id, set_order, set_type, weight_kg, reps, rir,
            is_completed, completed_at, is_pr_weight, is_pr_1rm, is_pr_volume,
            created_at, updated_at, deleted_at, sync_status
          ) VALUES (?, ?, ?, 'warmup', ?, ?, NULL, 0, NULL, 0, 0, 0, ?, ?, NULL, 'dirty')`,
          [meta.id, workoutExerciseId, i, w.weightKg, w.reps, meta.created_at, meta.updated_at]
        );
        createdSets.push({
          ...meta,
          workout_exercise_id: workoutExerciseId,
          set_order: i,
          set_type: 'warmup',
          weight_kg: w.weightKg,
          reps: w.reps,
          rir: null,
          is_completed: false,
          completed_at: null,
          is_pr_weight: false,
          is_pr_1rm: false,
          is_pr_volume: false,
        });
      }

      const offset = warmups.length;
      for (let idx = 0; idx < existingRows.length; idx++) {
        await db.runAsync(
          `UPDATE workout_sets
           SET set_order = ?, updated_at = ?, sync_status = 'dirty'
           WHERE id = ?`,
          [offset + idx, ts, existingRows[idx].id]
        );
      }
    });

    const refreshed = await db.getAllAsync<WorkoutSetRow>(
      `SELECT * FROM workout_sets
       WHERE workout_exercise_id = ? AND deleted_at IS NULL
       ORDER BY set_order ASC`,
      [workoutExerciseId]
    );
    return refreshed.map(mapWorkoutSetRow);
  },

  async updateSet(
    setId: string,
    patch: Partial<{
      set_order: number;
      set_type: SetType;
      weight_kg: number;
      reps: number;
      rir: number | null;
      is_completed: boolean;
      completed_at: string | null;
      is_pr_weight: boolean;
      is_pr_1rm: boolean;
      is_pr_volume: boolean;
    }>
  ): Promise<void> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<WorkoutSetRow>(
      'SELECT * FROM workout_sets WHERE id = ? AND deleted_at IS NULL',
      [setId]
    );
    if (!row) return;

    await db.runAsync(
      `UPDATE workout_sets
       SET set_order = ?,
           set_type = ?,
           weight_kg = ?,
           reps = ?,
           rir = ?,
           is_completed = ?,
           completed_at = ?,
           is_pr_weight = ?,
           is_pr_1rm = ?,
           is_pr_volume = ?,
           updated_at = ?,
           sync_status = 'dirty'
       WHERE id = ?`,
      [
        patch.set_order ?? row.set_order,
        patch.set_type ?? row.set_type,
        patch.weight_kg ?? row.weight_kg,
        patch.reps ?? row.reps,
        patch.rir !== undefined ? patch.rir : row.rir,
        patch.is_completed !== undefined ? (patch.is_completed ? 1 : 0) : row.is_completed,
        patch.completed_at !== undefined ? patch.completed_at : row.completed_at,
        patch.is_pr_weight !== undefined ? (patch.is_pr_weight ? 1 : 0) : row.is_pr_weight,
        patch.is_pr_1rm !== undefined ? (patch.is_pr_1rm ? 1 : 0) : row.is_pr_1rm,
        patch.is_pr_volume !== undefined ? (patch.is_pr_volume ? 1 : 0) : row.is_pr_volume,
        nowIso(),
        setId,
      ]
    );
  },

  async syncExerciseSetsPRFlags(
    updates: Array<{
      id: string;
      is_pr_weight: boolean;
      is_pr_1rm: boolean;
      is_pr_volume: boolean;
    }>
  ): Promise<void> {
    if (updates.length === 0) return;
    const db = await getDatabase();
    const ts = nowIso();
    await db.withTransactionAsync(async () => {
      for (const u of updates) {
        await db.runAsync(
          `UPDATE workout_sets
           SET is_pr_weight = ?, is_pr_1rm = ?, is_pr_volume = ?, updated_at = ?, sync_status = 'dirty'
           WHERE id = ?`,
          [u.is_pr_weight ? 1 : 0, u.is_pr_1rm ? 1 : 0, u.is_pr_volume ? 1 : 0, ts, u.id]
        );
      }
    });
  },

  async deleteSetAndReindex(setId: string, workoutExerciseId: string): Promise<void> {
    const db = await getDatabase();
    const ts = nowIso();
    await db.withTransactionAsync(async () => {
      await db.runAsync(
        `UPDATE workout_sets
         SET deleted_at = ?, updated_at = ?, sync_status = 'dirty'
         WHERE id = ?`,
        [ts, ts, setId]
      );

      const remaining = await db.getAllAsync<{ id: string }>(
        `SELECT id FROM workout_sets
         WHERE workout_exercise_id = ? AND deleted_at IS NULL
         ORDER BY set_order ASC`,
        [workoutExerciseId]
      );

      for (let i = 0; i < remaining.length; i++) {
        await db.runAsync(
          `UPDATE workout_sets
           SET set_order = ?, updated_at = ?, sync_status = 'dirty'
           WHERE id = ?`,
          [i, ts, remaining[i].id]
        );
      }
    });
  },

  async finishWorkout(
    workoutId: string,
    params: { durationSeconds: number; notes?: string }
  ): Promise<void> {
    const db = await getDatabase();
    const ts = nowIso();

    await db.withTransactionAsync(async () => {
      // Tombstone uncompleted draft sets so historical queries remain clean
      await db.runAsync(
        `UPDATE workout_sets
         SET deleted_at = ?, updated_at = ?, sync_status = 'dirty'
         WHERE workout_exercise_id IN (
           SELECT id FROM workout_exercises WHERE workout_id = ? AND deleted_at IS NULL
         )
         AND is_completed = 0
         AND deleted_at IS NULL`,
        [ts, ts, workoutId]
      );

      // Tombstone exercises that had zero completed sets
      await db.runAsync(
        `UPDATE workout_exercises
         SET deleted_at = ?, updated_at = ?, sync_status = 'dirty'
         WHERE workout_id = ?
           AND deleted_at IS NULL
           AND NOT EXISTS (
             SELECT 1 FROM workout_sets ws
             WHERE ws.workout_exercise_id = workout_exercises.id
               AND ws.is_completed = 1
               AND ws.deleted_at IS NULL
           )`,
        [ts, ts, workoutId]
      );

      await db.runAsync(
        `UPDATE workouts
         SET is_completed = 1,
             finished_at = ?,
             duration_seconds = ?,
             notes = COALESCE(?, notes),
             updated_at = ?,
             sync_status = 'dirty'
         WHERE id = ?`,
        [ts, Math.max(1, Math.floor(params.durationSeconds)), params.notes ?? null, ts, workoutId]
      );
    });
  },

  async listCompletedWorkouts(limit = 50): Promise<Workout[]> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<WorkoutRow>(
      `SELECT * FROM workouts
       WHERE is_completed = 1 AND deleted_at IS NULL
       ORDER BY COALESCE(finished_at, started_at) DESC
       LIMIT ?`,
      [limit]
    );
    return rows.map(mapWorkoutRow);
  },

  async listCompletedWorkoutSummaries(limit = 100): Promise<CompletedWorkoutSummary[]> {
    const db = await getDatabase();
    const wRows = await db.getAllAsync<
      WorkoutRow & {
        working_set_count: number;
        total_volume_kg: number;
        pr_count: number;
      }
    >(
      `SELECT w.*,
              COALESCE((
                SELECT COUNT(*)
                FROM workout_sets ws
                INNER JOIN workout_exercises we ON we.id = ws.workout_exercise_id
                WHERE we.workout_id = w.id
                  AND we.deleted_at IS NULL
                  AND ws.deleted_at IS NULL
                  AND ws.is_completed = 1
                  AND ws.set_type != 'warmup'
              ), 0) AS working_set_count,
              COALESCE((
                SELECT SUM(ws.weight_kg * ws.reps)
                FROM workout_sets ws
                INNER JOIN workout_exercises we ON we.id = ws.workout_exercise_id
                WHERE we.workout_id = w.id
                  AND we.deleted_at IS NULL
                  AND ws.deleted_at IS NULL
                  AND ws.is_completed = 1
                  AND ws.set_type != 'warmup'
              ), 0) AS total_volume_kg,
              COALESCE((
                SELECT COUNT(*)
                FROM workout_sets ws
                INNER JOIN workout_exercises we ON we.id = ws.workout_exercise_id
                WHERE we.workout_id = w.id
                  AND we.deleted_at IS NULL
                  AND ws.deleted_at IS NULL
                  AND ws.is_completed = 1
                  AND (ws.is_pr_weight = 1 OR ws.is_pr_1rm = 1 OR ws.is_pr_volume = 1)
              ), 0) AS pr_count
       FROM workouts w
       WHERE w.is_completed = 1 AND w.deleted_at IS NULL
       ORDER BY COALESCE(w.finished_at, w.started_at) DESC
       LIMIT ?`,
      [limit]
    );

    if (wRows.length === 0) return [];

    const exRows = await db.getAllAsync<{
      workout_id: string;
      exercise_name: string;
      muscle_group: MuscleGroup;
    }>(
      `SELECT we.workout_id,
              e.name AS exercise_name,
              e.muscle_group
       FROM workout_exercises we
       INNER JOIN exercises e ON e.id = we.exercise_id
       INNER JOIN workouts w ON w.id = we.workout_id
       WHERE w.is_completed = 1
         AND w.deleted_at IS NULL
         AND we.deleted_at IS NULL
       ORDER BY we.sort_order ASC`
    );

    const metaByWorkout = new Map<
      string,
      { names: string[]; muscles: Set<MuscleGroup> }
    >();

    for (const er of exRows) {
      let bucket = metaByWorkout.get(er.workout_id);
      if (!bucket) {
        bucket = { names: [], muscles: new Set<MuscleGroup>() };
        metaByWorkout.set(er.workout_id, bucket);
      }
      bucket.names.push(er.exercise_name);
      bucket.muscles.add(er.muscle_group);
    }

    return wRows.map((row) => {
      const m = metaByWorkout.get(row.id);
      return {
        ...mapWorkoutRow(row),
        working_set_count: row.working_set_count ?? 0,
        total_volume_kg: Math.round((row.total_volume_kg ?? 0) * 100) / 100,
        pr_count: row.pr_count ?? 0,
        exercise_names: m?.names ?? [],
        muscle_groups: m ? Array.from(m.muscles) : [],
      };
    });
  },

  async addCompletedSetToHistoryExercise(
    workoutExerciseId: string,
    defaults?: { weightKg?: number; reps?: number; setType?: SetType }
  ): Promise<WorkoutSet> {
    const db = await getDatabase();
    const maxRow = await db.getFirstAsync<{ max_order: number | null }>(
      'SELECT MAX(set_order) AS max_order FROM workout_sets WHERE workout_exercise_id = ? AND deleted_at IS NULL',
      [workoutExerciseId]
    );
    const nextOrder = (maxRow?.max_order ?? -1) + 1;
    const meta = createSyncMetadata();
    const setType = defaults?.setType ?? 'normal';
    const weightKg = defaults?.weightKg ?? 0;
    const reps = defaults?.reps ?? 8;

    await db.runAsync(
      `INSERT INTO workout_sets (
        id, workout_exercise_id, set_order, set_type, weight_kg, reps, rir,
        is_completed, completed_at, is_pr_weight, is_pr_1rm, is_pr_volume,
        created_at, updated_at, deleted_at, sync_status
      ) VALUES (?, ?, ?, ?, ?, ?, NULL, 1, ?, 0, 0, 0, ?, ?, NULL, 'dirty')`,
      [
        meta.id,
        workoutExerciseId,
        nextOrder,
        setType,
        weightKg,
        reps,
        meta.created_at,
        meta.created_at,
        meta.updated_at,
      ]
    );

    return {
      ...meta,
      workout_exercise_id: workoutExerciseId,
      set_order: nextOrder,
      set_type: setType,
      weight_kg: weightKg,
      reps,
      rir: null,
      is_completed: true,
      completed_at: meta.created_at,
      is_pr_weight: false,
      is_pr_1rm: false,
      is_pr_volume: false,
    };
  },

  async repeatWorkoutAsNew(sourceWorkoutId: string): Promise<HydratedActiveWorkout> {
    const db = await getDatabase();
    const source = await this.getHydratedActiveWorkout(sourceWorkoutId);
    if (!source) {
      throw new Error('Source workout not found.');
    }

    const workoutMeta = createSyncMetadata();
    const supersetRemap = new Map<string, string>();

    await db.withTransactionAsync(async () => {
      await db.runAsync(
        `INSERT INTO workouts (
          id, routine_id, name, started_at, finished_at, duration_seconds,
          notes, is_completed, created_at, updated_at, deleted_at, sync_status
        ) VALUES (?, ?, ?, ?, NULL, 0, '', 0, ?, ?, NULL, 'dirty')`,
        [
          workoutMeta.id,
          source.workout.routine_id,
          source.workout.name,
          workoutMeta.created_at,
          workoutMeta.created_at,
          workoutMeta.updated_at,
        ]
      );

      for (let idx = 0; idx < source.exercises.length; idx++) {
        const srcBlock = source.exercises[idx];
        const weMeta = createSyncMetadata();

        let nextSuperset: string | null = null;
        if (srcBlock.superset_group_id) {
          const existing = supersetRemap.get(srcBlock.superset_group_id);
          if (existing) {
            nextSuperset = existing;
          } else {
            const fresh = generateId();
            supersetRemap.set(srcBlock.superset_group_id, fresh);
            nextSuperset = fresh;
          }
        }

        await db.runAsync(
          `INSERT INTO workout_exercises (
            id, workout_id, exercise_id, sort_order, superset_group_id,
            session_note, created_at, updated_at, deleted_at, sync_status
          ) VALUES (?, ?, ?, ?, ?, '', ?, ?, NULL, 'dirty')`,
          [
            weMeta.id,
            workoutMeta.id,
            srcBlock.exercise_id,
            idx,
            nextSuperset,
            weMeta.created_at,
            weMeta.updated_at,
          ]
        );

        const templateSets =
          srcBlock.sets.length > 0
            ? srcBlock.sets
            : [{ set_type: 'normal' as SetType, weight_kg: 0, reps: 0 }];

        for (let sIdx = 0; sIdx < templateSets.length; sIdx++) {
          const srcSet = templateSets[sIdx];
          const setMeta = createSyncMetadata();
          const isWarmup = srcSet.set_type === 'warmup';
          await db.runAsync(
            `INSERT INTO workout_sets (
              id, workout_exercise_id, set_order, set_type, weight_kg, reps, rir,
              is_completed, completed_at, is_pr_weight, is_pr_1rm, is_pr_volume,
              created_at, updated_at, deleted_at, sync_status
            ) VALUES (?, ?, ?, ?, ?, ?, NULL, 0, NULL, 0, 0, 0, ?, ?, NULL, 'dirty')`,
            [
              setMeta.id,
              weMeta.id,
              sIdx,
              srcSet.set_type,
              isWarmup ? srcSet.weight_kg : 0,
              isWarmup ? srcSet.reps : 0,
              setMeta.created_at,
              setMeta.updated_at,
            ]
          );
        }
      }
    });

    const fresh = await this.getHydratedActiveWorkout(workoutMeta.id);
    if (!fresh) {
      throw new Error('Failed to hydrate repeated workout.');
    }
    return fresh;
  },

  async listWorkoutExercises(workoutId: string): Promise<WorkoutExercise[]> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<{
      id: string;
      workout_id: string;
      exercise_id: string;
      sort_order: number;
      superset_group_id: string | null;
      session_note: string;
      created_at: string;
      updated_at: string;
      deleted_at: string | null;
      sync_status: SyncStatus;
    }>(
      `SELECT * FROM workout_exercises
       WHERE workout_id = ? AND deleted_at IS NULL
       ORDER BY sort_order ASC`,
      [workoutId]
    );
    return rows.map((row) => ({
      id: row.id,
      workout_id: row.workout_id,
      exercise_id: row.exercise_id,
      sort_order: row.sort_order,
      superset_group_id: row.superset_group_id,
      session_note: row.session_note ?? '',
      created_at: row.created_at,
      updated_at: row.updated_at,
      deleted_at: row.deleted_at,
      sync_status: row.sync_status,
    }));
  },

  async getLastCompletedSetsForExercise(
    exerciseId: string,
    excludeWorkoutId?: string
  ): Promise<WorkoutSet[]> {
    const db = await getDatabase();
    const params: string[] = [exerciseId];
    let excludeClause = '';
    if (excludeWorkoutId) {
      excludeClause = 'AND w.id != ?';
      params.push(excludeWorkoutId);
    }

    const latestSession = await db.getFirstAsync<{ workout_exercise_id: string }>(
      `SELECT we.id AS workout_exercise_id
       FROM workout_exercises we
       INNER JOIN workouts w ON w.id = we.workout_id
       WHERE we.exercise_id = ?
         AND we.deleted_at IS NULL
         AND w.is_completed = 1
         AND w.deleted_at IS NULL
         ${excludeClause}
       ORDER BY COALESCE(w.finished_at, w.started_at) DESC
       LIMIT 1`,
      params
    );

    if (!latestSession) return [];

    const setRows = await db.getAllAsync<WorkoutSetRow>(
      `SELECT * FROM workout_sets
       WHERE workout_exercise_id = ?
         AND is_completed = 1
         AND deleted_at IS NULL
       ORDER BY set_order ASC`,
      [latestSession.workout_exercise_id]
    );

    return setRows.map(mapWorkoutSetRow);
  },

  async getHistoricalPRsForExercise(
    exerciseId: string,
    excludeWorkoutId?: string
  ): Promise<HistoricalPRBaseline> {
    const db = await getDatabase();
    const params: Array<string> = [exerciseId];
    let excludeClause = '';
    if (excludeWorkoutId) {
      excludeClause = 'AND w.id != ?';
      params.push(excludeWorkoutId);
    }

    const rows = await db.getAllAsync<{ weight_kg: number; reps: number }>(
      `SELECT ws.weight_kg, ws.reps
       FROM workout_sets ws
       INNER JOIN workout_exercises we ON we.id = ws.workout_exercise_id
       INNER JOIN workouts w ON w.id = we.workout_id
       WHERE we.exercise_id = ?
         AND ws.is_completed = 1
         AND ws.set_type != 'warmup'
         AND ws.deleted_at IS NULL
         AND we.deleted_at IS NULL
         AND w.deleted_at IS NULL
         AND w.is_completed = 1
         ${excludeClause}`,
      params
    );

    let maxWeightKg = 0;
    let max1RM = 0;
    let maxSetVolume = 0;

    for (const r of rows) {
      if (r.weight_kg > maxWeightKg) maxWeightKg = r.weight_kg;
      const e1rm = computeEpley1RM(r.weight_kg, r.reps);
      if (e1rm > max1RM) max1RM = e1rm;
      const vol = r.weight_kg * r.reps;
      if (vol > maxSetVolume) maxSetVolume = vol;
    }

    return { maxWeightKg, max1RM, maxSetVolume };
  },

  async softDeleteWorkout(workoutId: string): Promise<void> {
    const db = await getDatabase();
    const ts = nowIso();
    await db.withTransactionAsync(async () => {
      await db.runAsync(
        `UPDATE workout_sets
         SET deleted_at = ?, updated_at = ?, sync_status = 'dirty'
         WHERE workout_exercise_id IN (
           SELECT id FROM workout_exercises WHERE workout_id = ?
         ) AND deleted_at IS NULL`,
        [ts, ts, workoutId]
      );
      await db.runAsync(
        `UPDATE workout_exercises
         SET deleted_at = ?, updated_at = ?, sync_status = 'dirty'
         WHERE workout_id = ? AND deleted_at IS NULL`,
        [ts, ts, workoutId]
      );
      await db.runAsync(
        `UPDATE workouts
         SET deleted_at = ?, updated_at = ?, sync_status = 'dirty'
         WHERE id = ?`,
        [ts, ts, workoutId]
      );
    });
  },
};
