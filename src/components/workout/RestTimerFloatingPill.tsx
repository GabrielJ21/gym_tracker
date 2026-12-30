import { CheckCircle2, Timer, X } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { STRINGS } from '../../constants/strings';
import { useWorkoutStore } from '../../store/useWorkoutStore';
import { useTheme } from '../../theme/ThemeContext';
import { formatTimerClock } from '../../utils/format';
import { NumericText } from '../ui/NumericText';

export function RestTimerFloatingPill() {
  const { tokens } = useTheme();
  const restTimer = useWorkoutStore((s) => s.restTimer);
  const adjustRestTimer = useWorkoutStore((s) => s.adjustRestTimer);
  const skipRestTimer = useWorkoutStore((s) => s.skipRestTimer);
  const reconcileRestTimer = useWorkoutStore((s) => s.reconcileRestTimer);

  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Recompute remaining time immediately from endTimestamp - Date.now() on foreground/unlock
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        setNowMs(Date.now());
        reconcileRestTimer();
      }
    });
    return () => sub.remove();
  }, [reconcileRestTimer]);

  // Lightweight UI refresh loop reading absolute endTimestamp (never accumulating ticks)
  useEffect(() => {
    if (!restTimer.endTimestamp && !restTimer.justCompletedAt) return;

    setNowMs(Date.now());
    const id = setInterval(() => {
      setNowMs(Date.now());
      reconcileRestTimer();
    }, 250);

    return () => clearInterval(id);
  }, [restTimer.endTimestamp, restTimer.justCompletedAt, reconcileRestTimer]);

  if (!restTimer.endTimestamp && !restTimer.justCompletedAt) {
    return null;
  }

  if (!restTimer.endTimestamp && restTimer.justCompletedAt) {
    return (
      <Animated.View
        entering={FadeInDown.duration(200)}
        exiting={FadeOutDown.duration(180)}
        style={[
          styles.completedPill,
          { backgroundColor: tokens.surfaceElevated, borderColor: tokens.success },
        ]}
      >
        <CheckCircle2 size={18} color={tokens.success} />
        <Text style={[styles.completedText, { color: tokens.textPrimary }]}>
          {STRINGS.activeWorkout.restComplete}
        </Text>
      </Animated.View>
    );
  }

  const remainingMs = Math.max(0, (restTimer.endTimestamp ?? nowMs) - nowMs);
  const remainingSec = Math.ceil(remainingMs / 1000);
  const totalMs = Math.max(1000, restTimer.totalDurationSeconds * 1000);
  const progressRatio = Math.max(0, Math.min(1, remainingMs / totalMs));

  return (
    <Animated.View
      entering={FadeInDown.duration(220)}
      exiting={FadeOutDown.duration(160)}
      style={[
        styles.pillContainer,
        {
          backgroundColor: tokens.surfaceElevated,
          borderColor: tokens.accent,
        },
      ]}
    >
      {/* Linear Progress Track */}
      <View style={[styles.progressTrack, { backgroundColor: tokens.surface }]}>
        <View
          style={[
            styles.progressFill,
            {
              backgroundColor: tokens.accent,
              width: `${Math.round(progressRatio * 100)}%`,
            },
          ]}
        />
      </View>

      <View style={styles.mainRow}>
        {/* Countdown & Exercise Label */}
        <View style={styles.clockBlock}>
          <View style={[styles.timerIconCircle, { backgroundColor: tokens.accentSoft }]}>
            <Timer size={16} color={tokens.accent} />
          </View>
          <View style={styles.clockTextCol}>
            <NumericText style={[styles.countdown, { color: tokens.textPrimary }]}>
              {formatTimerClock(remainingSec)}
            </NumericText>
            <Text style={[styles.subLabel, { color: tokens.textMuted }]} numberOfLines={1}>
              {restTimer.exerciseName || STRINGS.activeWorkout.restTimerLabel}
            </Text>
          </View>
        </View>

        {/* Tactile Quick Controls: -15s | +15s | Skip */}
        <View style={styles.controlsRow}>
          <Pressable
            onPress={() => adjustRestTimer(-15)}
            style={({ pressed }) => [
              styles.adjustBtn,
              { backgroundColor: pressed ? tokens.surfacePressed : tokens.surface },
            ]}
          >
            <NumericText style={[styles.adjustText, { color: tokens.textPrimary }]}>
              -15s
            </NumericText>
          </Pressable>

          <Pressable
            onPress={() => adjustRestTimer(15)}
            style={({ pressed }) => [
              styles.adjustBtn,
              { backgroundColor: pressed ? tokens.surfacePressed : tokens.surface },
            ]}
          >
            <NumericText style={[styles.adjustText, { color: tokens.textPrimary }]}>
              +15s
            </NumericText>
          </Pressable>

          <Pressable
            onPress={skipRestTimer}
            style={({ pressed }) => [
              styles.skipBtn,
              {
                backgroundColor: tokens.accent,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <Text style={[styles.skipText, { color: tokens.accentText }]}>
              {STRINGS.activeWorkout.skipRest}
            </Text>
            <X size={13} color={tokens.accentText} strokeWidth={2.8} />
          </Pressable>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  pillContainer: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
  },
  progressTrack: {
    height: 3.5,
    width: '100%',
  },
  progressFill: {
    height: '100%',
  },
  mainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 13,
    paddingVertical: 11,
    gap: 10,
  },
  clockBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    flex: 1,
  },
  timerIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clockTextCol: {
    flex: 1,
  },
  countdown: {
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  subLabel: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 1,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  adjustBtn: {
    height: 36,
    paddingHorizontal: 10,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  adjustText: {
    fontSize: 12,
    fontWeight: '800',
  },
  skipBtn: {
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  skipText: {
    fontSize: 12,
    fontWeight: '800',
  },
  completedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderRadius: 16,
    borderWidth: 1,
  },
  completedText: {
    fontSize: 14,
    fontWeight: '800',
  },
});
