import type { SetType, SyncStatus, Workout, WorkoutExercise, WorkoutSet } from '../../types/models';
import { computeEpley1RM } from '../../utils/format';
import { getDatabase } from '../database';
import { nowIso } from './base';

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

interface WorkoutExerciseRow {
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

function mapWorkoutExerciseRow(row: WorkoutExerciseRow): WorkoutExercise {
  return {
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

  async listWorkoutExercises(workoutId: string): Promise<WorkoutExercise[]> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<WorkoutExerciseRow>(
      `SELECT * FROM workout_exercises
       WHERE workout_id = ? AND deleted_at IS NULL
       ORDER BY sort_order ASC`,
      [workoutId]
    );
    return rows.map(mapWorkoutExerciseRow);
  },

  async getLastCompletedSetsForExercise(exerciseId: string): Promise<WorkoutSet[]> {
    const db = await getDatabase();
    const latestSession = await db.getFirstAsync<{ workout_exercise_id: string }>(
      `SELECT we.id AS workout_exercise_id
       FROM workout_exercises we
       INNER JOIN workouts w ON w.id = we.workout_id
       WHERE we.exercise_id = ?
         AND we.deleted_at IS NULL
         AND w.is_completed = 1
         AND w.deleted_at IS NULL
       ORDER BY COALESCE(w.finished_at, w.started_at) DESC
       LIMIT 1`,
      [exerciseId]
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
  ): Promise<{ maxWeightKg: number; max1RM: number; maxSetVolume: number }> {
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
