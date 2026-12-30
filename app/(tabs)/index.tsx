import * as Haptics from 'expo-haptics';
import { router, useFocusEffect } from 'expo-router';
import { BookOpen, Dumbbell, Plus, Sparkles, Zap } from 'lucide-react-native';
import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RoutineCard } from '../../src/components/routines/RoutineCard';
import { Button } from '../../src/components/ui/Button';
import { ConfirmDialog } from '../../src/components/ui/ConfirmDialog';
import { NumericText } from '../../src/components/ui/NumericText';
import { STRINGS } from '../../src/constants/strings';
import { routineRepo } from '../../src/db/repositories/routineRepo';
import { useWorkoutStore } from '../../src/store/useWorkoutStore';
import { useTheme } from '../../src/theme/ThemeContext';
import type { RoutineSummary } from '../../src/types/models';

export default function WorkoutHubScreen() {
  const { tokens } = useTheme();
  const session = useWorkoutStore((s) => s.session);
  const startNewWorkout = useWorkoutStore((s) => s.startNewWorkout);
  const setMinimized = useWorkoutStore((s) => s.setMinimized);

  const [routines, setRoutines] = useState<RoutineSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingStarters, setLoadingStarters] = useState(false);
  const [routineToDelete, setRoutineToDelete] = useState<RoutineSummary | null>(null);
  const [pendingStartRequest, setPendingStartRequest] = useState<{
    routineId: string | null;
    name?: string;
  } | null>(null);

  const fetchRoutines = useCallback(async () => {
    try {
      const list = await routineRepo.listSummaries();
      setRoutines(list);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchRoutines();
    }, [fetchRoutines])
  );

  // Also refresh routine "Last performed" dates whenever an active workout finishes
  React.useEffect(() => {
    if (!session) {
      fetchRoutines();
    }
  }, [session, fetchRoutines]);

  const launchOrConfirmStart = async (req: { routineId: string | null; name?: string }) => {
    if (session) {
      // If tapping the exact same active routine or empty workout, simply expand it
      if (session.workout.routine_id === req.routineId) {
        setMinimized(false);
        router.push('/workout/active');
        return;
      }
      setPendingStartRequest(req);
      return;
    }

    await startNewWorkout(req);
    router.push('/workout/active');
  };

  const handleStartEmptyWorkout = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    launchOrConfirmStart({ routineId: null });
  };

  const handleStartRoutine = (routine: RoutineSummary) => {
    launchOrConfirmStart({ routineId: routine.id, name: routine.name });
  };

  const handleConfirmReplaceActive = async () => {
    if (!pendingStartRequest) return;
    const req = pendingStartRequest;
    setPendingStartRequest(null);
    await startNewWorkout(req);
    router.push('/workout/active');
  };

  const handleLoadStarterRoutines = async () => {
    setLoadingStarters(true);
    try {
      await routineRepo.loadStarterRoutines();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      await fetchRoutines();
    } finally {
      setLoadingStarters(false);
    }
  };

  const handleDuplicate = async (routine: RoutineSummary) => {
    await routineRepo.duplicateRoutine(routine.id);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    await fetchRoutines();
  };

  const handleConfirmDelete = async () => {
    if (!routineToDelete) return;
    await routineRepo.softDeleteRoutine(routineToDelete.id);
    setRoutineToDelete(null);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    await fetchRoutines();
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: tokens.bg }]} edges={['top']}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          session ? styles.scrollContentWithMiniBar : null,
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Top App Bar */}
        <View style={styles.headerRow}>
          <View>
            <Text style={[styles.greeting, { color: tokens.textMuted }]}>
              {STRINGS.workoutHub.greetingSubtitle}
            </Text>
            <Text style={[styles.appName, { color: tokens.textPrimary }]}>
              {STRINGS.appName}
            </Text>
          </View>

          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              router.push('/exercises');
            }}
            style={({ pressed }) => [
              styles.libraryBtn,
              {
                backgroundColor: pressed ? tokens.surfacePressed : tokens.surfaceElevated,
                borderColor: tokens.border,
              },
            ]}
          >
            <BookOpen size={16} color={tokens.accent} />
            <Text style={[styles.libraryBtnText, { color: tokens.textPrimary }]}>
              {STRINGS.workoutHub.browseExercises}
            </Text>
          </Pressable>
        </View>

        {/* Quick Start Empty Workout Hero CTA */}
        <Pressable
          onPress={handleStartEmptyWorkout}
          style={({ pressed }) => [
            styles.quickStartCard,
            {
              backgroundColor: tokens.surfaceElevated,
              borderColor: tokens.accent,
              opacity: pressed ? 0.92 : 1,
            },
          ]}
        >
          <View style={[styles.quickStartIconWrap, { backgroundColor: tokens.accent }]}>
            <Zap size={22} color={tokens.accentText} fill={tokens.accentText} />
          </View>
          <View style={styles.quickStartCopy}>
            <Text style={[styles.quickStartTitle, { color: tokens.textPrimary }]}>
              {session && session.workout.routine_id === null
                ? 'Resume Empty Workout'
                : STRINGS.workoutHub.startEmptyWorkout}
            </Text>
            <Text style={[styles.quickStartSub, { color: tokens.textSecondary }]}>
              {STRINGS.workoutHub.startEmptySubtitle}
            </Text>
          </View>
          <View style={[styles.plusCircle, { backgroundColor: tokens.accentSoft }]}>
            <Plus size={19} color={tokens.accent} strokeWidth={2.6} />
          </View>
        </Pressable>

        {/* My Routines Section Header */}
        <View style={styles.sectionHeader}>
          <View style={styles.sectionTitleGroup}>
            <Text style={[styles.sectionTitle, { color: tokens.textPrimary }]}>
              {STRINGS.workoutHub.routinesTitle}
            </Text>
            {routines.length > 0 ? (
              <View style={[styles.countPill, { backgroundColor: tokens.surfaceElevated }]}>
                <NumericText style={[styles.countPillText, { color: tokens.textSecondary }]}>
                  {routines.length}
                </NumericText>
              </View>
            ) : null}
          </View>

          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              router.push('/routine/new');
            }}
            style={({ pressed }) => [
              styles.newRoutinePill,
              { backgroundColor: pressed ? tokens.surfacePressed : tokens.accentSoft },
            ]}
          >
            <Plus size={15} color={tokens.accent} strokeWidth={2.8} />
            <Text style={[styles.newRoutineText, { color: tokens.accent }]}>
              {STRINGS.workoutHub.newRoutine}
            </Text>
          </Pressable>
        </View>

        {/* Routines List or Empty State */}
        {!loading && routines.length === 0 ? (
          <View
            style={[
              styles.emptyStateCard,
              { backgroundColor: tokens.surface, borderColor: tokens.border },
            ]}
          >
            <View style={[styles.emptyIconCircle, { backgroundColor: tokens.accentSoft }]}>
              <Dumbbell size={26} color={tokens.accent} />
            </View>
            <Text style={[styles.emptyTitle, { color: tokens.textPrimary }]}>
              {STRINGS.workoutHub.emptyRoutinesTitle}
            </Text>
            <Text style={[styles.emptySubtitle, { color: tokens.textSecondary }]}>
              {STRINGS.workoutHub.emptyRoutinesSubtitle}
            </Text>

            <View style={styles.emptyBtnStack}>
              <Button
                label={STRINGS.workoutHub.newRoutine}
                onPress={() => router.push('/routine/new')}
                icon={<Plus size={18} color={tokens.accentText} strokeWidth={2.8} />}
                fullWidth
                size="lg"
              />
              <Button
                label={STRINGS.workoutHub.loadStarterRoutines}
                onPress={handleLoadStarterRoutines}
                loading={loadingStarters}
                variant="soft"
                icon={<Sparkles size={16} color={tokens.accent} />}
                fullWidth
                size="md"
              />
            </View>
          </View>
        ) : (
          <View style={styles.routineList}>
            {routines.map((routine) => (
              <RoutineCard
                key={routine.id}
                routine={routine}
                onStart={handleStartRoutine}
                onPreview={(r) => router.push(`/routine/preview/${r.id}`)}
                onEdit={(r) => router.push(`/routine/${r.id}`)}
                onDuplicate={handleDuplicate}
                onDelete={(r) => setRoutineToDelete(r)}
              />
            ))}
          </View>
        )}
      </ScrollView>

      <ConfirmDialog
        visible={Boolean(routineToDelete)}
        title={STRINGS.workoutHub.deleteRoutineTitle}
        message={STRINGS.workoutHub.deleteRoutineBody}
        confirmLabel={STRINGS.common.delete}
        destructive
        onConfirm={handleConfirmDelete}
        onCancel={() => setRoutineToDelete(null)}
      />

      <ConfirmDialog
        visible={Boolean(pendingStartRequest)}
        title={STRINGS.workoutHub.activeConflictTitle}
        message={STRINGS.workoutHub.activeConflictBody(session?.workout.name ?? 'Workout')}
        confirmLabel={STRINGS.workoutHub.discardAndStartNew}
        destructive
        onConfirm={handleConfirmReplaceActive}
        onCancel={() => setPendingStartRequest(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 36,
  },
  scrollContentWithMiniBar: {
    paddingBottom: 112,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  greeting: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.9,
  },
  appName: {
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: -0.8,
    marginTop: 2,
  },
  libraryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 13,
    height: 40,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  libraryBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  quickStartCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    gap: 14,
  },
  quickStartIconWrap: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickStartCopy: {
    flex: 1,
  },
  quickStartTitle: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  quickStartSub: {
    fontSize: 13,
    marginTop: 2,
  },
  plusCircle: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 28,
    marginBottom: 14,
  },
  sectionTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  countPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  countPillText: {
    fontSize: 12,
    fontWeight: '800',
  },
  newRoutinePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 11,
  },
  newRoutineText: {
    fontSize: 13,
    fontWeight: '800',
  },
  emptyStateCard: {
    padding: 24,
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
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 22,
  },
  emptyBtnStack: {
    width: '100%',
    gap: 10,
  },
  routineList: {
    gap: 13,
  },
});
