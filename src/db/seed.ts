import type { SQLiteDatabase } from 'expo-sqlite';
import type { Equipment, MuscleGroup } from '../types/models';
import { createSyncMetadata, generateId, nowIso } from './repositories/base';

interface SeedExerciseDef {
  id: string;
  name: string;
  muscle_group: MuscleGroup;
  secondary_muscles: MuscleGroup[];
  equipment: Equipment;
  default_rest_seconds: number;
  target_rep_min: number | null;
  target_rep_max: number | null;
}

const seedId = (num: number): string =>
  `00000000-0000-4000-8000-${num.toString().padStart(12, '0')}`;

export const SEED_EXERCISES: readonly SeedExerciseDef[] = [
  // Chest (8)
  {
    id: seedId(1),
    name: 'Barbell Bench Press',
    muscle_group: 'Chest',
    secondary_muscles: ['Triceps', 'Shoulders'],
    equipment: 'Barbell',
    default_rest_seconds: 180,
    target_rep_min: 5,
    target_rep_max: 8,
  },
  {
    id: seedId(2),
    name: 'Incline Dumbbell Press',
    muscle_group: 'Chest',
    secondary_muscles: ['Shoulders', 'Triceps'],
    equipment: 'Dumbbell',
    default_rest_seconds: 120,
    target_rep_min: 8,
    target_rep_max: 10,
  },
  {
    id: seedId(3),
    name: 'Incline Barbell Bench Press',
    muscle_group: 'Chest',
    secondary_muscles: ['Shoulders', 'Triceps'],
    equipment: 'Barbell',
    default_rest_seconds: 150,
    target_rep_min: 6,
    target_rep_max: 8,
  },
  {
    id: seedId(4),
    name: 'Flat Dumbbell Bench Press',
    muscle_group: 'Chest',
    secondary_muscles: ['Triceps', 'Shoulders'],
    equipment: 'Dumbbell',
    default_rest_seconds: 120,
    target_rep_min: 8,
    target_rep_max: 10,
  },
  {
    id: seedId(5),
    name: 'Chest Dip',
    muscle_group: 'Chest',
    secondary_muscles: ['Triceps', 'Shoulders'],
    equipment: 'Bodyweight',
    default_rest_seconds: 120,
    target_rep_min: 8,
    target_rep_max: 12,
  },
  {
    id: seedId(6),
    name: 'Machine Chest Press',
    muscle_group: 'Chest',
    secondary_muscles: ['Triceps', 'Shoulders'],
    equipment: 'Machine',
    default_rest_seconds: 120,
    target_rep_min: 8,
    target_rep_max: 12,
  },
  {
    id: seedId(7),
    name: 'Cable Crossover Fly',
    muscle_group: 'Chest',
    secondary_muscles: ['Shoulders'],
    equipment: 'Cable',
    default_rest_seconds: 90,
    target_rep_min: 12,
    target_rep_max: 15,
  },
  {
    id: seedId(8),
    name: 'Pec Deck Machine Fly',
    muscle_group: 'Chest',
    secondary_muscles: [],
    equipment: 'Machine',
    default_rest_seconds: 90,
    target_rep_min: 12,
    target_rep_max: 15,
  },

  // Back (10)
  {
    id: seedId(9),
    name: 'Barbell Deadlift',
    muscle_group: 'Back',
    secondary_muscles: ['Hamstrings', 'Glutes', 'Core', 'Forearms'],
    equipment: 'Barbell',
    default_rest_seconds: 180,
    target_rep_min: 3,
    target_rep_max: 6,
  },
  {
    id: seedId(10),
    name: 'Pull-Up',
    muscle_group: 'Back',
    secondary_muscles: ['Biceps', 'Forearms'],
    equipment: 'Bodyweight',
    default_rest_seconds: 120,
    target_rep_min: 6,
    target_rep_max: 10,
  },
  {
    id: seedId(11),
    name: 'Chin-Up',
    muscle_group: 'Back',
    secondary_muscles: ['Biceps', 'Forearms'],
    equipment: 'Bodyweight',
    default_rest_seconds: 120,
    target_rep_min: 6,
    target_rep_max: 10,
  },
  {
    id: seedId(12),
    name: 'Barbell Bent-Over Row',
    muscle_group: 'Back',
    secondary_muscles: ['Biceps', 'Core', 'Forearms'],
    equipment: 'Barbell',
    default_rest_seconds: 150,
    target_rep_min: 6,
    target_rep_max: 10,
  },
  {
    id: seedId(13),
    name: 'Lat Pulldown',
    muscle_group: 'Back',
    secondary_muscles: ['Biceps'],
    equipment: 'Cable',
    default_rest_seconds: 120,
    target_rep_min: 8,
    target_rep_max: 12,
  },
  {
    id: seedId(14),
    name: 'Seated Cable Row',
    muscle_group: 'Back',
    secondary_muscles: ['Biceps'],
    equipment: 'Cable',
    default_rest_seconds: 120,
    target_rep_min: 8,
    target_rep_max: 12,
  },
  {
    id: seedId(15),
    name: 'Single-Arm Dumbbell Row',
    muscle_group: 'Back',
    secondary_muscles: ['Biceps', 'Core'],
    equipment: 'Dumbbell',
    default_rest_seconds: 90,
    target_rep_min: 8,
    target_rep_max: 12,
  },
  {
    id: seedId(16),
    name: 'Chest-Supported T-Bar Row',
    muscle_group: 'Back',
    secondary_muscles: ['Biceps'],
    equipment: 'Machine',
    default_rest_seconds: 120,
    target_rep_min: 8,
    target_rep_max: 10,
  },
  {
    id: seedId(17),
    name: 'Straight-Arm Cable Pulldown',
    muscle_group: 'Back',
    secondary_muscles: ['Core'],
    equipment: 'Cable',
    default_rest_seconds: 90,
    target_rep_min: 12,
    target_rep_max: 15,
  },
  {
    id: seedId(18),
    name: 'Barbell Rack Pull',
    muscle_group: 'Back',
    secondary_muscles: ['Glutes', 'Forearms'],
    equipment: 'Barbell',
    default_rest_seconds: 180,
    target_rep_min: 5,
    target_rep_max: 8,
  },

  // Shoulders (8)
  {
    id: seedId(19),
    name: 'Overhead Barbell Press',
    muscle_group: 'Shoulders',
    secondary_muscles: ['Triceps', 'Core'],
    equipment: 'Barbell',
    default_rest_seconds: 180,
    target_rep_min: 5,
    target_rep_max: 8,
  },
  {
    id: seedId(20),
    name: 'Seated Dumbbell Shoulder Press',
    muscle_group: 'Shoulders',
    secondary_muscles: ['Triceps'],
    equipment: 'Dumbbell',
    default_rest_seconds: 120,
    target_rep_min: 8,
    target_rep_max: 10,
  },
  {
    id: seedId(21),
    name: 'Dumbbell Lateral Raise',
    muscle_group: 'Shoulders',
    secondary_muscles: [],
    equipment: 'Dumbbell',
    default_rest_seconds: 90,
    target_rep_min: 12,
    target_rep_max: 15,
  },
  {
    id: seedId(22),
    name: 'Cable Lateral Raise',
    muscle_group: 'Shoulders',
    secondary_muscles: [],
    equipment: 'Cable',
    default_rest_seconds: 90,
    target_rep_min: 12,
    target_rep_max: 15,
  },
  {
    id: seedId(23),
    name: 'Face Pull',
    muscle_group: 'Shoulders',
    secondary_muscles: ['Back'],
    equipment: 'Cable',
    default_rest_seconds: 90,
    target_rep_min: 12,
    target_rep_max: 15,
  },
  {
    id: seedId(24),
    name: 'Reverse Pec Deck (Rear Delt)',
    muscle_group: 'Shoulders',
    secondary_muscles: ['Back'],
    equipment: 'Machine',
    default_rest_seconds: 90,
    target_rep_min: 12,
    target_rep_max: 15,
  },
  {
    id: seedId(25),
    name: 'Machine Shoulder Press',
    muscle_group: 'Shoulders',
    secondary_muscles: ['Triceps'],
    equipment: 'Machine',
    default_rest_seconds: 120,
    target_rep_min: 8,
    target_rep_max: 12,
  },
  {
    id: seedId(26),
    name: 'Arnold Press',
    muscle_group: 'Shoulders',
    secondary_muscles: ['Triceps'],
    equipment: 'Dumbbell',
    default_rest_seconds: 120,
    target_rep_min: 8,
    target_rep_max: 12,
  },

  // Quads (8)
  {
    id: seedId(27),
    name: 'Barbell Back Squat',
    muscle_group: 'Quads',
    secondary_muscles: ['Glutes', 'Core'],
    equipment: 'Barbell',
    default_rest_seconds: 180,
    target_rep_min: 5,
    target_rep_max: 8,
  },
  {
    id: seedId(28),
    name: 'Barbell Front Squat',
    muscle_group: 'Quads',
    secondary_muscles: ['Core', 'Glutes'],
    equipment: 'Barbell',
    default_rest_seconds: 180,
    target_rep_min: 5,
    target_rep_max: 8,
  },
  {
    id: seedId(29),
    name: 'Leg Press',
    muscle_group: 'Quads',
    secondary_muscles: ['Glutes'],
    equipment: 'Machine',
    default_rest_seconds: 150,
    target_rep_min: 8,
    target_rep_max: 12,
  },
  {
    id: seedId(30),
    name: 'Hack Squat',
    muscle_group: 'Quads',
    secondary_muscles: ['Glutes'],
    equipment: 'Machine',
    default_rest_seconds: 150,
    target_rep_min: 8,
    target_rep_max: 10,
  },
  {
    id: seedId(31),
    name: 'Bulgarian Split Squat',
    muscle_group: 'Quads',
    secondary_muscles: ['Glutes', 'Hamstrings'],
    equipment: 'Dumbbell',
    default_rest_seconds: 120,
    target_rep_min: 8,
    target_rep_max: 12,
  },
  {
    id: seedId(32),
    name: 'Leg Extension',
    muscle_group: 'Quads',
    secondary_muscles: [],
    equipment: 'Machine',
    default_rest_seconds: 90,
    target_rep_min: 12,
    target_rep_max: 15,
  },
  {
    id: seedId(33),
    name: 'Goblet Squat',
    muscle_group: 'Quads',
    secondary_muscles: ['Glutes', 'Core'],
    equipment: 'Kettlebell',
    default_rest_seconds: 90,
    target_rep_min: 10,
    target_rep_max: 15,
  },
  {
    id: seedId(34),
    name: 'Dumbbell Walking Lunge',
    muscle_group: 'Quads',
    secondary_muscles: ['Glutes', 'Hamstrings'],
    equipment: 'Dumbbell',
    default_rest_seconds: 120,
    target_rep_min: 10,
    target_rep_max: 12,
  },

  // Hamstrings (6)
  {
    id: seedId(35),
    name: 'Romanian Deadlift (Barbell)',
    muscle_group: 'Hamstrings',
    secondary_muscles: ['Glutes', 'Back', 'Forearms'],
    equipment: 'Barbell',
    default_rest_seconds: 150,
    target_rep_min: 6,
    target_rep_max: 10,
  },
  {
    id: seedId(36),
    name: 'Dumbbell Romanian Deadlift',
    muscle_group: 'Hamstrings',
    secondary_muscles: ['Glutes'],
    equipment: 'Dumbbell',
    default_rest_seconds: 120,
    target_rep_min: 8,
    target_rep_max: 12,
  },
  {
    id: seedId(37),
    name: 'Seated Leg Curl',
    muscle_group: 'Hamstrings',
    secondary_muscles: [],
    equipment: 'Machine',
    default_rest_seconds: 90,
    target_rep_min: 10,
    target_rep_max: 15,
  },
  {
    id: seedId(38),
    name: 'Lying Leg Curl',
    muscle_group: 'Hamstrings',
    secondary_muscles: [],
    equipment: 'Machine',
    default_rest_seconds: 90,
    target_rep_min: 10,
    target_rep_max: 15,
  },
  {
    id: seedId(39),
    name: 'Barbell Good Morning',
    muscle_group: 'Hamstrings',
    secondary_muscles: ['Glutes', 'Back'],
    equipment: 'Barbell',
    default_rest_seconds: 120,
    target_rep_min: 8,
    target_rep_max: 10,
  },
  {
    id: seedId(40),
    name: 'Nordic Hamstring Curl',
    muscle_group: 'Hamstrings',
    secondary_muscles: ['Glutes'],
    equipment: 'Bodyweight',
    default_rest_seconds: 120,
    target_rep_min: 5,
    target_rep_max: 8,
  },

  // Glutes (5)
  {
    id: seedId(41),
    name: 'Barbell Hip Thrust',
    muscle_group: 'Glutes',
    secondary_muscles: ['Hamstrings'],
    equipment: 'Barbell',
    default_rest_seconds: 150,
    target_rep_min: 8,
    target_rep_max: 12,
  },
  {
    id: seedId(42),
    name: 'Glute Bridge Machine',
    muscle_group: 'Glutes',
    secondary_muscles: ['Hamstrings'],
    equipment: 'Machine',
    default_rest_seconds: 120,
    target_rep_min: 10,
    target_rep_max: 12,
  },
  {
    id: seedId(43),
    name: 'Cable Glute Kickback',
    muscle_group: 'Glutes',
    secondary_muscles: ['Hamstrings'],
    equipment: 'Cable',
    default_rest_seconds: 90,
    target_rep_min: 12,
    target_rep_max: 15,
  },
  {
    id: seedId(44),
    name: 'Hip Abduction Machine',
    muscle_group: 'Glutes',
    secondary_muscles: [],
    equipment: 'Machine',
    default_rest_seconds: 90,
    target_rep_min: 12,
    target_rep_max: 15,
  },
  {
    id: seedId(45),
    name: '45° Back Extension (Glute Focus)',
    muscle_group: 'Glutes',
    secondary_muscles: ['Hamstrings', 'Back'],
    equipment: 'Bodyweight',
    default_rest_seconds: 90,
    target_rep_min: 12,
    target_rep_max: 15,
  },

  // Calves (4)
  {
    id: seedId(46),
    name: 'Standing Calf Raise',
    muscle_group: 'Calves',
    secondary_muscles: [],
    equipment: 'Machine',
    default_rest_seconds: 90,
    target_rep_min: 10,
    target_rep_max: 15,
  },
  {
    id: seedId(47),
    name: 'Seated Calf Raise',
    muscle_group: 'Calves',
    secondary_muscles: [],
    equipment: 'Machine',
    default_rest_seconds: 90,
    target_rep_min: 12,
    target_rep_max: 15,
  },
  {
    id: seedId(48),
    name: 'Leg Press Calf Raise',
    muscle_group: 'Calves',
    secondary_muscles: [],
    equipment: 'Machine',
    default_rest_seconds: 90,
    target_rep_min: 12,
    target_rep_max: 15,
  },
  {
    id: seedId(49),
    name: 'Single-Leg Dumbbell Calf Raise',
    muscle_group: 'Calves',
    secondary_muscles: [],
    equipment: 'Dumbbell',
    default_rest_seconds: 60,
    target_rep_min: 12,
    target_rep_max: 15,
  },

  // Biceps (6)
  {
    id: seedId(50),
    name: 'Barbell Curl',
    muscle_group: 'Biceps',
    secondary_muscles: ['Forearms'],
    equipment: 'Barbell',
    default_rest_seconds: 90,
    target_rep_min: 8,
    target_rep_max: 12,
  },
  {
    id: seedId(51),
    name: 'EZ-Bar Preacher Curl',
    muscle_group: 'Biceps',
    secondary_muscles: ['Forearms'],
    equipment: 'EZ Bar',
    default_rest_seconds: 90,
    target_rep_min: 8,
    target_rep_max: 12,
  },
  {
    id: seedId(52),
    name: 'Incline Dumbbell Curl',
    muscle_group: 'Biceps',
    secondary_muscles: [],
    equipment: 'Dumbbell',
    default_rest_seconds: 90,
    target_rep_min: 10,
    target_rep_max: 12,
  },
  {
    id: seedId(53),
    name: 'Dumbbell Hammer Curl',
    muscle_group: 'Biceps',
    secondary_muscles: ['Forearms'],
    equipment: 'Dumbbell',
    default_rest_seconds: 90,
    target_rep_min: 10,
    target_rep_max: 12,
  },
  {
    id: seedId(54),
    name: 'Bayesian Cable Curl',
    muscle_group: 'Biceps',
    secondary_muscles: [],
    equipment: 'Cable',
    default_rest_seconds: 90,
    target_rep_min: 10,
    target_rep_max: 15,
  },
  {
    id: seedId(55),
    name: 'EZ-Bar Curl',
    muscle_group: 'Biceps',
    secondary_muscles: ['Forearms'],
    equipment: 'EZ Bar',
    default_rest_seconds: 90,
    target_rep_min: 8,
    target_rep_max: 12,
  },

  // Triceps (6)
  {
    id: seedId(56),
    name: 'Cable Triceps Pushdown',
    muscle_group: 'Triceps',
    secondary_muscles: [],
    equipment: 'Cable',
    default_rest_seconds: 90,
    target_rep_min: 10,
    target_rep_max: 15,
  },
  {
    id: seedId(57),
    name: 'Overhead Cable Triceps Extension',
    muscle_group: 'Triceps',
    secondary_muscles: [],
    equipment: 'Cable',
    default_rest_seconds: 90,
    target_rep_min: 10,
    target_rep_max: 15,
  },
  {
    id: seedId(58),
    name: 'EZ-Bar Skull Crusher',
    muscle_group: 'Triceps',
    secondary_muscles: [],
    equipment: 'EZ Bar',
    default_rest_seconds: 90,
    target_rep_min: 8,
    target_rep_max: 12,
  },
  {
    id: seedId(59),
    name: 'Close-Grip Barbell Bench Press',
    muscle_group: 'Triceps',
    secondary_muscles: ['Chest', 'Shoulders'],
    equipment: 'Barbell',
    default_rest_seconds: 120,
    target_rep_min: 6,
    target_rep_max: 10,
  },
  {
    id: seedId(60),
    name: 'Dumbbell Overhead Triceps Extension',
    muscle_group: 'Triceps',
    secondary_muscles: [],
    equipment: 'Dumbbell',
    default_rest_seconds: 90,
    target_rep_min: 10,
    target_rep_max: 12,
  },
  {
    id: seedId(61),
    name: 'Parallel Bar Triceps Dip',
    muscle_group: 'Triceps',
    secondary_muscles: ['Chest', 'Shoulders'],
    equipment: 'Bodyweight',
    default_rest_seconds: 120,
    target_rep_min: 8,
    target_rep_max: 12,
  },

  // Forearms (4)
  {
    id: seedId(62),
    name: "Dumbbell Farmer's Walk",
    muscle_group: 'Forearms',
    secondary_muscles: ['Core', 'Shoulders'],
    equipment: 'Dumbbell',
    default_rest_seconds: 90,
    target_rep_min: null,
    target_rep_max: null,
  },
  {
    id: seedId(63),
    name: 'Barbell Wrist Curl',
    muscle_group: 'Forearms',
    secondary_muscles: [],
    equipment: 'Barbell',
    default_rest_seconds: 60,
    target_rep_min: 12,
    target_rep_max: 20,
  },
  {
    id: seedId(64),
    name: 'EZ-Bar Reverse Curl',
    muscle_group: 'Forearms',
    secondary_muscles: ['Biceps'],
    equipment: 'EZ Bar',
    default_rest_seconds: 90,
    target_rep_min: 10,
    target_rep_max: 15,
  },
  {
    id: seedId(65),
    name: 'Dead Hang',
    muscle_group: 'Forearms',
    secondary_muscles: ['Back'],
    equipment: 'Bodyweight',
    default_rest_seconds: 60,
    target_rep_min: null,
    target_rep_max: null,
  },

  // Core (5)
  {
    id: seedId(66),
    name: 'Hanging Leg Raise',
    muscle_group: 'Core',
    secondary_muscles: [],
    equipment: 'Bodyweight',
    default_rest_seconds: 90,
    target_rep_min: 10,
    target_rep_max: 15,
  },
  {
    id: seedId(67),
    name: 'Cable Crunch',
    muscle_group: 'Core',
    secondary_muscles: [],
    equipment: 'Cable',
    default_rest_seconds: 90,
    target_rep_min: 12,
    target_rep_max: 15,
  },
  {
    id: seedId(68),
    name: 'Ab Wheel Rollout',
    muscle_group: 'Core',
    secondary_muscles: ['Shoulders'],
    equipment: 'Other',
    default_rest_seconds: 90,
    target_rep_min: 8,
    target_rep_max: 12,
  },
  {
    id: seedId(69),
    name: 'Plank',
    muscle_group: 'Core',
    secondary_muscles: [],
    equipment: 'Bodyweight',
    default_rest_seconds: 60,
    target_rep_min: null,
    target_rep_max: null,
  },
  {
    id: seedId(70),
    name: 'Pallof Press',
    muscle_group: 'Core',
    secondary_muscles: [],
    equipment: 'Cable',
    default_rest_seconds: 60,
    target_rep_min: 10,
    target_rep_max: 15,
  },

  // Full Body (4)
  {
    id: seedId(71),
    name: 'Kettlebell Swing',
    muscle_group: 'Full Body',
    secondary_muscles: ['Glutes', 'Hamstrings', 'Back'],
    equipment: 'Kettlebell',
    default_rest_seconds: 90,
    target_rep_min: 15,
    target_rep_max: 20,
  },
  {
    id: seedId(72),
    name: 'Barbell Power Clean',
    muscle_group: 'Full Body',
    secondary_muscles: ['Quads', 'Glutes', 'Back', 'Shoulders'],
    equipment: 'Barbell',
    default_rest_seconds: 180,
    target_rep_min: 3,
    target_rep_max: 5,
  },
  {
    id: seedId(73),
    name: 'Trap Bar Deadlift',
    muscle_group: 'Full Body',
    secondary_muscles: ['Quads', 'Hamstrings', 'Glutes', 'Back'],
    equipment: 'Other',
    default_rest_seconds: 180,
    target_rep_min: 5,
    target_rep_max: 8,
  },
  {
    id: seedId(74),
    name: 'Barbell Push Press',
    muscle_group: 'Full Body',
    secondary_muscles: ['Shoulders', 'Quads', 'Triceps'],
    equipment: 'Barbell',
    default_rest_seconds: 150,
    target_rep_min: 5,
    target_rep_max: 8,
  },
];

export async function seedExercisesIfEmpty(db: SQLiteDatabase): Promise<void> {
  const countRow = await db.getFirstAsync<{ count: number }>('SELECT COUNT(*) as count FROM exercises');
  if ((countRow?.count ?? 0) > 0) {
    return;
  }

  const ts = nowIso();
  await db.withTransactionAsync(async () => {
    for (const ex of SEED_EXERCISES) {
      await db.runAsync(
        `INSERT OR IGNORE INTO exercises (
          id, name, muscle_group, secondary_muscles, equipment, is_custom,
          pinned_note, default_rest_seconds, target_rep_min, target_rep_max,
          created_at, updated_at, deleted_at, sync_status
        ) VALUES (?, ?, ?, ?, ?, 0, '', ?, ?, ?, ?, ?, NULL, 'dirty')`,
        [
          ex.id,
          ex.name,
          ex.muscle_group,
          JSON.stringify(ex.secondary_muscles),
          ex.equipment,
          ex.default_rest_seconds,
          ex.target_rep_min,
          ex.target_rep_max,
          ts,
          ts,
        ]
      );
    }
  });
}

interface StarterRoutineTemplate {
  name: string;
  description: string;
  color_accent: string;
  items: Array<{
    exerciseId: string;
    sets: number;
    repMin: number;
    repMax: number;
    restSeconds: number;
    supersetTag?: string;
  }>;
}

const STARTER_ROUTINES: readonly StarterRoutineTemplate[] = [
  {
    name: 'Push — Chest, Shoulders & Triceps',
    description: 'PPL Split • Heavy pressing + lateral & triceps isolation',
    color_accent: '#C8FF2E',
    items: [
      { exerciseId: seedId(1), sets: 3, repMin: 5, repMax: 8, restSeconds: 180 },
      { exerciseId: seedId(2), sets: 3, repMin: 8, repMax: 10, restSeconds: 120 },
      { exerciseId: seedId(20), sets: 3, repMin: 8, repMax: 10, restSeconds: 120 },
      { exerciseId: seedId(22), sets: 3, repMin: 12, repMax: 15, restSeconds: 90, supersetTag: 'push-ss-1' },
      { exerciseId: seedId(56), sets: 3, repMin: 10, repMax: 15, restSeconds: 90, supersetTag: 'push-ss-1' },
      { exerciseId: seedId(57), sets: 2, repMin: 10, repMax: 15, restSeconds: 90 },
    ],
  },
  {
    name: 'Pull — Back, Rear Delts & Biceps',
    description: 'PPL Split • Vertical & horizontal pulling + arm finishers',
    color_accent: '#38BDF8',
    items: [
      { exerciseId: seedId(13), sets: 3, repMin: 8, repMax: 12, restSeconds: 120 },
      { exerciseId: seedId(12), sets: 3, repMin: 6, repMax: 10, restSeconds: 150 },
      { exerciseId: seedId(14), sets: 3, repMin: 8, repMax: 12, restSeconds: 120 },
      { exerciseId: seedId(23), sets: 3, repMin: 12, repMax: 15, restSeconds: 90 },
      { exerciseId: seedId(55), sets: 3, repMin: 8, repMax: 12, restSeconds: 90 },
      { exerciseId: seedId(53), sets: 2, repMin: 10, repMax: 12, restSeconds: 90 },
    ],
  },
  {
    name: 'Legs — Quads, Hamstrings & Calves',
    description: 'PPL Split • Squat + hinge compound foundation',
    color_accent: '#FF6B2C',
    items: [
      { exerciseId: seedId(27), sets: 3, repMin: 5, repMax: 8, restSeconds: 180 },
      { exerciseId: seedId(35), sets: 3, repMin: 6, repMax: 10, restSeconds: 150 },
      { exerciseId: seedId(29), sets: 3, repMin: 10, repMax: 12, restSeconds: 150 },
      { exerciseId: seedId(37), sets: 3, repMin: 10, repMax: 15, restSeconds: 90 },
      { exerciseId: seedId(46), sets: 4, repMin: 10, repMax: 15, restSeconds: 90 },
    ],
  },
  {
    name: 'Upper Body — Strength & Hypertrophy',
    description: 'Upper / Lower Split • Full upper-body compounds + arm superset',
    color_accent: '#A855F7',
    items: [
      { exerciseId: seedId(1), sets: 3, repMin: 5, repMax: 8, restSeconds: 180 },
      { exerciseId: seedId(16), sets: 3, repMin: 8, repMax: 10, restSeconds: 120 },
      { exerciseId: seedId(19), sets: 3, repMin: 6, repMax: 8, restSeconds: 150 },
      { exerciseId: seedId(10), sets: 3, repMin: 6, repMax: 10, restSeconds: 120 },
      { exerciseId: seedId(52), sets: 2, repMin: 10, repMax: 12, restSeconds: 90, supersetTag: 'upper-ss-1' },
      { exerciseId: seedId(58), sets: 2, repMin: 8, repMax: 12, restSeconds: 90, supersetTag: 'upper-ss-1' },
    ],
  },
  {
    name: 'Lower Body — Posterior & Quad Balance',
    description: 'Upper / Lower Split • Hack squat, hip thrust & unilateral leg work',
    color_accent: '#10B981',
    items: [
      { exerciseId: seedId(30), sets: 3, repMin: 8, repMax: 10, restSeconds: 150 },
      { exerciseId: seedId(41), sets: 3, repMin: 8, repMax: 12, restSeconds: 150 },
      { exerciseId: seedId(31), sets: 3, repMin: 8, repMax: 12, restSeconds: 120 },
      { exerciseId: seedId(38), sets: 3, repMin: 10, repMax: 15, restSeconds: 90 },
      { exerciseId: seedId(47), sets: 3, repMin: 12, repMax: 15, restSeconds: 90 },
      { exerciseId: seedId(66), sets: 3, repMin: 10, repMax: 15, restSeconds: 90 },
    ],
  },
];

export async function insertStarterRoutines(db: SQLiteDatabase): Promise<void> {
  // Ensure base exercises exist first
  await seedExercisesIfEmpty(db);

  const maxOrderRow = await db.getFirstAsync<{ max_order: number | null }>(
    'SELECT MAX(sort_order) as max_order FROM routines WHERE deleted_at IS NULL'
  );
  let nextRoutineOrder = (maxOrderRow?.max_order ?? -1) + 1;

  await db.withTransactionAsync(async () => {
    for (const tpl of STARTER_ROUTINES) {
      const routineMeta = createSyncMetadata();
      await db.runAsync(
        `INSERT INTO routines (
          id, name, description, color_accent, sort_order,
          created_at, updated_at, deleted_at, sync_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, 'dirty')`,
        [
          routineMeta.id,
          tpl.name,
          tpl.description,
          tpl.color_accent,
          nextRoutineOrder++,
          routineMeta.created_at,
          routineMeta.updated_at,
        ]
      );

      const supersetGroupMap = new Map<string, string>();
      let itemOrder = 0;

      for (const item of tpl.items) {
        const exists = await db.getFirstAsync<{ id: string }>(
          'SELECT id FROM exercises WHERE id = ? AND deleted_at IS NULL',
          [item.exerciseId]
        );
        if (!exists) continue;

        let supersetGroupId: string | null = null;
        if (item.supersetTag) {
          const existingGroup = supersetGroupMap.get(item.supersetTag);
          if (existingGroup) {
            supersetGroupId = existingGroup;
          } else {
            const createdGroup = generateId();
            supersetGroupMap.set(item.supersetTag, createdGroup);
            supersetGroupId = createdGroup;
          }
        }

        const itemMeta = createSyncMetadata();
        await db.runAsync(
          `INSERT INTO routine_exercises (
            id, routine_id, exercise_id, sort_order, superset_group_id,
            target_sets, target_rep_min, target_rep_max, rest_seconds,
            created_at, updated_at, deleted_at, sync_status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 'dirty')`,
          [
            itemMeta.id,
            routineMeta.id,
            item.exerciseId,
            itemOrder++,
            supersetGroupId,
            item.sets,
            item.repMin,
            item.repMax,
            item.restSeconds,
            itemMeta.created_at,
            itemMeta.updated_at,
          ]
        );
      }
    }
  });
}
