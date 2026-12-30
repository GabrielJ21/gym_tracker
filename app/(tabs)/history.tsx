import * as Haptics from 'expo-haptics';
import { router, useFocusEffect } from 'expo-router';
import { Award, CalendarClock, ChevronRight, Clock, Dumbbell } from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ConsistencyHeatmap } from '../../src/components/history/ConsistencyHeatmap';
import { Button } from '../../src/components/ui/Button';
import { NumericText } from '../../src/components/ui/NumericText';
import { STRINGS } from '../../src/constants/strings';
import { analyticsRepo } from '../../src/db/repositories/analyticsRepo';
import { workoutRepo } from '../../src/db/repositories/workoutRepo';
import { useSettingsStore } from '../../src/store/useSettingsStore';
import { useWorkoutStore } from '../../src/store/useWorkoutStore';
import { useTheme } from '../../src/theme/ThemeContext';
import type {
  CompletedWorkoutSummary,
  YearlyConsistencyHeatmapData,
} from '../../src/types/models';
import { formatRelativeDate } from '../../src/utils/format';
import { formatWeight } from '../../src/utils/units';

function formatWorkoutDurationShort(seconds: number): string {
  const mins = Math.max(1, Math.round(seconds / 60));
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

export default function HistoryScreen() {
  const { tokens } = useTheme();
  const unit = useSettingsStore((s) => s.settings.weight_unit);
  const activeSession = useWorkoutStore((s) => s.session);

  const [selectedYear, setSelectedYear] = useState<number>(() => new Date().getFullYear());
  const [heatmap, setHeatmap] = useState<YearlyConsistencyHeatmapData>(() => ({
    year: new Date().getFullYear(),
    availableYears: [new Date().getFullYear()],
    weeksGrid: [],
    totalWorkouts: 0,
    totalWorkingSets: 0,
    thisWeekWorkouts: 0,
    currentWeekIndex: -1,
  }));
  const [workouts, setWorkouts] = useState<CompletedWorkoutSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const loadHistory = useCallback(async (yearToLoad: number) => {
    try {
      const [hm, feed] = await Promise.all([
        analyticsRepo.getYearlyConsistencyHeatmap(yearToLoad),
        workoutRepo.listCompletedWorkoutSummaries(120),
      ]);
      setHeatmap(hm);
      setWorkouts(feed);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadHistory(selectedYear);
    }, [loadHistory, selectedYear])
  );

  // Refresh automatically whenever an active workout completes
  useEffect(() => {
    if (!activeSession) {
      loadHistory(selectedYear);
    }
  }, [activeSession, loadHistory, selectedYear]);

  const handleSelectYear = useCallback(
    async (nextYear: number) => {
      setSelectedYear(nextYear);
      const hm = await analyticsRepo.getYearlyConsistencyHeatmap(nextYear);
      setHeatmap(hm);
    },
    []
  );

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
          {STRINGS.history.title}
        </Text>

        {/* Full-Year Scrollable Consistency Heatmap */}
        {heatmap.weeksGrid.length > 0 ? (
          <ConsistencyHeatmap
            year={heatmap.year}
            availableYears={heatmap.availableYears}
            weeksGrid={heatmap.weeksGrid}
            totalWorkouts={heatmap.totalWorkouts}
            totalWorkingSets={heatmap.totalWorkingSets}
            thisWeekWorkouts={heatmap.thisWeekWorkouts}
            currentWeekIndex={heatmap.currentWeekIndex}
            onSelectYear={handleSelectYear}
          />
        ) : null}

        {/* Chronological Completed Workouts Feed */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: tokens.textPrimary }]}>
            {STRINGS.history.feedTitle}
          </Text>
          {workouts.length > 0 ? (
            <View style={[styles.countBadge, { backgroundColor: tokens.surfaceElevated }]}>
              <NumericText style={[styles.countBadgeText, { color: tokens.textSecondary }]}>
                {workouts.length}
              </NumericText>
            </View>
          ) : null}
        </View>

        {!loading && workouts.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: tokens.surface, borderColor: tokens.border },
            ]}
          >
            <View style={[styles.emptyIconCircle, { backgroundColor: tokens.accentSoft }]}>
              <CalendarClock size={26} color={tokens.accent} />
            </View>
            <Text style={[styles.emptyTitle, { color: tokens.textPrimary }]}>
              {STRINGS.history.emptyTitle}
            </Text>
            <Text style={[styles.emptySub, { color: tokens.textSecondary }]}>
              {STRINGS.history.emptySubtitle}
            </Text>
            <Button
              label={STRINGS.history.startFirstCta}
              onPress={() => router.navigate('/(tabs)')}
            />
          </View>
        ) : (
          <View style={styles.feedStack}>
            {workouts.map((w) => {
              const sessionTs = w.finished_at ?? w.started_at;
              const dt = new Date(sessionTs);
              const timeStr = Number.isNaN(dt.getTime())
                ? ''
                : dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
              const previewNames =
                w.exercise_names.length > 0
                  ? w.exercise_names.slice(0, 3).join(' • ') +
                    (w.exercise_names.length > 3 ? ` +${w.exercise_names.length - 3}` : '')
                  : 'No exercises';

              return (
                <Pressable
                  key={w.id}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    router.push(`/history/${w.id}`);
                  }}
                  style={({ pressed }) => [
                    styles.workoutCard,
                    {
                      backgroundColor: pressed ? tokens.surfacePressed : tokens.surface,
                      borderColor: tokens.border,
                    },
                  ]}
                >
                  <View style={styles.cardTopRow}>
                    <View style={styles.titleWrap}>
                      <Text style={[styles.dateText, { color: tokens.textMuted }]}>
                        {formatRelativeDate(sessionTs)}
                        {timeStr ? ` • ${timeStr}` : ''}
                      </Text>
                      <Text
                        style={[styles.workoutName, { color: tokens.textPrimary }]}
                        numberOfLines={1}
                      >
                        {w.name}
                      </Text>
                    </View>

                    {w.pr_count > 0 ? (
                      <View style={[styles.prPill, { backgroundColor: tokens.accentSoft }]}>
                        <Award size={12} color={tokens.accent} />
                        <NumericText style={[styles.prPillText, { color: tokens.accent }]}>
                          {w.pr_count} {w.pr_count === 1 ? 'PR' : 'PRs'}
                        </NumericText>
                      </View>
                    ) : null}

                    <ChevronRight size={18} color={tokens.textMuted} />
                  </View>

                  {w.muscle_groups.length > 0 ? (
                    <View style={styles.muscleRow}>
                      {w.muscle_groups.slice(0, 5).map((mg) => (
                        <View
                          key={mg}
                          style={[
                            styles.muscleTag,
                            {
                              backgroundColor: tokens.surfaceElevated,
                              borderColor: tokens.border,
                            },
                          ]}
                        >
                          <Text style={[styles.muscleTagText, { color: tokens.textSecondary }]}>
                            {mg}
                          </Text>
                        </View>
                      ))}
                    </View>
                  ) : null}

                  <Text
                    style={[styles.exercisePreview, { color: tokens.textMuted }]}
                    numberOfLines={1}
                  >
                    {previewNames}
                  </Text>

                  <View style={[styles.metricsBar, { borderTopColor: tokens.border }]}>
                    <View style={styles.metricItem}>
                      <Clock size={13} color={tokens.textMuted} />
                      <NumericText style={[styles.metricValue, { color: tokens.textPrimary }]}>
                        {formatWorkoutDurationShort(w.duration_seconds)}
                      </NumericText>
                    </View>

                    <View style={styles.metricItem}>
                      <Dumbbell size={13} color={tokens.textMuted} />
                      <NumericText style={[styles.metricValue, { color: tokens.textPrimary }]}>
                        {w.working_set_count} {STRINGS.common.sets}
                      </NumericText>
                    </View>

                    <View style={styles.metricItemRight}>
                      <NumericText style={[styles.volumeValue, { color: tokens.accent }]}>
                        {formatWeight(w.total_volume_kg, unit)}
                      </NumericText>
                    </View>
                  </View>
                </Pressable>
              );
            })}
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
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 24,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  countBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  countBadgeText: {
    fontSize: 12,
    fontWeight: '800',
  },
  emptyCard: {
    padding: 26,
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
  },
  emptyIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 6,
  },
  emptySub: {
    fontSize: 13.5,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  feedStack: {
    gap: 12,
  },
  workoutCard: {
    borderRadius: 18,
    padding: 15,
    borderWidth: StyleSheet.hairlineWidth,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  titleWrap: {
    flex: 1,
  },
  dateText: {
    fontSize: 11.5,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  workoutName: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.2,
    marginTop: 2,
  },
  prPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  prPillText: {
    fontSize: 11,
    fontWeight: '800',
  },
  muscleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
  muscleTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 7,
    borderWidth: StyleSheet.hairlineWidth,
  },
  muscleTagText: {
    fontSize: 11,
    fontWeight: '700',
  },
  exercisePreview: {
    fontSize: 12,
    marginTop: 9,
  },
  metricsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 11,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 16,
  },
  metricItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  metricValue: {
    fontSize: 13,
    fontWeight: '700',
  },
  metricItemRight: {
    flex: 1,
    alignItems: 'flex-end',
  },
  volumeValue: {
    fontSize: 13.5,
    fontWeight: '800',
  },
});
