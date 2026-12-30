import { useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BodyweightSection } from '../../src/components/progress/BodyweightSection';
import { ExerciseAnalyticsSection } from '../../src/components/progress/ExerciseAnalyticsSection';
import { WeeklyMuscleSetsCard } from '../../src/components/progress/WeeklyMuscleSetsCard';
import { MUSCLE_GROUPS } from '../../src/constants/config';
import { STRINGS } from '../../src/constants/strings';
import { analyticsRepo } from '../../src/db/repositories/analyticsRepo';
import {
  bodyweightRepo,
  type BodyweightTrendPoint,
} from '../../src/db/repositories/bodyweightRepo';
import { useSettingsStore } from '../../src/store/useSettingsStore';
import { useWorkoutStore } from '../../src/store/useWorkoutStore';
import { useTheme } from '../../src/theme/ThemeContext';
import type {
  AnalyticsExerciseOption,
  BodyweightLog,
  ExerciseAnalyticsData,
  WeeklyMuscleSetStat,
} from '../../src/types/models';

const EMPTY_WEEKLY_STATS: WeeklyMuscleSetStat[] = MUSCLE_GROUPS.map((mg) => ({
  muscleGroup: mg,
  workingSets: 0,
}));

export default function ProgressScreen() {
  const { tokens } = useTheme();
  const unit = useSettingsStore((s) => s.settings.weight_unit);
  const activeSession = useWorkoutStore((s) => s.session);

  const [loading, setLoading] = useState(true);
  const [weeklyData, setWeeklyData] = useState<{
    stats: WeeklyMuscleSetStat[];
    totalWeeklySets: number;
    weekLabel: string;
  }>({
    stats: EMPTY_WEEKLY_STATS,
    totalWeeklySets: 0,
    weekLabel: '',
  });

  const [exerciseOptions, setExerciseOptions] = useState<AnalyticsExerciseOption[]>([]);
  const [selectedExerciseId, setSelectedExerciseId] = useState<string | null>(null);
  const selectedIdRef = useRef<string | null>(null);
  selectedIdRef.current = selectedExerciseId;

  const [exerciseAnalytics, setExerciseAnalytics] =
    useState<ExerciseAnalyticsData | null>(null);

  const [bodyweightLogs, setBodyweightLogs] = useState<BodyweightLog[]>([]);
  const [bodyweightTrend, setBodyweightTrend] = useState<BodyweightTrendPoint[]>([]);

  const loadBodyweight = useCallback(async () => {
    const [logs, trend] = await Promise.all([
      bodyweightRepo.listLogs(180),
      bodyweightRepo.getTrendWithMovingAverage(90),
    ]);
    setBodyweightLogs(logs);
    setBodyweightTrend(trend);
  }, []);

  const loadAllAnalytics = useCallback(async () => {
    try {
      const [weekly, options, logs, trend] = await Promise.all([
        analyticsRepo.getWeeklyMuscleGroupSets(),
        analyticsRepo.listExercisesForAnalytics(),
        bodyweightRepo.listLogs(180),
        bodyweightRepo.getTrendWithMovingAverage(90),
      ]);

      setWeeklyData(weekly);
      setExerciseOptions(options);
      setBodyweightLogs(logs);
      setBodyweightTrend(trend);

      const currentId = selectedIdRef.current;
      const stillExists =
        currentId != null ? options.find((o) => o.id === currentId) : undefined;
      // If current selection has 0 logs and a newly logged exercise now has history, or if nothing is selected yet, pick top prioritized option
      const nextSelected =
        stillExists && (stillExists.session_count > 0 || (options[0]?.session_count ?? 0) === 0)
          ? stillExists
          : options[0] ?? null;

      if (nextSelected) {
        setSelectedExerciseId(nextSelected.id);
        const exData = await analyticsRepo.getExerciseAnalytics(nextSelected.id);
        setExerciseAnalytics(exData);
      } else {
        setSelectedExerciseId(null);
        setExerciseAnalytics(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadAllAnalytics();
    }, [loadAllAnalytics])
  );

  // Refresh automatically whenever an active workout completes
  useEffect(() => {
    if (!activeSession) {
      loadAllAnalytics();
    }
  }, [activeSession, loadAllAnalytics]);

  const handleSelectExercise = useCallback(async (option: AnalyticsExerciseOption) => {
    setSelectedExerciseId(option.id);
    const data = await analyticsRepo.getExerciseAnalytics(option.id);
    setExerciseAnalytics(data);
  }, []);

  const handleSaveBodyweight = useCallback(
    async (loggedDate: string, weightKg: number, note: string | null) => {
      await bodyweightRepo.addOrUpdateDailyLog(loggedDate, weightKg, note);
      await loadBodyweight();
    },
    [loadBodyweight]
  );

  const handleDeleteBodyweight = useCallback(
    async (id: string) => {
      await bodyweightRepo.softDeleteLog(id);
      await loadBodyweight();
    },
    [loadBodyweight]
  );

  const selectedExercise =
    exerciseOptions.find((o) => o.id === selectedExerciseId) ?? exerciseOptions[0] ?? null;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: tokens.bg }]} edges={['top']}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          activeSession ? styles.scrollWithMiniBar : null,
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.screenTitle, { color: tokens.textPrimary }]}>
          {STRINGS.progress.title}
        </Text>

        {loading && exerciseOptions.length === 0 ? (
          <View style={styles.loaderWrap}>
            <ActivityIndicator size="large" color={tokens.accent} />
          </View>
        ) : (
          <View style={styles.sectionsStack}>
            {/* 1. Weekly Working Sets per Muscle Group (Mon–Sun, Warm-ups Excluded) */}
            <WeeklyMuscleSetsCard
              stats={weeklyData.stats}
              totalWeeklySets={weeklyData.totalWeeklySets}
              weekLabel={weeklyData.weekLabel}
            />

            {/* 2. Per-Exercise Analytics (1RM, Top Set, Session Volume, PR Cards & History) */}
            <ExerciseAnalyticsSection
              options={exerciseOptions}
              selectedExercise={selectedExercise}
              analytics={exerciseAnalytics}
              unit={unit}
              onSelectExercise={handleSelectExercise}
            />

            {/* 3. Bodyweight Tracker (Daily Weigh-Ins + 7-Day Moving Average + Recent Logs) */}
            <BodyweightSection
              logs={bodyweightLogs}
              trendPoints={bodyweightTrend}
              unit={unit}
              onSaveLog={handleSaveBodyweight}
              onDeleteLog={handleDeleteBodyweight}
            />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 38,
  },
  scrollWithMiniBar: {
    paddingBottom: 112,
  },
  screenTitle: {
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: -0.7,
    marginBottom: 16,
  },
  loaderWrap: {
    paddingVertical: 64,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionsStack: {
    gap: 18,
  },
});
