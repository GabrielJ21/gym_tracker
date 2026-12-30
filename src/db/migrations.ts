import type { SQLiteDatabase } from 'expo-sqlite';
import { DEFAULT_APP_SETTINGS } from '../constants/config';
import { nowIso } from './repositories/base';

const CURRENT_SCHEMA_VERSION = 1;

const MIGRATION_V1_SQL = `
  CREATE TABLE IF NOT EXISTS exercises (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    muscle_group TEXT NOT NULL,
    secondary_muscles TEXT NOT NULL DEFAULT '[]',
    equipment TEXT NOT NULL,
    is_custom INTEGER NOT NULL DEFAULT 0,
    pinned_note TEXT NOT NULL DEFAULT '',
    default_rest_seconds INTEGER NOT NULL DEFAULT 90,
    target_rep_min INTEGER,
    target_rep_max INTEGER,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    sync_status TEXT NOT NULL DEFAULT 'dirty'
  );

  CREATE INDEX IF NOT EXISTS idx_exercises_muscle ON exercises(muscle_group);
  CREATE INDEX IF NOT EXISTS idx_exercises_deleted ON exercises(deleted_at);

  CREATE TABLE IF NOT EXISTS routines (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    color_accent TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    sync_status TEXT NOT NULL DEFAULT 'dirty'
  );

  CREATE INDEX IF NOT EXISTS idx_routines_sort ON routines(sort_order);
  CREATE INDEX IF NOT EXISTS idx_routines_deleted ON routines(deleted_at);

  CREATE TABLE IF NOT EXISTS routine_exercises (
    id TEXT PRIMARY KEY NOT NULL,
    routine_id TEXT NOT NULL,
    exercise_id TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    superset_group_id TEXT,
    target_sets INTEGER NOT NULL DEFAULT 3,
    target_rep_min INTEGER,
    target_rep_max INTEGER,
    rest_seconds INTEGER,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    sync_status TEXT NOT NULL DEFAULT 'dirty',
    FOREIGN KEY (routine_id) REFERENCES routines(id),
    FOREIGN KEY (exercise_id) REFERENCES exercises(id)
  );

  CREATE INDEX IF NOT EXISTS idx_routine_exercises_routine ON routine_exercises(routine_id, sort_order);
  CREATE INDEX IF NOT EXISTS idx_routine_exercises_deleted ON routine_exercises(deleted_at);

  CREATE TABLE IF NOT EXISTS workouts (
    id TEXT PRIMARY KEY NOT NULL,
    routine_id TEXT,
    name TEXT NOT NULL,
    started_at TEXT NOT NULL,
    finished_at TEXT,
    duration_seconds INTEGER NOT NULL DEFAULT 0,
    notes TEXT NOT NULL DEFAULT '',
    is_completed INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    sync_status TEXT NOT NULL DEFAULT 'dirty',
    FOREIGN KEY (routine_id) REFERENCES routines(id)
  );

  CREATE INDEX IF NOT EXISTS idx_workouts_started ON workouts(started_at DESC);
  CREATE INDEX IF NOT EXISTS idx_workouts_routine ON workouts(routine_id);
  CREATE INDEX IF NOT EXISTS idx_workouts_completed ON workouts(is_completed, deleted_at);

  CREATE TABLE IF NOT EXISTS workout_exercises (
    id TEXT PRIMARY KEY NOT NULL,
    workout_id TEXT NOT NULL,
    exercise_id TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    superset_group_id TEXT,
    session_note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    sync_status TEXT NOT NULL DEFAULT 'dirty',
    FOREIGN KEY (workout_id) REFERENCES workouts(id),
    FOREIGN KEY (exercise_id) REFERENCES exercises(id)
  );

  CREATE INDEX IF NOT EXISTS idx_workout_exercises_workout ON workout_exercises(workout_id, sort_order);
  CREATE INDEX IF NOT EXISTS idx_workout_exercises_exercise ON workout_exercises(exercise_id);

  CREATE TABLE IF NOT EXISTS workout_sets (
    id TEXT PRIMARY KEY NOT NULL,
    workout_exercise_id TEXT NOT NULL,
    set_order INTEGER NOT NULL DEFAULT 0,
    set_type TEXT NOT NULL DEFAULT 'normal',
    weight_kg REAL NOT NULL DEFAULT 0,
    reps INTEGER NOT NULL DEFAULT 0,
    rir INTEGER,
    is_completed INTEGER NOT NULL DEFAULT 0,
    completed_at TEXT,
    is_pr_weight INTEGER NOT NULL DEFAULT 0,
    is_pr_1rm INTEGER NOT NULL DEFAULT 0,
    is_pr_volume INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    sync_status TEXT NOT NULL DEFAULT 'dirty',
    FOREIGN KEY (workout_exercise_id) REFERENCES workout_exercises(id)
  );

  CREATE INDEX IF NOT EXISTS idx_workout_sets_we ON workout_sets(workout_exercise_id, set_order);

  CREATE TABLE IF NOT EXISTS bodyweight_logs (
    id TEXT PRIMARY KEY NOT NULL,
    logged_date TEXT NOT NULL,
    weight_kg REAL NOT NULL,
    note TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    sync_status TEXT NOT NULL DEFAULT 'dirty'
  );

  CREATE INDEX IF NOT EXISTS idx_bodyweight_date ON bodyweight_logs(logged_date DESC);

  CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
`;

export async function runMigrations(db: SQLiteDatabase): Promise<void> {
  const versionRow = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const currentVersion = versionRow?.user_version ?? 0;

  if (currentVersion < 1) {
    await db.execAsync(MIGRATION_V1_SQL);
    await seedDefaultSettings(db);
    await db.execAsync(`PRAGMA user_version = ${CURRENT_SCHEMA_VERSION}`);
  } else {
    // Ensure any newly introduced settings keys have defaults without overwriting existing user values
    await seedDefaultSettings(db);
  }
}

async function seedDefaultSettings(db: SQLiteDatabase): Promise<void> {
  const ts = nowIso();
  const entries: Array<[string, string]> = [
    ['active_theme', DEFAULT_APP_SETTINGS.active_theme],
    ['weight_unit', DEFAULT_APP_SETTINGS.weight_unit],
    ['show_rir_column', JSON.stringify(DEFAULT_APP_SETTINGS.show_rir_column)],
    ['default_bar_weight_kg', String(DEFAULT_APP_SETTINGS.default_bar_weight_kg)],
    ['available_plates_kg', JSON.stringify(DEFAULT_APP_SETTINGS.available_plates_kg)],
    ['default_rest_seconds', String(DEFAULT_APP_SETTINGS.default_rest_seconds)],
    ['timer_sound_enabled', JSON.stringify(DEFAULT_APP_SETTINGS.timer_sound_enabled)],
    ['timer_haptics_enabled', JSON.stringify(DEFAULT_APP_SETTINGS.timer_haptics_enabled)],
  ];

  for (const [key, value] of entries) {
    await db.runAsync(
      `INSERT OR IGNORE INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)`,
      [key, value, ts]
    );
  }
}
