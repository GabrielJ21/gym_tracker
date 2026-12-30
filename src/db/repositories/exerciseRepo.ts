import type {
  CreateExerciseInput,
  Equipment,
  Exercise,
  MuscleGroup,
  SyncStatus,
  UpdateExerciseInput,
} from '../../types/models';
import { getDatabase } from '../database';
import { createSyncMetadata, nowIso, safeJsonParse } from './base';

interface ExerciseRow {
  id: string;
  name: string;
  muscle_group: MuscleGroup;
  secondary_muscles: string;
  equipment: Equipment;
  is_custom: number;
  pinned_note: string;
  default_rest_seconds: number;
  target_rep_min: number | null;
  target_rep_max: number | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  sync_status: SyncStatus;
}

function mapRowToExercise(row: ExerciseRow): Exercise {
  return {
    id: row.id,
    name: row.name,
    muscle_group: row.muscle_group,
    secondary_muscles: safeJsonParse<MuscleGroup[]>(row.secondary_muscles, []),
    equipment: row.equipment,
    is_custom: row.is_custom === 1,
    pinned_note: row.pinned_note ?? '',
    default_rest_seconds: row.default_rest_seconds ?? 90,
    target_rep_min: row.target_rep_min,
    target_rep_max: row.target_rep_max,
    created_at: row.created_at,
    updated_at: row.updated_at,
    deleted_at: row.deleted_at,
    sync_status: row.sync_status,
  };
}

export interface ListExercisesFilter {
  search?: string;
  muscleGroup?: MuscleGroup | 'All';
  equipment?: Equipment | 'All';
  customOnly?: boolean;
}

export const exerciseRepo = {
  async list(filter?: ListExercisesFilter): Promise<Exercise[]> {
    const db = await getDatabase();
    const conditions: string[] = ['deleted_at IS NULL'];
    const params: Array<string | number> = [];

    if (filter?.muscleGroup && filter.muscleGroup !== 'All') {
      conditions.push('muscle_group = ?');
      params.push(filter.muscleGroup);
    }

    if (filter?.equipment && filter.equipment !== 'All') {
      conditions.push('equipment = ?');
      params.push(filter.equipment);
    }

    if (filter?.customOnly) {
      conditions.push('is_custom = 1');
    }

    if (filter?.search && filter.search.trim().length > 0) {
      const q = `%${filter.search.trim()}%`;
      conditions.push(
        '(name LIKE ? COLLATE NOCASE OR muscle_group LIKE ? COLLATE NOCASE OR equipment LIKE ? COLLATE NOCASE OR secondary_muscles LIKE ? COLLATE NOCASE)'
      );
      params.push(q, q, q, q);
    }

    const sql = `
      SELECT * FROM exercises
      WHERE ${conditions.join(' AND ')}
      ORDER BY is_custom DESC, name COLLATE NOCASE ASC
    `;

    const rows = await db.getAllAsync<ExerciseRow>(sql, params);
    return rows.map(mapRowToExercise);
  },

  async getById(id: string): Promise<Exercise | null> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<ExerciseRow>(
      'SELECT * FROM exercises WHERE id = ? AND deleted_at IS NULL',
      [id]
    );
    return row ? mapRowToExercise(row) : null;
  },

  async createCustom(input: CreateExerciseInput): Promise<Exercise> {
    const db = await getDatabase();
    const meta = createSyncMetadata();
    const trimmedName = input.name.trim();
    const secondary = input.secondary_muscles ?? [];
    const restSeconds = input.default_rest_seconds ?? 90;
    const pinnedNote = input.pinned_note?.trim() ?? '';
    const repMin = input.target_rep_min ?? 8;
    const repMax = input.target_rep_max ?? 12;

    await db.runAsync(
      `INSERT INTO exercises (
        id, name, muscle_group, secondary_muscles, equipment, is_custom,
        pinned_note, default_rest_seconds, target_rep_min, target_rep_max,
        created_at, updated_at, deleted_at, sync_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 'dirty')`,
      [
        meta.id,
        trimmedName,
        input.muscle_group,
        JSON.stringify(secondary),
        input.equipment,
        input.is_custom === false ? 0 : 1,
        pinnedNote,
        restSeconds,
        repMin,
        repMax,
        meta.created_at,
        meta.updated_at,
      ]
    );

    const created = await this.getById(meta.id);
    if (!created) {
      throw new Error('Failed to read newly created custom exercise.');
    }
    return created;
  },

  async update(id: string, input: UpdateExerciseInput): Promise<Exercise | null> {
    const db = await getDatabase();
    const existing = await this.getById(id);
    if (!existing) return null;

    const updatedAt = nowIso();
    const nextName = input.name !== undefined ? input.name.trim() : existing.name;
    const nextMuscle = input.muscle_group ?? existing.muscle_group;
    const nextSecondary = input.secondary_muscles ?? existing.secondary_muscles;
    const nextEquipment = input.equipment ?? existing.equipment;
    const nextPinned = input.pinned_note !== undefined ? input.pinned_note : existing.pinned_note;
    const nextRest = input.default_rest_seconds ?? existing.default_rest_seconds;
    const nextRepMin =
      input.target_rep_min !== undefined ? input.target_rep_min : existing.target_rep_min;
    const nextRepMax =
      input.target_rep_max !== undefined ? input.target_rep_max : existing.target_rep_max;

    await db.runAsync(
      `UPDATE exercises
       SET name = ?,
           muscle_group = ?,
           secondary_muscles = ?,
           equipment = ?,
           pinned_note = ?,
           default_rest_seconds = ?,
           target_rep_min = ?,
           target_rep_max = ?,
           updated_at = ?,
           sync_status = 'dirty'
       WHERE id = ?`,
      [
        nextName,
        nextMuscle,
        JSON.stringify(nextSecondary),
        nextEquipment,
        nextPinned,
        nextRest,
        nextRepMin,
        nextRepMax,
        updatedAt,
        id,
      ]
    );

    return this.getById(id);
  },

  async softDelete(id: string): Promise<void> {
    const db = await getDatabase();
    const ts = nowIso();
    await db.runAsync(
      `UPDATE exercises
       SET deleted_at = ?, updated_at = ?, sync_status = 'dirty'
       WHERE id = ?`,
      [ts, ts, id]
    );
  },
};
