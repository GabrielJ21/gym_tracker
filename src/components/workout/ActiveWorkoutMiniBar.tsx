import * as Haptics from 'expo-haptics';
import { router, usePathname } from 'expo-router';
import { ChevronUp, Timer } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { AppState, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { STRINGS } from '../../constants/strings';
import { useWorkoutStore } from '../../store/useWorkoutStore';
import { useTheme } from '../../theme/ThemeContext';
import { formatTimerClock } from '../../utils/format';
import { NumericText } from '../ui/NumericText';

/**
 * Persistent Spotify-style floating Active Workout Mini-Bar rendered above bottom tabs
 * whenever an active workout is minimized.
 */
export function ActiveWorkoutMiniBar() {
  const { tokens } = useTheme();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();

  const session = useWorkoutStore((s) => s.session);
  const restTimer = useWorkoutStore((s) => s.restTimer);
  const setMinimized = useWorkoutStore((s) => s.setMinimized);
  const reconcileRestTimer = useWorkoutStore((s) => s.reconcileRestTimer);

  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        setNowMs(Date.now());
        reconcileRestTimer();
      }
    });
    return () => sub.remove();
  }, [reconcileRestTimer]);

  useEffect(() => {
    if (!session) return;
    setNowMs(Date.now());
    const interval = setInterval(() => {
      setNowMs(Date.now());
      reconcileRestTimer();
    }, 1000);
    return () => clearInterval(interval);
  }, [session, reconcileRestTimer]);

  // Hide mini-bar when no active session or while already on /workout/active
  if (!session || pathname.startsWith('/workout/active')) {
    return null;
  }

  const startedMs = new Date(session.workout.started_at).getTime();
  const elapsedSec = Math.max(
    0,
    Math.floor((nowMs - (Number.isNaN(startedMs) ? nowMs : startedMs)) / 1000)
  );

  const restRemainingMs = restTimer.endTimestamp
    ? Math.max(0, restTimer.endTimestamp - nowMs)
    : 0;
  const restRemainingSec = Math.ceil(restRemainingMs / 1000);
  const restProgress =
    restTimer.endTimestamp && restTimer.totalDurationSeconds > 0
      ? Math.max(0, Math.min(1, restRemainingMs / (restTimer.totalDurationSeconds * 1000)))
      : 0;

  const completedSets = session.exercises.reduce(
    (sum, ex) => sum + ex.sets.filter((s) => s.is_completed).length,
    0
  );

  // Position cleanly right above the bottom tab bar
  const tabBarHeight = Platform.OS === 'ios' ? 54 + Math.max(insets.bottom, 20) : 66;

  return (
    <View
      pointerEvents="box-none"
      style={[styles.hostOverlay, { bottom: tabBarHeight + 8 }]}
    >
      <Pressable
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          setMinimized(false);
          router.push('/workout/active');
        }}
        style={({ pressed }) => [
          styles.bar,
          {
            backgroundColor: tokens.surfaceElevated,
            borderColor: tokens.accent,
            opacity: pressed ? 0.94 : 1,
          },
        ]}
      >
        {/* Optional Rest Progress Strip */}
        {restRemainingSec > 0 ? (
          <View style={[styles.restProgressTrack, { backgroundColor: tokens.surface }]}>
            <View
              style={[
                styles.restProgressFill,
                {
                  backgroundColor: tokens.accent,
                  width: `${Math.round(restProgress * 100)}%`,
                },
              ]}
            />
          </View>
        ) : null}

        <View style={styles.row}>
          <View style={[styles.liveDot, { backgroundColor: tokens.accent }]} />

          <View style={styles.titleBlock}>
            <Text style={[styles.workoutName, { color: tokens.textPrimary }]} numberOfLines={1}>
              {session.workout.name}
            </Text>
            <NumericText style={[styles.subStats, { color: tokens.textSecondary }]}>
              {formatTimerClock(elapsedSec)} • {completedSets} {STRINGS.common.sets} logged
            </NumericText>
          </View>

          {restRemainingSec > 0 ? (
            <View style={[styles.restChip, { backgroundColor: tokens.accentSoft }]}>
              <Timer size={12} color={tokens.accent} />
              <NumericText style={[styles.restChipText, { color: tokens.accent }]}>
                {formatTimerClock(restRemainingSec)}
              </NumericText>
            </View>
          ) : null}

          <View style={[styles.expandBtn, { backgroundColor: tokens.accent }]}>
            <ChevronUp size={18} color={tokens.accentText} strokeWidth={2.8} />
          </View>
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  hostOverlay: {
    position: 'absolute',
    left: 12,
    right: 12,
    zIndex: 50,
  },
  bar: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.32,
    shadowRadius: 10,
  },
  restProgressTrack: {
    height: 3,
    width: '100%',
  },
  restProgressFill: {
    height: '100%',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 10,
  },
  liveDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
  },
  titleBlock: {
    flex: 1,
  },
  workoutName: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  subStats: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 1,
  },
  restChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 9,
  },
  restChipText: {
    fontSize: 12,
    fontWeight: '800',
  },
  expandBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
