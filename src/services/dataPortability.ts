import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { APP_CONFIG } from '../constants/config';
import { getDatabase } from '../db/database';
import { nowIso } from '../db/repositories/base';
import { seedExercisesIfEmpty } from '../db/seed';
import { useSettingsStore } from '../store/useSettingsStore';
import { useWorkoutStore } from '../store/useWorkoutStore';
import type { WeightUnit } from '../types/models';
import { toLocalDateKey } from '../utils/color';
import { computeEpley1RM } from '../utils/format';
import { kgToDisplay } from '../utils/units';

export interface IronPulseBackupPayload {
  app: string;
  backup_format_version: 1;
  schema_version: 1;
  exported_at: string;
  tables: {
    exercises: Array<Record<string, unknown>>;
    routines: Array<Record<string, unknown>>;
    routine_exercises: Array<Record<string, unknown>>;
    workouts: Array<Record<string, unknown>>;
    workout_exercises: Array<Record<string, unknown>>;
    workout_sets: Array<Record<string, unknown>>;
    bodyweight_logs: Array<Record<string, unknown>>;
    app_settings: Array<{ key: string; value: string; updated_at?: string }>;
  };
}

export interface BackupValidationSummary {
  fileName: string;
  exportedAt: string | null;
  exercisesCount: number;
  routinesCount: number;
  completedWorkoutsCount: number;
  setsCount: number;
  bodyweightLogsCount: number;
}

const REQUIRED_TABLES = [
  'exercises',
  'routines',
  'routine_exercises',
  'workouts',
  'workout_exercises',
  'workout_sets',
  'bodyweight_logs',
  'app_settings',
] as const;

function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

async function writeAndShareTextFile(params: {
  fileName: string;
  content: string;
  mimeType: string;
  dialogTitle: string;
  uti?: string;
}): Promise<void> {
  if (Platform.OS === 'web') {
    const g = globalThis as unknown as {
      Blob?: new (parts: string[], opts: { type: string }) => unknown;
      URL?: { createObjectURL: (b: unknown) => string; revokeObjectURL: (u: string) => void };
      document?: {
        createElement: (tag: string) => {
          href: string;
          download: string;
          click: () => void;
        };
      };
    };
    if (g.Blob && g.URL && g.document) {
      const blob = new g.Blob([params.content], { type: params.mimeType });
      const url = g.URL.createObjectURL(blob);
      const a = g.document.createElement('a');
      a.href = url;
      a.download = params.fileName;
      a.click();
      g.URL.revokeObjectURL(url);
      return;
    }
  }

  const outFile = new File(Paths.cache, params.fileName);
  if (outFile.exists) {
    outFile.delete();
  }
  outFile.create({ intermediates: true, overwrite: true });
  await outFile.write(params.content);

  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    throw new Error('Native file sharing is not available on this device.');
  }

  await Sharing.shareAsync(outFile.uri, {
    mimeType: params.mimeType,
    dialogTitle: params.dialogTitle,
    UTI: params.uti,
  });
}

export async function exportFullBackupJson(): Promise<void> {
  const db = await getDatabase();

  const [
    exercises,
    routines,
    routine_exercises,
    workouts,
    workout_exercises,
    workout_sets,
    bodyweight_logs,
    app_settings,
  ] = await Promise.all([
    db.getAllAsync<Record<string, unknown>>('SELECT * FROM exercises'),
    db.getAllAsync<Record<string, unknown>>('SELECT * FROM routines'),
    db.getAllAsync<Record<string, unknown>>('SELECT * FROM routine_exercises'),
    db.getAllAsync<Record<string, unknown>>('SELECT * FROM workouts'),
    db.getAllAsync<Record<string, unknown>>('SELECT * FROM workout_exercises'),
    db.getAllAsync<Record<string, unknown>>('SELECT * FROM workout_sets'),
    db.getAllAsync<Record<string, unknown>>('SELECT * FROM bodyweight_logs'),
    db.getAllAsync<{ key: string; value: string; updated_at: string }>(
      'SELECT * FROM app_settings'
    ),
  ]);

  const payload: IronPulseBackupPayload = {
    app: APP_CONFIG.APP_NAME,
    backup_format_version: 1,
    schema_version: 1,
    exported_at: nowIso(),
    tables: {
      exercises,
      routines,
      routine_exercises,
      workouts,
      workout_exercises,
      workout_sets,
      bodyweight_logs,
      app_settings,
    },
  };

  const dateStamp = toLocalDateKey(new Date());
  await writeAndShareTextFile({
    fileName: `ironpulse-backup-${dateStamp}.json`,
    content: JSON.stringify(payload, null, 2),
    mimeType: 'application/json',
    dialogTitle: `Export ${APP_CONFIG.APP_NAME} Full Backup`,
    uti: 'public.json',
  });
}

function validateBackupObject(raw: unknown): IronPulseBackupPayload {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Invalid backup file: root JSON must be an object.');
  }
  const obj = raw as Record<string, unknown>;
  if (obj.backup_format_version !== 1) {
    throw new Error('Unsupported backup format version. Expected version 1.');
  }
  if (!obj.tables || typeof obj.tables !== 'object') {
    throw new Error('Invalid backup file: missing "tables" section.');
  }

  const tables = obj.tables as Record<string, unknown>;
  for (const tableName of REQUIRED_TABLES) {
    if (!Array.isArray(tables[tableName])) {
      throw new Error(`Invalid backup file: table "${tableName}" is missing or invalid.`);
    }
  }

  // Validate primary keys on entity rows
  const entityTables = [
    'exercises',
    'routines',
    'routine_exercises',
    'workouts',
    'workout_exercises',
    'workout_sets',
    'bodyweight_logs',
  ] as const;

  for (const t of entityTables) {
    const arr = tables[t] as Array<Record<string, unknown>>;
    for (const row of arr) {
      if (!row || typeof row !== 'object' || typeof row.id !== 'string' || !row.id.trim()) {
        throw new Error(`Invalid row in "${t}": missing string primary key "id".`);
      }
    }
  }

  const settingsArr = tables.app_settings as Array<Record<string, unknown>>;
  for (const row of settingsArr) {
    if (!row || typeof row.key !== 'string' || typeof row.value !== 'string') {
      throw new Error('Invalid row in "app_settings": expected string key and value.');
    }
  }

  return obj as unknown as IronPulseBackupPayload;
}

export async function pickAndValidateBackupJson(): Promise<{
  payload: IronPulseBackupPayload;
  summary: BackupValidationSummary;
} | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/json', '*/*'],
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (result.canceled || !result.assets || result.assets.length === 0) {
    return null;
  }

  const asset = result.assets[0];
  let rawText = '';

  if (Platform.OS === 'web' && asset.file) {
    rawText = await asset.file.text();
  } else {
    const pickedFile = new File(asset.uri);
    rawText = await pickedFile.text();
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Selected file is not valid JSON.');
  }

  const payload = validateBackupObject(parsed);
  const t = payload.tables;

  const activeExercises = t.exercises.filter((r) => !r.deleted_at).length;
  const activeRoutines = t.routines.filter((r) => !r.deleted_at).length;
  const completedWorkouts = t.workouts.filter(
    (r) => !r.deleted_at && Number(r.is_completed) === 1
  ).length;
  const activeSets = t.workout_sets.filter(
    (r) => !r.deleted_at && Number(r.is_completed) === 1
  ).length;
  const activeBw = t.bodyweight_logs.filter((r) => !r.deleted_at).length;

  return {
    payload,
    summary: {
      fileName: asset.name || 'backup.json',
      exportedAt: typeof payload.exported_at === 'string' ? payload.exported_at : null,
      exercisesCount: activeExercises,
      routinesCount: activeRoutines,
      completedWorkoutsCount: completedWorkouts,
      setsCount: activeSets,
      bodyweightLogsCount: activeBw,
    },
  };
}

export async function restoreValidatedBackupJson(payload: IronPulseBackupPayload): Promise<void> {
  const db = await getDatabase();
  const ts = nowIso();
  const t = payload.tables;

  await db.withTransactionAsync(async () => {
    // Delete strictly child -> parent to preserve foreign key constraints
    await db.execAsync(`
      DELETE FROM workout_sets;
      DELETE FROM workout_exercises;
      DELETE FROM workouts;
      DELETE FROM routine_exercises;
      DELETE FROM routines;
      DELETE FROM bodyweight_logs;
      DELETE FROM exercises;
      DELETE FROM app_settings;
    `);

    for (const s of t.app_settings) {
      await db.runAsync(
        `INSERT OR REPLACE INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)`,
        [String(s.key), String(s.value), String(s.updated_at ?? ts)]
      );
    }

    for (const e of t.exercises) {
      await db.runAsync(
        `INSERT OR REPLACE INTO exercises (
          id, name, muscle_group, secondary_muscles, equipment, is_custom,
          pinned_note, default_rest_seconds, target_rep_min, target_rep_max,
          created_at, updated_at, deleted_at, sync_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          String(e.id),
          String(e.name ?? 'Exercise'),
          String(e.muscle_group ?? 'Other'),
          typeof e.secondary_muscles === 'string'
            ? e.secondary_muscles
            : JSON.stringify(e.secondary_muscles ?? []),
          String(e.equipment ?? 'Other'),
          Number(e.is_custom ?? 0),
          String(e.pinned_note ?? ''),
          Number(e.default_rest_seconds ?? 90),
          e.target_rep_min != null ? Number(e.target_rep_min) : null,
          e.target_rep_max != null ? Number(e.target_rep_max) : null,
          String(e.created_at ?? ts),
          String(e.updated_at ?? ts),
          e.deleted_at != null ? String(e.deleted_at) : null,
          String(e.sync_status ?? 'dirty'),
        ]
      );
    }

    for (const r of t.routines) {
      await db.runAsync(
        `INSERT OR REPLACE INTO routines (
          id, name, description, color_accent, sort_order,
          created_at, updated_at, deleted_at, sync_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          String(r.id),
          String(r.name ?? 'Routine'),
          String(r.description ?? ''),
          String(r.color_accent ?? ''),
          Number(r.sort_order ?? 0),
          String(r.created_at ?? ts),
          String(r.updated_at ?? ts),
          r.deleted_at != null ? String(r.deleted_at) : null,
          String(r.sync_status ?? 'dirty'),
        ]
      );
    }

    for (const re of t.routine_exercises) {
      await db.runAsync(
        `INSERT OR REPLACE INTO routine_exercises (
          id, routine_id, exercise_id, sort_order, superset_group_id,
          target_sets, target_rep_min, target_rep_max, rest_seconds,
          created_at, updated_at, deleted_at, sync_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          String(re.id),
          String(re.routine_id),
          String(re.exercise_id),
          Number(re.sort_order ?? 0),
          re.superset_group_id != null ? String(re.superset_group_id) : null,
          Number(re.target_sets ?? 3),
          re.target_rep_min != null ? Number(re.target_rep_min) : null,
          re.target_rep_max != null ? Number(re.target_rep_max) : null,
          re.rest_seconds != null ? Number(re.rest_seconds) : null,
          String(re.created_at ?? ts),
          String(re.updated_at ?? ts),
          re.deleted_at != null ? String(re.deleted_at) : null,
          String(re.sync_status ?? 'dirty'),
        ]
      );
    }

    for (const w of t.workouts) {
      await db.runAsync(
        `INSERT OR REPLACE INTO workouts (
          id, routine_id, name, started_at, finished_at, duration_seconds,
          notes, is_completed, created_at, updated_at, deleted_at, sync_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          String(w.id),
          w.routine_id != null ? String(w.routine_id) : null,
          String(w.name ?? 'Workout'),
          String(w.started_at ?? ts),
          w.finished_at != null ? String(w.finished_at) : null,
          Number(w.duration_seconds ?? 0),
          String(w.notes ?? ''),
          Number(w.is_completed ?? 0),
          String(w.created_at ?? ts),
          String(w.updated_at ?? ts),
          w.deleted_at != null ? String(w.deleted_at) : null,
          String(w.sync_status ?? 'dirty'),
        ]
      );
    }

    for (const we of t.workout_exercises) {
      await db.runAsync(
        `INSERT OR REPLACE INTO workout_exercises (
          id, workout_id, exercise_id, sort_order, superset_group_id,
          session_note, created_at, updated_at, deleted_at, sync_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          String(we.id),
          String(we.workout_id),
          String(we.exercise_id),
          Number(we.sort_order ?? 0),
          we.superset_group_id != null ? String(we.superset_group_id) : null,
          String(we.session_note ?? ''),
          String(we.created_at ?? ts),
          String(we.updated_at ?? ts),
          we.deleted_at != null ? String(we.deleted_at) : null,
          String(we.sync_status ?? 'dirty'),
        ]
      );
    }

    for (const ws of t.workout_sets) {
      await db.runAsync(
        `INSERT OR REPLACE INTO workout_sets (
          id, workout_exercise_id, set_order, set_type, weight_kg, reps, rir,
          is_completed, completed_at, is_pr_weight, is_pr_1rm, is_pr_volume,
          created_at, updated_at, deleted_at, sync_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          String(ws.id),
          String(ws.workout_exercise_id),
          Number(ws.set_order ?? 0),
          String(ws.set_type ?? 'normal'),
          Number(ws.weight_kg ?? 0),
          Number(ws.reps ?? 0),
          ws.rir != null ? Number(ws.rir) : null,
          Number(ws.is_completed ?? 0),
          ws.completed_at != null ? String(ws.completed_at) : null,
          Number(ws.is_pr_weight ?? 0),
          Number(ws.is_pr_1rm ?? 0),
          Number(ws.is_pr_volume ?? 0),
          String(ws.created_at ?? ts),
          String(ws.updated_at ?? ts),
          ws.deleted_at != null ? String(ws.deleted_at) : null,
          String(ws.sync_status ?? 'dirty'),
        ]
      );
    }

    for (const bw of t.bodyweight_logs) {
      await db.runAsync(
        `INSERT OR REPLACE INTO bodyweight_logs (
          id, logged_date, weight_kg, note,
          created_at, updated_at, deleted_at, sync_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          String(bw.id),
          String(bw.logged_date),
          Number(bw.weight_kg ?? 0),
          bw.note != null ? String(bw.note) : null,
          String(bw.created_at ?? ts),
          String(bw.updated_at ?? ts),
          bw.deleted_at != null ? String(bw.deleted_at) : null,
          String(bw.sync_status ?? 'dirty'),
        ]
      );
    }
  });

  // Ensure built-in exercises are present if backup had an empty exercises table
  await seedExercisesIfEmpty(db);

  // Re-hydrate Zustand stores & active theme immediately
  await useSettingsStore.getState().hydrate();
  await useWorkoutStore.getState().resetStoreForRestore();
}

export async function exportWorkoutHistoryCsv(unit: WeightUnit): Promise<void> {
  const db = await getDatabase();

  const rows = await db.getAllAsync<{
    session_ts: string;
    workout_name: string;
    duration_seconds: number;
    workout_notes: string;
    exercise_name: string;
    muscle_group: string;
    equipment: string;
    session_note: string;
    set_order: number;
    set_type: string;
    weight_kg: number;
    reps: number;
    rir: number | null;
    is_pr_weight: number;
    is_pr_1rm: number;
    is_pr_volume: number;
  }>(
    `SELECT COALESCE(w.finished_at, w.started_at) AS session_ts,
            w.name AS workout_name,
            w.duration_seconds,
            w.notes AS workout_notes,
            e.name AS exercise_name,
            e.muscle_group,
            e.equipment,
            we.session_note,
            ws.set_order,
            ws.set_type,
            ws.weight_kg,
            ws.reps,
            ws.rir,
            ws.is_pr_weight,
            ws.is_pr_1rm,
            ws.is_pr_volume
     FROM workout_sets ws
     INNER JOIN workout_exercises we ON we.id = ws.workout_exercise_id
     INNER JOIN workouts w ON w.id = we.workout_id
     INNER JOIN exercises e ON e.id = we.exercise_id
     WHERE w.is_completed = 1
       AND w.deleted_at IS NULL
       AND we.deleted_at IS NULL
       AND ws.deleted_at IS NULL
       AND ws.is_completed = 1
     ORDER BY COALESCE(w.finished_at, w.started_at) DESC, we.sort_order ASC, ws.set_order ASC`
  );

  const header = [
    'date',
    'workout_name',
    'duration_min',
    'exercise',
    'muscle_group',
    'equipment',
    'set_order',
    'set_type',
    'weight',
    'unit',
    'reps',
    'rir',
    'est_1rm',
    'pr_flags',
    'session_note',
    'workout_notes',
  ].join(',');

  const lines: string[] = [header];

  for (const r of rows) {
    const dt = new Date(r.session_ts);
    const localDateStr = Number.isNaN(dt.getTime())
      ? r.session_ts
      : `${toLocalDateKey(dt)} ${dt.toTimeString().slice(0, 5)}`;
    const durationMin = Math.round((r.duration_seconds / 60) * 10) / 10;
    const dispWeight = kgToDisplay(r.weight_kg, unit);
    const est1RM =
      r.set_type === 'warmup'
        ? ''
        : kgToDisplay(computeEpley1RM(r.weight_kg, r.reps), unit);

    const prs: string[] = [];
    if (r.is_pr_weight === 1) prs.push('Weight');
    if (r.is_pr_1rm === 1) prs.push('1RM');
    if (r.is_pr_volume === 1) prs.push('Volume');

    const rowCells = [
      localDateStr,
      r.workout_name,
      durationMin,
      r.exercise_name,
      r.muscle_group,
      r.equipment,
      r.set_order + 1,
      r.set_type,
      dispWeight,
      unit,
      r.reps,
      r.rir ?? '',
      est1RM,
      prs.join('|'),
      r.session_note ?? '',
      r.workout_notes ?? '',
    ].map(escapeCsvCell);

    lines.push(rowCells.join(','));
  }

  const dateStamp = toLocalDateKey(new Date());
  await writeAndShareTextFile({
    fileName: `ironpulse-workouts-${dateStamp}.csv`,
    content: lines.join('\n'),
    mimeType: 'text/csv',
    dialogTitle: `Export ${APP_CONFIG.APP_NAME} Workout History (CSV)`,
    uti: 'public.comma-separated-values-text',
  });
}
