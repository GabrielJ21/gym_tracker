import { MUSCLE_GROUPS } from '../../constants/config';
import type {
  AnalyticsExerciseOption,
  Equipment,
  ExerciseAnalyticsData,
  ExerciseSessionPoint,
  HeatmapDayCell,
  MuscleGroup,
  SetType,
  WeeklyMuscleSetStat,
  YearlyConsistencyHeatmapData,
} from '../../types/models';
import { toLocalDateKey } from '../../utils/color';
import { computeEpley1RM } from '../../utils/format';
import { getDatabase } from '../database';

function getIntensityLevel(workingSets: number, workoutCount: number): 0 | 1 | 2 | 3 | 4 {
  if (workoutCount <= 0 && workingSets <= 0) return 0;
  if (workingSets <= 5) return 1;
  if (workingSets <= 11) return 2;
  if (workingSets <= 17) return 3;
  return 4;
}

/**
 * Returns Monday 00:00:00 local time for the week containing `ref`.
 */
function getStartOfWeekMonday(ref: Date): Date {
  const d = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate());
  const day = d.getDay(); // 0 = Sun, 1 = Mon ... 6 = Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diffToMonday);
  d.setHours(0, 0, 0, 0);
  return d;
}

export const analyticsRepo = {
  /**
   * Builds a full-year (Jan 1 – Dec 31) Monday-aligned GitHub-style heatmap grid (~52–53 weeks)
   * and returns the list of available years (years with completed workouts plus current year).
   */
  async getYearlyConsistencyHeatmap(
    requestedYear?: number
  ): Promise<YearlyConsistencyHeatmapData> {
    const db = await getDatabase();
    const now = new Date();
    const currentYear = now.getFullYear();
    const todayKey = toLocalDateKey(now);
    const currentWeekMonday = getStartOfWeekMonday(now);
    const currentMondayKey = toLocalDateKey(currentWeekMonday);

    // Collect all years with completed workouts (resolved in local time) + always include current year
    const allTsRows = await db.getAllAsync<{ session_ts: string }>(
      `SELECT COALESCE(finished_at, started_at) AS session_ts
       FROM workouts
       WHERE is_completed = 1 AND deleted_at IS NULL`
    );

    const yearsSet = new Set<number>([currentYear]);
    for (const row of allTsRows) {
      const parsed = new Date(row.session_ts);
      if (!Number.isNaN(parsed.getTime())) {
        yearsSet.add(parsed.getFullYear());
      }
    }

    const targetYear =
      requestedYear != null && Number.isInteger(requestedYear)
        ? requestedYear
        : currentYear;
    yearsSet.add(targetYear);

    const availableYears = Array.from(yearsSet).sort((a, b) => a - b);

    // Query with ±2 day buffer around Jan 1..Dec 31 to handle UTC/local timezone boundaries cleanly
    const queryFloor = new Date(targetYear, 0, 1);
    queryFloor.setDate(queryFloor.getDate() - 2);
    const queryCeil = new Date(targetYear, 11, 31, 23, 59, 59, 999);
    queryCeil.setDate(queryCeil.getDate() + 2);

    const workoutRows = await db.getAllAsync<{
      id: string;
      session_ts: string;
      working_sets: number;
    }>(
      `SELECT w.id,
              COALESCE(w.finished_at, w.started_at) AS session_ts,
              (
                SELECT COUNT(*)
                FROM workout_sets ws
                INNER JOIN workout_exercises we ON we.id = ws.workout_exercise_id
                WHERE we.workout_id = w.id
                  AND we.deleted_at IS NULL
                  AND ws.deleted_at IS NULL
                  AND ws.is_completed = 1
                  AND ws.set_type != 'warmup'
              ) AS working_sets
       FROM workouts w
       WHERE w.is_completed = 1
         AND w.deleted_at IS NULL
         AND COALESCE(w.finished_at, w.started_at) >= ?
         AND COALESCE(w.finished_at, w.started_at) <= ?`,
      [queryFloor.toISOString(), queryCeil.toISOString()]
    );

    const aggByDate = new Map<string, { workouts: number; workingSets: number }>();
    for (const row of workoutRows) {
      const parsed = new Date(row.session_ts);
      if (Number.isNaN(parsed.getTime())) continue;
      if (parsed.getFullYear() !== targetYear) continue;
      const key = toLocalDateKey(parsed);
      const cur = aggByDate.get(key) ?? { workouts: 0, workingSets: 0 };
      cur.workouts += 1;
      cur.workingSets += row.working_sets ?? 0;
      aggByDate.set(key, cur);
    }

    const jan1 = new Date(targetYear, 0, 1);
    const dec31 = new Date(targetYear, 11, 31);
    const gridStartMonday = getStartOfWeekMonday(jan1);
    const dec31WeekMonday = getStartOfWeekMonday(dec31);

    const totalWeeks =
      Math.round(
        (dec31WeekMonday.getTime() - gridStartMonday.getTime()) /
          (7 * 24 * 60 * 60 * 1000)
      ) + 1;

    const startY = gridStartMonday.getFullYear();
    const startM = gridStartMonday.getMonth();
    const startD = gridStartMonday.getDate();

    const weeksGrid: HeatmapDayCell[][] = [];
    let totalWorkouts = 0;
    let totalWorkingSets = 0;
    let thisWeekWorkouts = 0;
    let currentWeekIndex = -1;

    for (let w = 0; w < totalWeeks; w++) {
      const col: HeatmapDayCell[] = [];
      for (let d = 0; d < 7; d++) {
        // Construct via calendar day offset to avoid DST hour-shift bugs
        const cellDate = new Date(startY, startM, startD + w * 7 + d);
        const isOutsideYear = cellDate.getFullYear() !== targetYear;
        const dateKey = toLocalDateKey(cellDate);
        const isFuture = !isOutsideYear && dateKey > todayKey;
        const isToday = !isOutsideYear && dateKey === todayKey;

        if (isToday) {
          currentWeekIndex = w;
        }

        const agg = !isOutsideYear && !isFuture ? aggByDate.get(dateKey) : undefined;
        const workoutCount = agg?.workouts ?? 0;
        const workingSetsCount = agg?.workingSets ?? 0;

        totalWorkouts += workoutCount;
        totalWorkingSets += workingSetsCount;
        if (
          targetYear === currentYear &&
          !isOutsideYear &&
          !isFuture &&
          dateKey >= currentMondayKey
        ) {
          thisWeekWorkouts += workoutCount;
        }

        col.push({
          dateKey,
          workoutCount,
          workingSetsCount,
          intensity: isOutsideYear
            ? 0
            : getIntensityLevel(workingSetsCount, workoutCount),
          isToday,
          isFuture,
          isOutsideYear,
        });
      }
      weeksGrid.push(col);
    }

    return {
      year: targetYear,
      availableYears,
      weeksGrid,
      totalWorkouts,
      totalWorkingSets,
      thisWeekWorkouts,
      currentWeekIndex,
    };
  },

  /**
   * Counts completed non-warmup sets per primary muscle group for the current week (Mon–Sun local time).
   */
  async getWeeklyMuscleGroupSets(): Promise<{
    stats: WeeklyMuscleSetStat[];
    totalWeeklySets: number;
    weekLabel: string;
  }> {
    const db = await getDatabase();
    const now = new Date();
    const monday = getStartOfWeekMonday(now);
    const sundayEnd = new Date(monday);
    sundayEnd.setDate(monday.getDate() + 6);
    sundayEnd.setHours(23, 59, 59, 999);

    // Query with 1-day padding and filter strictly by local week timestamps in JS for 100% timezone accuracy
    const padStart = new Date(monday.getTime() - 24 * 3600 * 1000).toISOString();

    const rows = await db.getAllAsync<{
      muscle_group: MuscleGroup;
      session_ts: string;
      set_count: number;
    }>(
      `SELECT e.muscle_group,
              COALESCE(w.finished_at, w.started_at) AS session_ts,
              COUNT(ws.id) AS set_count
       FROM workout_sets ws
       INNER JOIN workout_exercises we ON we.id = ws.workout_exercise_id
       INNER JOIN workouts w ON w.id = we.workout_id
       INNER JOIN exercises e ON e.id = we.exercise_id
       WHERE w.is_completed = 1
         AND w.deleted_at IS NULL
         AND we.deleted_at IS NULL
         AND ws.deleted_at IS NULL
         AND ws.is_completed = 1
         AND ws.set_type != 'warmup'
         AND COALESCE(w.finished_at, w.started_at) >= ?
       GROUP BY w.id, e.muscle_group`,
      [padStart]
    );

    const counts = new Map<MuscleGroup, number>();
    for (const mg of MUSCLE_GROUPS) {
      counts.set(mg, 0);
    }

    const monMs = monday.getTime();
    const sunMs = sundayEnd.getTime();
    let totalWeeklySets = 0;

    for (const r of rows) {
      const ts = new Date(r.session_ts).getTime();
      if (ts >= monMs && ts <= sunMs) {
        counts.set(r.muscle_group, (counts.get(r.muscle_group) ?? 0) + r.set_count);
        totalWeeklySets += r.set_count;
      }
    }

    const stats: WeeklyMuscleSetStat[] = MUSCLE_GROUPS.map((mg) => ({
      muscleGroup: mg,
      workingSets: counts.get(mg) ?? 0,
    })).sort((a, b) => b.workingSets - a.workingSets);

    const fmt = (d: Date) =>
      d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const weekLabel = `${fmt(monday)} – ${fmt(sundayEnd)}`;

    return { stats, totalWeeklySets, weekLabel };
  },

  async listExercisesForAnalytics(): Promise<AnalyticsExerciseOption[]> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<{
      id: string;
      name: string;
      muscle_group: MuscleGroup;
      equipment: Equipment;
      session_count: number;
      last_performed_at: string | null;
    }>(
      `SELECT e.id,
              e.name,
              e.muscle_group,
              e.equipment,
              COUNT(DISTINCT CASE
                WHEN w.is_completed = 1 AND w.deleted_at IS NULL AND ws.is_completed = 1 AND ws.set_type != 'warmup'
                THEN w.id
                ELSE NULL
              END) AS session_count,
              MAX(CASE
                WHEN w.is_completed = 1 AND w.deleted_at IS NULL AND ws.is_completed = 1 AND ws.set_type != 'warmup'
                THEN COALESCE(w.finished_at, w.started_at)
                ELSE NULL
              END) AS last_performed_at
       FROM exercises e
       LEFT JOIN workout_exercises we ON we.exercise_id = e.id AND we.deleted_at IS NULL
       LEFT JOIN workouts w ON w.id = we.workout_id AND w.deleted_at IS NULL
       LEFT JOIN workout_sets ws ON ws.workout_exercise_id = we.id AND ws.deleted_at IS NULL
       WHERE e.deleted_at IS NULL
       GROUP BY e.id
       ORDER BY session_count DESC, last_performed_at DESC, e.name COLLATE NOCASE ASC`
    );

    return rows;
  },

  async getExerciseAnalytics(exerciseId: string): Promise<ExerciseAnalyticsData> {
    const db = await getDatabase();

    const rows = await db.getAllAsync<{
      workout_id: string;
      workout_name: string;
      session_ts: string;
      set_id: string;
      set_order: number;
      set_type: SetType;
      weight_kg: number;
      reps: number;
      rir: number | null;
      is_pr_weight: number;
      is_pr_1rm: number;
      is_pr_volume: number;
    }>(
      `SELECT w.id AS workout_id,
              w.name AS workout_name,
              COALESCE(w.finished_at, w.started_at) AS session_ts,
              ws.id AS set_id,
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
       WHERE we.exercise_id = ?
         AND we.deleted_at IS NULL
         AND ws.deleted_at IS NULL
         AND ws.is_completed = 1
         AND ws.set_type != 'warmup'
         AND w.is_completed = 1
         AND w.deleted_at IS NULL
       ORDER BY COALESCE(w.finished_at, w.started_at) ASC, ws.set_order ASC`,
      [exerciseId]
    );

    const sessionMap = new Map<string, ExerciseSessionPoint>();
    let allTimeBestWeightKg = 0;
    let allTimeBestWeightReps = 0;
    let allTimeBest1RMKg = 0;
    let allTimeBestSessionVolumeKg = 0;

    for (const r of rows) {
      let session = sessionMap.get(r.workout_id);
      if (!session) {
        const dt = new Date(r.session_ts);
        session = {
          workoutId: r.workout_id,
          workoutName: r.workout_name,
          dateIso: r.session_ts,
          dateKey: Number.isNaN(dt.getTime()) ? r.session_ts.slice(0, 10) : toLocalDateKey(dt),
          best1RMKg: 0,
          heaviestWeightKg: 0,
          topSetReps: 0,
          sessionVolumeKg: 0,
          workingSets: [],
        };
        sessionMap.set(r.workout_id, session);
      }

      const e1rm = computeEpley1RM(r.weight_kg, r.reps);
      const vol = r.weight_kg * r.reps;

      if (e1rm > session.best1RMKg) {
        session.best1RMKg = Math.round(e1rm * 100) / 100;
      }
      if (
        r.weight_kg > session.heaviestWeightKg ||
        (r.weight_kg === session.heaviestWeightKg && r.reps > session.topSetReps)
      ) {
        session.heaviestWeightKg = r.weight_kg;
        session.topSetReps = r.reps;
      }
      session.sessionVolumeKg = Math.round((session.sessionVolumeKg + vol) * 100) / 100;

      session.workingSets.push({
        id: r.set_id,
        set_order: r.set_order,
        set_type: r.set_type,
        weight_kg: r.weight_kg,
        reps: r.reps,
        rir: r.rir,
        is_pr_weight: r.is_pr_weight === 1,
        is_pr_1rm: r.is_pr_1rm === 1,
        is_pr_volume: r.is_pr_volume === 1,
      });

      if (
        r.weight_kg > allTimeBestWeightKg ||
        (r.weight_kg === allTimeBestWeightKg && r.reps > allTimeBestWeightReps)
      ) {
        allTimeBestWeightKg = r.weight_kg;
        allTimeBestWeightReps = r.reps;
      }
      if (e1rm > allTimeBest1RMKg) {
        allTimeBest1RMKg = Math.round(e1rm * 100) / 100;
      }
    }

    const pointsChronological = Array.from(sessionMap.values());
    for (const pt of pointsChronological) {
      if (pt.sessionVolumeKg > allTimeBestSessionVolumeKg) {
        allTimeBestSessionVolumeKg = pt.sessionVolumeKg;
      }
    }

    return {
      exerciseId,
      allTimeBestWeightKg,
      allTimeBestWeightReps,
      allTimeBest1RMKg,
      allTimeBestSessionVolumeKg,
      pointsChronological,
    };
  },
};
