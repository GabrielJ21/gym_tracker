import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { ChevronLeft, Edit3, Pin, Play, Timer } from 'lucide-react-native';
import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../../../src/components/ui/Button';
import { ConfirmDialog } from '../../../src/components/ui/ConfirmDialog';
import { NumericText } from '../../../src/components/ui/NumericText';
import { STRINGS } from '../../../src/constants/strings';
import { routineRepo } from '../../../src/db/repositories/routineRepo';
import { useWorkoutStore } from '../../../src/store/useWorkoutStore';
import { useTheme } from '../../../src/theme/ThemeContext';
import type { RoutineWithExercises } from '../../../src/types/models';
import { formatRelativeDate, formatRepRange, formatRestDuration } from '../../../src/utils/format';

export default function RoutinePreviewScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { tokens } = useTheme();
  const session = useWorkoutStore((s) => s.session);
  const startNewWorkout = useWorkoutStore((s) => s.startNewWorkout);
  const setMinimized = useWorkoutStore((s) => s.setMinimized);

  const [routine, setRoutine] = useState<RoutineWithExercises | null>(null);
  const [loading, setLoading] = useState(true);
  const [conflictOpen, setConflictOpen] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (!id) return;
      let active = true;
      (async () => {
        try {
          const data = await routineRepo.getByIdWithExercises(id);
          if (active) setRoutine(data);
        } finally {
          if (active) setLoading(false);
        }
      })();
      return () => {
        active = false;
      };
    }, [id])
  );

  const supersetMap = useMemo(() => {
    const map = new Map<string, { color: string; label: string }>();
    if (!routine) return map;
    let idx = 0;
    for (const ex of routine.exercises) {
      if (ex.superset_group_id && !map.has(ex.superset_group_id)) {
        const color = tokens.supersetPalette[idx % tokens.supersetPalette.length];
        const letter = String.fromCharCode(65 + (idx % 26));
        map.set(ex.superset_group_id, { color, label: `Superset ${letter}` });
        idx++;
      }
    }
    return map;
  }, [routine, tokens.supersetPalette]);

  const totalSets = routine
    ? routine.exercises.reduce((sum, e) => sum + e.target_sets, 0)
    : 0;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: tokens.bg }]} edges={['top', 'bottom']}>
      {/* Header */}
      <View style={[styles.topBar, { borderBottomColor: tokens.border }]}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          style={({ pressed }) => [
            styles.iconBtn,
            { backgroundColor: pressed ? tokens.surfacePressed : tokens.surfaceElevated },
          ]}
        >
          <ChevronLeft size={20} color={tokens.textPrimary} />
        </Pressable>

        <Text style={[styles.headerTitle, { color: tokens.textPrimary }]} numberOfLines={1}>
          Routine Preview
        </Text>

        {routine ? (
          <Pressable
            onPress={() => router.push(`/routine/${routine.id}`)}
            hitSlop={10}
            style={({ pressed }) => [
              styles.editBtn,
              { backgroundColor: pressed ? tokens.surfacePressed : tokens.surfaceElevated },
            ]}
          >
            <Edit3 size={15} color={tokens.textPrimary} />
            <Text style={[styles.editBtnText, { color: tokens.textPrimary }]}>
              {STRINGS.common.edit}
            </Text>
          </Pressable>
        ) : (
          <View style={styles.placeholderRight} />
        )}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={tokens.accent} />
        </View>
      ) : !routine ? (
        <View style={styles.center}>
          <Text style={{ color: tokens.textSecondary }}>Routine not found.</Text>
        </View>
      ) : (
        <>
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Hero Summary */}
            <View
              style={[
                styles.heroCard,
                { backgroundColor: tokens.surface, borderColor: tokens.border },
              ]}
            >
              <View
                style={[
                  styles.accentDot,
                  { backgroundColor: routine.color_accent || tokens.accent },
                ]}
              />
              <Text style={[styles.routineTitle, { color: tokens.textPrimary }]}>
                {routine.name}
              </Text>
              {routine.description ? (
                <Text style={[styles.routineDesc, { color: tokens.textSecondary }]}>
                  {routine.description}
                </Text>
              ) : null}

              <View style={styles.metricsRow}>
                <View style={[styles.metricBox, { backgroundColor: tokens.surfaceElevated }]}>
                  <NumericText style={[styles.metricVal, { color: tokens.textPrimary }]}>
                    {routine.exercises.length}
                  </NumericText>
                  <Text style={[styles.metricLabel, { color: tokens.textMuted }]}>Exercises</Text>
                </View>

                <View style={[styles.metricBox, { backgroundColor: tokens.surfaceElevated }]}>
                  <NumericText style={[styles.metricVal, { color: tokens.textPrimary }]}>
                    {totalSets}
                  </NumericText>
                  <Text style={[styles.metricLabel, { color: tokens.textMuted }]}>
                    Working Sets
                  </Text>
                </View>

                <View style={[styles.metricBox, { backgroundColor: tokens.surfaceElevated }]}>
                  <Text
                    style={[styles.metricValSmall, { color: tokens.textPrimary }]}
                    numberOfLines={1}
                  >
                    {formatRelativeDate(routine.last_performed_at)}
                  </Text>
                  <Text style={[styles.metricLabel, { color: tokens.textMuted }]}>Last Done</Text>
                </View>
              </View>
            </View>

            {/* Exercise Sequence */}
            <View style={styles.listStack}>
              {routine.exercises.map((item, idx) => {
                const ss = item.superset_group_id
                  ? supersetMap.get(item.superset_group_id) ?? null
                  : null;
                const restSec = item.rest_seconds ?? item.default_rest_seconds;

                return (
                  <View
                    key={item.id}
                    style={[
                      styles.exerciseCard,
                      {
                        backgroundColor: tokens.surface,
                        borderColor: ss?.color ?? tokens.border,
                      },
                    ]}
                  >
                    {ss ? <View style={[styles.ssBar, { backgroundColor: ss.color }]} /> : null}
                    <View style={styles.exerciseInner}>
                      <View style={styles.exTopRow}>
                        <View
                          style={[styles.orderCircle, { backgroundColor: tokens.surfaceElevated }]}
                        >
                          <NumericText
                            style={[styles.orderText, { color: tokens.textSecondary }]}
                          >
                            {idx + 1}
                          </NumericText>
                        </View>
                        <View style={styles.exNameBlock}>
                          <Text style={[styles.exName, { color: tokens.textPrimary }]}>
                            {item.exercise_name}
                          </Text>
                          <Text style={[styles.exSub, { color: tokens.textMuted }]}>
                            {item.muscle_group} • {item.equipment}
                          </Text>
                        </View>
                        {ss ? (
                          <View
                            style={[
                              styles.ssTag,
                              { backgroundColor: tokens.surfaceElevated, borderColor: ss.color },
                            ]}
                          >
                            <Text style={[styles.ssTagText, { color: ss.color }]}>{ss.label}</Text>
                          </View>
                        ) : null}
                      </View>

                      <View style={styles.prescriptionRow}>
                        <NumericText style={[styles.prescriptionText, { color: tokens.accent }]}>
                          {item.target_sets} ×{' '}
                          {formatRepRange(item.target_rep_min, item.target_rep_max)}{' '}
                          {STRINGS.common.reps}
                        </NumericText>

                        <View style={styles.restPill}>
                          <Timer size={12} color={tokens.textMuted} />
                          <NumericText style={[styles.restText, { color: tokens.textSecondary }]}>
                            {formatRestDuration(restSec)}
                          </NumericText>
                        </View>
                      </View>

                      {item.pinned_note ? (
                        <View
                          style={[
                            styles.pinnedBanner,
                            { backgroundColor: tokens.surfaceElevated },
                          ]}
                        >
                          <Pin size={12} color={tokens.warning} />
                          <Text style={[styles.pinnedText, { color: tokens.warning }]}>
                            {item.pinned_note}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  </View>
                );
              })}
            </View>
          </ScrollView>

          <View
            style={[
              styles.bottomBar,
              { backgroundColor: tokens.bg, borderTopColor: tokens.border },
            ]}
          >
            <Button
              label={
                session && session.workout.routine_id === routine.id
                  ? 'Resume Workout'
                  : `${STRINGS.workoutHub.startRoutine} Workout`
              }
              onPress={async () => {
                if (session) {
                  if (session.workout.routine_id === routine.id) {
                    setMinimized(false);
                    router.push('/workout/active');
                    return;
                  }
                  setConflictOpen(true);
                  return;
                }
                await startNewWorkout({ routineId: routine.id, name: routine.name });
                router.push('/workout/active');
              }}
              icon={<Play size={16} color={tokens.accentText} fill={tokens.accentText} />}
              fullWidth
              size="lg"
            />
          </View>

          <ConfirmDialog
            visible={conflictOpen}
            title={STRINGS.workoutHub.activeConflictTitle}
            message={STRINGS.workoutHub.activeConflictBody(session?.workout.name ?? 'Workout')}
            confirmLabel={STRINGS.workoutHub.discardAndStartNew}
            destructive
            onConfirm={async () => {
              setConflictOpen(false);
              await startNewWorkout({ routineId: routine.id, name: routine.name });
              router.push('/workout/active');
            }}
            onCancel={() => setConflictOpen(false)}
          />
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    height: 38,
    borderRadius: 12,
  },
  editBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  placeholderRight: {
    width: 60,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    padding: 18,
    paddingBottom: 32,
  },
  heroCard: {
    padding: 18,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 18,
  },
  accentDot: {
    width: 28,
    height: 5,
    borderRadius: 3,
    marginBottom: 10,
  },
  routineTitle: {
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  routineDesc: {
    fontSize: 14,
    marginTop: 4,
    lineHeight: 20,
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  metricBox: {
    flex: 1,
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderRadius: 13,
    alignItems: 'center',
  },
  metricVal: {
    fontSize: 18,
    fontWeight: '800',
  },
  metricValSmall: {
    fontSize: 13,
    fontWeight: '800',
    marginTop: 3,
    marginBottom: 2,
  },
  metricLabel: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  listStack: {
    gap: 10,
  },
  exerciseCard: {
    flexDirection: 'row',
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  ssBar: {
    width: 5,
  },
  exerciseInner: {
    flex: 1,
    padding: 15,
  },
  exTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  orderCircle: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orderText: {
    fontSize: 12,
    fontWeight: '800',
  },
  exNameBlock: {
    flex: 1,
  },
  exName: {
    fontSize: 15,
    fontWeight: '800',
  },
  exSub: {
    fontSize: 12,
    marginTop: 2,
  },
  ssTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 7,
    borderWidth: StyleSheet.hairlineWidth,
  },
  ssTagText: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  prescriptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingLeft: 39,
  },
  prescriptionText: {
    fontSize: 14,
    fontWeight: '800',
  },
  restPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  restText: {
    fontSize: 12,
    fontWeight: '700',
  },
  pinnedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    marginLeft: 39,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 9,
  },
  pinnedText: {
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  bottomBar: {
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
