import type {
  Equipment,
  MuscleGroup,
  Routine,
  RoutineExerciseDetail,
  RoutineSummary,
  RoutineWithExercises,
  SaveRoutineInput,
  SyncStatus,
} from '../../types/models';
import { getDatabase } from '../database';
import { insertStarterRoutines } from '../seed';
import { createSyncMetadata, generateId, nowIso, safeJsonParse } from './base';

interface RoutineRow {
  id: string;
  name: string;
  description: string;
  color_accent: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  sync_status: SyncStatus;
  last_performed_at?: string | null;
}

interface JoinedRoutineExerciseRow {
  id: string;
  routine_id: string;
  exercise_id: string;
  sort_order: number;
  superset_group_id: string | null;
  target_sets: number;
  target_rep_min: number | null;
  target_rep_max: number | null;
  rest_seconds: number | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  sync_status: SyncStatus;
  exercise_name: string;
  muscle_group: MuscleGroup;
  secondary_muscles: string;
  equipment: Equipment;
  default_rest_seconds: number;
  pinned_note: string;
}

function mapRoutineRow(row: RoutineRow): Routine {
  return {
    id: row.id,
    name: row.name,
    description: row.description ?? '',
    color_accent: row.color_accent ?? '',
    sort_order: row.sort_order ?? 0,
    created_at: row.created_at,
    updated_at: row.updated_at,
    deleted_at: row.deleted_at,
    sync_status: row.sync_status,
  };
}

function mapRoutineExerciseRow(row: JoinedRoutineExerciseRow): RoutineExerciseDetail {
  return {
    id: row.id,
    routine_id: row.routine_id,
    exercise_id: row.exercise_id,
    sort_order: row.sort_order,
    superset_group_id: row.superset_group_id,
    target_sets: row.target_sets,
    target_rep_min: row.target_rep_min,
    target_rep_max: row.target_rep_max,
    rest_seconds: row.rest_seconds,
    created_at: row.created_at,
    updated_at: row.updated_at,
    deleted_at: row.deleted_at,
    sync_status: row.sync_status,
    exercise_name: row.exercise_name,
    muscle_group: row.muscle_group,
    secondary_muscles: safeJsonParse<MuscleGroup[]>(row.secondary_muscles, []),
    equipment: row.equipment,
    default_rest_seconds: row.default_rest_seconds ?? 90,
    pinned_note: row.pinned_note ?? '',
  };
}

export const routineRepo = {
  async listSummaries(): Promise<RoutineSummary[]> {
    const db = await getDatabase();
    const routineRows = await db.getAllAsync<RoutineRow>(
      `SELECT r.*,
        (
          SELECT MAX(COALESCE(w.finished_at, w.started_at))
          FROM workouts w
          WHERE w.routine_id = r.id
            AND w.is_completed = 1
            AND w.deleted_at IS NULL
        ) AS last_performed_at
       FROM routines r
       WHERE r.deleted_at IS NULL
       ORDER BY r.sort_order ASC, r.created_at ASC`
    );

    if (routineRows.length === 0) {
      return [];
    }

    const exerciseRows = await db.getAllAsync<JoinedRoutineExerciseRow>(
      `SELECT re.*,
              e.name AS exercise_name,
              e.muscle_group,
              e.secondary_muscles,
              e.equipment,
              e.default_rest_seconds,
              e.pinned_note
       FROM routine_exercises re
       INNER JOIN exercises e ON e.id = re.exercise_id
       WHERE re.deleted_at IS NULL
       ORDER BY re.sort_order ASC`
    );

    const byRoutine = new Map<string, JoinedRoutineExerciseRow[]>();
    for (const row of exerciseRows) {
      const list = byRoutine.get(row.routine_id);
      if (list) {
        list.push(row);
      } else {
        byRoutine.set(row.routine_id, [row]);
      }
    }

    return routineRows.map((rRow) => {
      const items = byRoutine.get(rRow.id) ?? [];
      const muscleSet = new Set<MuscleGroup>();
      const exerciseNames: string[] = [];
      let totalSets = 0;

      for (const item of items) {
        muscleSet.add(item.muscle_group);
        exerciseNames.push(item.exercise_name);
        totalSets += item.target_sets;
      }

      return {
        ...mapRoutineRow(rRow),
        exercise_count: items.length,
        total_target_sets: totalSets,
        muscle_groups: Array.from(muscleSet),
        exercise_names: exerciseNames,
        last_performed_at: rRow.last_performed_at ?? null,
      };
    });
  },

  async getByIdWithExercises(routineId: string): Promise<RoutineWithExercises | null> {
    const db = await getDatabase();
    const rRow = await db.getFirstAsync<RoutineRow>(
      `SELECT r.*,
        (
          SELECT MAX(COALESCE(w.finished_at, w.started_at))
          FROM workouts w
          WHERE w.routine_id = r.id
            AND w.is_completed = 1
            AND w.deleted_at IS NULL
        ) AS last_performed_at
       FROM routines r
       WHERE r.id = ? AND r.deleted_at IS NULL`,
      [routineId]
    );

    if (!rRow) return null;

    const exRows = await db.getAllAsync<JoinedRoutineExerciseRow>(
      `SELECT re.*,
              e.name AS exercise_name,
              e.muscle_group,
              e.secondary_muscles,
              e.equipment,
              e.default_rest_seconds,
              e.pinned_note
       FROM routine_exercises re
       INNER JOIN exercises e ON e.id = re.exercise_id
       WHERE re.routine_id = ? AND re.deleted_at IS NULL
       ORDER BY re.sort_order ASC`,
      [routineId]
    );

    return {
      ...mapRoutineRow(rRow),
      exercises: exRows.map(mapRoutineExerciseRow),
      last_performed_at: rRow.last_performed_at ?? null,
    };
  },

  async saveRoutine(input: SaveRoutineInput): Promise<RoutineWithExercises> {
    const db = await getDatabase();
    const ts = nowIso();
    const trimmedName = input.name.trim();
    const description = input.description?.trim() ?? '';
    const colorAccent = input.color_accent ?? '';
    let routineId = input.id;

    await db.withTransactionAsync(async () => {
      if (!routineId) {
        const meta = createSyncMetadata();
        routineId = meta.id;
        const maxRow = await db.getFirstAsync<{ max_order: number | null }>(
          'SELECT MAX(sort_order) AS max_order FROM routines WHERE deleted_at IS NULL'
        );
        const sortOrder = (maxRow?.max_order ?? -1) + 1;

        await db.runAsync(
          `INSERT INTO routines (
            id, name, description, color_accent, sort_order,
            created_at, updated_at, deleted_at, sync_status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, 'dirty')`,
          [
            routineId,
            trimmedName,
            description,
            colorAccent,
            sortOrder,
            meta.created_at,
            meta.updated_at,
          ]
        );
      } else {
        await db.runAsync(
          `UPDATE routines
           SET name = ?,
               description = ?,
               color_accent = ?,
               updated_at = ?,
               sync_status = 'dirty'
           WHERE id = ?`,
          [trimmedName, description, colorAccent, ts, routineId]
        );
      }

      // Fetch existing routine_exercises for sync-safe tombstoning & updates
      const existingRows = await db.getAllAsync<{ id: string }>(
        'SELECT id FROM routine_exercises WHERE routine_id = ? AND deleted_at IS NULL',
        [routineId]
      );
      const existingIds = new Set(existingRows.map((r) => r.id));
      const retainedIds = new Set<string>();

      for (let idx = 0; idx < input.exercises.length; idx++) {
        const draft = input.exercises[idx];
        if (draft.id && existingIds.has(draft.id)) {
          retainedIds.add(draft.id);
          await db.runAsync(
            `UPDATE routine_exercises
             SET exercise_id = ?,
                 sort_order = ?,
                 superset_group_id = ?,
                 target_sets = ?,
                 target_rep_min = ?,
                 target_rep_max = ?,
                 rest_seconds = ?,
                 updated_at = ?,
                 sync_status = 'dirty'
             WHERE id = ?`,
            [
              draft.exercise_id,
              idx,
              draft.superset_group_id,
              Math.max(1, draft.target_sets),
              draft.target_rep_min,
              draft.target_rep_max,
              draft.rest_seconds,
              ts,
              draft.id,
            ]
          );
        } else {
          const itemMeta = createSyncMetadata();
          await db.runAsync(
            `INSERT INTO routine_exercises (
              id, routine_id, exercise_id, sort_order, superset_group_id,
              target_sets, target_rep_min, target_rep_max, rest_seconds,
              created_at, updated_at, deleted_at, sync_status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 'dirty')`,
            [
              itemMeta.id,
              routineId,
              draft.exercise_id,
              idx,
              draft.superset_group_id,
              Math.max(1, draft.target_sets),
              draft.target_rep_min,
              draft.target_rep_max,
              draft.rest_seconds,
              itemMeta.created_at,
              itemMeta.updated_at,
            ]
          );
        }
      }

      // Soft-delete removed routine_exercises (tombstones for sync readiness)
      for (const oldId of existingIds) {
        if (!retainedIds.has(oldId)) {
          await db.runAsync(
            `UPDATE routine_exercises
             SET deleted_at = ?, updated_at = ?, sync_status = 'dirty'
             WHERE id = ?`,
            [ts, ts, oldId]
          );
        }
      }
    });

    const saved = await this.getByIdWithExercises(routineId!);
    if (!saved) {
      throw new Error('Failed to load saved routine.');
    }
    return saved;
  },

  async duplicateRoutine(routineId: string): Promise<RoutineWithExercises | null> {
    const existing = await this.getByIdWithExercises(routineId);
    if (!existing) return null;

    const supersetRemap = new Map<string, string>();
    const clonedDrafts = existing.exercises.map((item) => {
      let nextSupersetId: string | null = null;
      if (item.superset_group_id) {
        const mapped = supersetRemap.get(item.superset_group_id);
        if (mapped) {
          nextSupersetId = mapped;
        } else {
          const fresh = generateId();
          supersetRemap.set(item.superset_group_id, fresh);
          nextSupersetId = fresh;
        }
      }

      return {
        exercise_id: item.exercise_id,
        superset_group_id: nextSupersetId,
        target_sets: item.target_sets,
        target_rep_min: item.target_rep_min,
        target_rep_max: item.target_rep_max,
        rest_seconds: item.rest_seconds,
      };
    });

    return this.saveRoutine({
      name: `${existing.name} (Copy)`,
      description: existing.description,
      color_accent: existing.color_accent,
      exercises: clonedDrafts,
    });
  },

  async softDeleteRoutine(routineId: string): Promise<void> {
    const db = await getDatabase();
    const ts = nowIso();
    await db.withTransactionAsync(async () => {
      await db.runAsync(
        `UPDATE routine_exercises
         SET deleted_at = ?, updated_at = ?, sync_status = 'dirty'
         WHERE routine_id = ? AND deleted_at IS NULL`,
        [ts, ts, routineId]
      );
      await db.runAsync(
        `UPDATE routines
         SET deleted_at = ?, updated_at = ?, sync_status = 'dirty'
         WHERE id = ?`,
        [ts, ts, routineId]
      );
    });
  },

  async loadStarterRoutines(): Promise<void> {
    const db = await getDatabase();
    await insertStarterRoutines(db);
  },
};
