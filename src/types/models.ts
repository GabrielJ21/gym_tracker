export type SyncStatus = 'dirty' | 'synced';

export interface SyncMetadata {
  id: string;
  created_at: string; // ISO-8601 UTC
  updated_at: string; // ISO-8601 UTC
  deleted_at: string | null; // Nullable ISO-8601 UTC tombstone
  sync_status: SyncStatus;
}

export type MuscleGroup =
  | 'Chest'
  | 'Back'
  | 'Shoulders'
  | 'Quads'
  | 'Hamstrings'
  | 'Glutes'
  | 'Calves'
  | 'Biceps'
  | 'Triceps'
  | 'Forearms'
  | 'Core'
  | 'Full Body';

export type Equipment =
  | 'Barbell'
  | 'Dumbbell'
  | 'Machine'
  | 'Cable'
  | 'Bodyweight'
  | 'EZ Bar'
  | 'Kettlebell'
  | 'Other';

export type SetType = 'normal' | 'warmup' | 'drop' | 'failure';

export type WeightUnit = 'kg' | 'lb';

export type ThemeId = 'volta' | 'ember' | 'cobalt' | 'crimson' | 'chalk' | 'matcha';

export interface Exercise extends SyncMetadata {
  name: string;
  muscle_group: MuscleGroup;
  secondary_muscles: MuscleGroup[];
  equipment: Equipment;
  is_custom: boolean;
  pinned_note: string;
  default_rest_seconds: number;
  target_rep_min: number | null;
  target_rep_max: number | null;
}

export interface CreateExerciseInput {
  name: string;
  muscle_group: MuscleGroup;
  secondary_muscles?: MuscleGroup[];
  equipment: Equipment;
  is_custom?: boolean;
  pinned_note?: string;
  default_rest_seconds?: number;
  target_rep_min?: number | null;
  target_rep_max?: number | null;
}

export interface UpdateExerciseInput {
  name?: string;
  muscle_group?: MuscleGroup;
  secondary_muscles?: MuscleGroup[];
  equipment?: Equipment;
  pinned_note?: string;
  default_rest_seconds?: number;
  target_rep_min?: number | null;
  target_rep_max?: number | null;
}

export interface Routine extends SyncMetadata {
  name: string;
  description: string;
  color_accent: string;
  sort_order: number;
}

export interface RoutineExercise extends SyncMetadata {
  routine_id: string;
  exercise_id: string;
  sort_order: number;
  superset_group_id: string | null;
  target_sets: number;
  target_rep_min: number | null;
  target_rep_max: number | null;
  rest_seconds: number | null;
}

export interface RoutineExerciseDetail extends RoutineExercise {
  exercise_name: string;
  muscle_group: MuscleGroup;
  secondary_muscles: MuscleGroup[];
  equipment: Equipment;
  default_rest_seconds: number;
  pinned_note: string;
}

export interface RoutineSummary extends Routine {
  exercise_count: number;
  total_target_sets: number;
  muscle_groups: MuscleGroup[];
  exercise_names: string[];
  last_performed_at: string | null;
}

export interface RoutineWithExercises extends Routine {
  exercises: RoutineExerciseDetail[];
  last_performed_at: string | null;
}

export interface RoutineExerciseDraft {
  id?: string;
  exercise_id: string;
  superset_group_id: string | null;
  target_sets: number;
  target_rep_min: number | null;
  target_rep_max: number | null;
  rest_seconds: number | null;
}

export interface SaveRoutineInput {
  id?: string;
  name: string;
  description?: string;
  color_accent?: string;
  exercises: RoutineExerciseDraft[];
}

export interface Workout extends SyncMetadata {
  routine_id: string | null;
  name: string;
  started_at: string;
  finished_at: string | null;
  duration_seconds: number;
  notes: string;
  is_completed: boolean;
}

export interface WorkoutExercise extends SyncMetadata {
  workout_id: string;
  exercise_id: string;
  sort_order: number;
  superset_group_id: string | null;
  session_note: string;
}

export interface WorkoutSet extends SyncMetadata {
  workout_exercise_id: string;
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
}

export interface HistoricalPRBaseline {
  maxWeightKg: number;
  max1RM: number;
  maxSetVolume: number;
}

export interface ActiveWorkoutExerciseBlock extends WorkoutExercise {
  exercise_name: string;
  muscle_group: MuscleGroup;
  secondary_muscles: MuscleGroup[];
  equipment: Equipment;
  pinned_note: string;
  rest_seconds: number;
  target_rep_min: number | null;
  target_rep_max: number | null;
  sets: WorkoutSet[];
  previousWorkingSets: WorkoutSet[];
  previousWarmupSets: WorkoutSet[];
  historicalPRs: HistoricalPRBaseline;
  hitRepTargetLastTime: boolean;
  swappedTodayOnly?: boolean;
}

export interface HydratedActiveWorkout {
  workout: Workout;
  exercises: ActiveWorkoutExerciseBlock[];
}

export interface BodyweightLog extends SyncMetadata {
  logged_date: string; // YYYY-MM-DD
  weight_kg: number;
  note: string | null;
}

export interface AppSettings {
  active_theme: ThemeId;
  weight_unit: WeightUnit;
  show_rir_column: boolean;
  default_bar_weight_kg: number;
  available_plates_kg: number[];
  default_rest_seconds: number;
  timer_sound_enabled: boolean;
  timer_haptics_enabled: boolean;
}
