import { Award, Check, Trash2 } from 'lucide-react-native';
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  ZoomIn,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { STRINGS } from '../../constants/strings';
import { useTheme } from '../../theme/ThemeContext';
import type { SetType, WeightUnit, WorkoutSet } from '../../types/models';
import { displayToKg, kgToDisplay } from '../../utils/units';
import { NumericText } from '../ui/NumericText';
import { SetTypePickerSheet } from './SetTypePickerSheet';

interface WorkoutSetRowProps {
  set: WorkoutSet;
  workingSetNumber: number | null; // 1, 2, 3... for non-warmup sets; null for warmup
  previousWeightKg: number | null;
  previousReps: number | null;
  ghostWeightKg: number | null;
  ghostReps: number | null;
  fallbackTargetReps: number | null;
  unit: WeightUnit;
  showRir: boolean;
  onUpdateValues: (patch: { weight_kg?: number; reps?: number; rir?: number | null }) => void;
  onToggleComplete: (committed: {
    weight_kg: number;
    reps: number;
    rir: number | null;
  }) => void;
  onChangeSetType: (type: SetType) => void;
  onDeleteSet: () => void;
}

export function WorkoutSetRow({
  set,
  workingSetNumber,
  previousWeightKg,
  previousReps,
  ghostWeightKg,
  ghostReps,
  fallbackTargetReps,
  unit,
  showRir,
  onUpdateValues,
  onToggleComplete,
  onChangeSetType,
  onDeleteSet,
}: WorkoutSetRowProps) {
  const { tokens } = useTheme();

  const [typeSheetOpen, setTypeSheetOpen] = useState(false);

  const isEditingWeight = useRef(false);
  const isEditingReps = useRef(false);
  const isEditingRir = useRef(false);

  const formatEditableWeight = (kg: number, completed: boolean): string => {
    if (!completed && kg === 0) return '';
    return String(kgToDisplay(kg, unit));
  };

  const [weightText, setWeightText] = useState<string>(() =>
    formatEditableWeight(set.weight_kg, set.is_completed)
  );
  const [repsText, setRepsText] = useState<string>(() =>
    set.reps > 0 ? String(set.reps) : ''
  );
  const [rirText, setRirText] = useState<string>(() =>
    set.rir != null ? String(set.rir) : ''
  );

  // Sync external updates (unit switch, plate calculator apply, warm-up insert) without clobbering active typing
  useEffect(() => {
    if (!isEditingWeight.current) {
      setWeightText(formatEditableWeight(set.weight_kg, set.is_completed));
    }
  }, [set.weight_kg, set.is_completed, unit]);

  useEffect(() => {
    if (!isEditingReps.current) {
      setRepsText(set.reps > 0 ? String(set.reps) : '');
    }
  }, [set.reps, set.is_completed]);

  useEffect(() => {
    if (!isEditingRir.current) {
      setRirText(set.rir != null ? String(set.rir) : '');
    }
  }, [set.rir]);

  // Checkmark bounce & row shake micro-animations
  const checkScale = useSharedValue(1);
  const rowShake = useSharedValue(0);
  const swipeX = useSharedValue(0);
  const dragStartX = useSharedValue(0);

  const panGesture = usePanGesture({
    activeOffsetX: [-22, 22],
    failOffsetY: [-14, 14],
    onActivate: () => {
      'worklet';
      dragStartX.value = swipeX.value;
    },
    onUpdate: (e) => {
      'worklet';
      const next = dragStartX.value + e.translationX;
      swipeX.value = Math.max(-78, Math.min(0, next));
    },
    onDeactivate: () => {
      'worklet';
      if (swipeX.value < -36) {
        swipeX.value = withSpring(-68, { damping: 18, stiffness: 220 });
      } else {
        swipeX.value = withSpring(0, { damping: 18, stiffness: 220 });
      }
    },
  });

  const animatedSwipeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: swipeX.value + rowShake.value }],
  }));

  const animatedCheckStyle = useAnimatedStyle(() => ({
    transform: [{ scale: checkScale.value }],
  }));

  // Set badge display ('W', 'D', 'F', or sequential working set number)
  const badgeInfo = (() => {
    switch (set.set_type) {
      case 'warmup':
        return { text: 'W', color: tokens.warning, bg: tokens.surfaceElevated };
      case 'drop':
        return { text: 'D', color: tokens.supersetPalette[1], bg: tokens.surfaceElevated };
      case 'failure':
        return { text: 'F', color: tokens.danger, bg: tokens.surfaceElevated };
      case 'normal':
      default:
        return {
          text: String(workingSetNumber ?? 1),
          color: set.is_completed ? tokens.accent : tokens.textSecondary,
          bg: tokens.surfaceElevated,
        };
    }
  })();

  const ghostWeightPlaceholder =
    ghostWeightKg != null ? String(kgToDisplay(ghostWeightKg, unit)) : '0';
  const ghostRepsPlaceholder =
    ghostReps != null && ghostReps > 0
      ? String(ghostReps)
      : fallbackTargetReps != null && fallbackTargetReps > 0
        ? String(fallbackTargetReps)
        : '0';

  const previousLabel =
    previousWeightKg != null && previousReps != null
      ? `${kgToDisplay(previousWeightKg, unit)} × ${previousReps}`
      : '—';

  const handleWeightBlur = () => {
    isEditingWeight.current = false;
    const trimmed = weightText.trim();
    if (trimmed === '') {
      if (set.weight_kg !== 0 && !set.is_completed) {
        onUpdateValues({ weight_kg: 0 });
      }
      return;
    }
    const parsed = Number(trimmed);
    const nextKg = Number.isFinite(parsed) && parsed >= 0 ? displayToKg(parsed, unit) : 0;
    onUpdateValues({ weight_kg: nextKg });
  };

  const handleRepsBlur = () => {
    isEditingReps.current = false;
    const trimmed = repsText.trim();
    if (trimmed === '') {
      if (set.reps !== 0 && !set.is_completed) {
        onUpdateValues({ reps: 0 });
      }
      return;
    }
    const parsed = Math.max(0, Math.floor(Number(trimmed) || 0));
    onUpdateValues({ reps: parsed });
  };

  const handleRirBlur = () => {
    isEditingRir.current = false;
    const trimmed = rirText.trim();
    if (trimmed === '') {
      onUpdateValues({ rir: null });
      return;
    }
    const parsed = Math.max(0, Math.min(10, Math.floor(Number(trimmed) || 0)));
    onUpdateValues({ rir: parsed });
  };

  const handlePressCheck = () => {
    // Resolve typed values or 1-tap ghost placeholders
    const resolvedWeightKg =
      weightText.trim() !== ''
        ? displayToKg(Math.max(0, Number(weightText) || 0), unit)
        : ghostWeightKg != null
          ? ghostWeightKg
          : 0;

    const resolvedReps =
      repsText.trim() !== ''
        ? Math.max(0, Math.floor(Number(repsText) || 0))
        : ghostReps != null && ghostReps > 0
          ? ghostReps
          : fallbackTargetReps != null && fallbackTargetReps > 0
            ? fallbackTargetReps
            : 0;

    const resolvedRir =
      rirText.trim() !== ''
        ? Math.max(0, Math.min(10, Math.floor(Number(rirText) || 0)))
        : set.rir;

    if (!set.is_completed && resolvedReps <= 0) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      rowShake.value = withSequence(
        withTiming(-7, { duration: 45 }),
        withTiming(7, { duration: 45 }),
        withTiming(-5, { duration: 45 }),
        withTiming(0, { duration: 45 })
      );
      return;
    }

    if (!set.is_completed) {
      setWeightText(String(kgToDisplay(resolvedWeightKg, unit)));
      setRepsText(String(resolvedReps));
      checkScale.value = withSequence(
        withTiming(1.22, { duration: 95 }),
        withSpring(1, { damping: 12, stiffness: 240 })
      );
    }

    onToggleComplete({
      weight_kg: resolvedWeightKg,
      reps: resolvedReps,
      rir: resolvedRir,
    });
  };

  const prBadges: string[] = [];
  if (set.is_completed) {
    if (set.is_pr_weight) prBadges.push(STRINGS.activeWorkout.prWeight);
    if (set.is_pr_1rm) prBadges.push(STRINGS.activeWorkout.pr1RM);
    if (set.is_pr_volume) prBadges.push(STRINGS.activeWorkout.prVolume);
  }

  return (
    <View style={styles.outerWrap}>
      <View style={styles.swipeContainer}>
        {/* Revealed Swipe-to-Delete Action Behind Row */}
        <View style={[styles.deleteActionBehind, { backgroundColor: tokens.danger }]}>
          <Pressable
            onPress={() => {
              swipeX.value = withTiming(0, { duration: 120 });
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
              onDeleteSet();
            }}
            style={styles.deleteBehindTap}
          >
            <Trash2 size={17} color="#FFFFFF" />
          </Pressable>
        </View>

        <GestureDetector gesture={panGesture}>
          <Animated.View
            style={[
              styles.row,
              {
                backgroundColor: set.is_completed ? tokens.accentSoft : tokens.surface,
              },
              animatedSwipeStyle,
            ]}
          >
            {/* Set Number / Type Badge */}
            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setTypeSheetOpen(true);
              }}
              hitSlop={6}
              style={[
                styles.setBadge,
                {
                  backgroundColor: badgeInfo.bg,
                  borderColor: set.is_completed ? tokens.accent : tokens.border,
                },
              ]}
            >
              <NumericText style={[styles.setBadgeText, { color: badgeInfo.color }]}>
                {badgeInfo.text}
              </NumericText>
            </Pressable>

            {/* Previous Session Column */}
            <View style={styles.prevCol}>
              <NumericText
                style={[
                  styles.prevText,
                  { color: previousLabel === '—' ? tokens.textMuted : tokens.textSecondary },
                ]}
                numberOfLines={1}
              >
                {previousLabel}
              </NumericText>
            </View>

            {/* Weight Input (Ghost Placeholder Enabled) */}
            <TextInput
              value={weightText}
              onFocus={() => {
                isEditingWeight.current = true;
              }}
              onChangeText={(txt) => setWeightText(txt.replace(/[^0-9.]/g, ''))}
              onBlur={handleWeightBlur}
              placeholder={ghostWeightPlaceholder}
              placeholderTextColor={tokens.textMuted}
              keyboardType="decimal-pad"
              selectTextOnFocus
              maxLength={6}
              style={[
                styles.numInput,
                {
                  backgroundColor: set.is_completed ? tokens.surface : tokens.surfaceElevated,
                  color: tokens.textPrimary,
                  borderColor: set.is_completed ? tokens.accent : tokens.border,
                },
              ]}
            />

            {/* Reps Input (Ghost Placeholder Enabled) */}
            <TextInput
              value={repsText}
              onFocus={() => {
                isEditingReps.current = true;
              }}
              onChangeText={(txt) => setRepsText(txt.replace(/[^0-9]/g, ''))}
              onBlur={handleRepsBlur}
              placeholder={ghostRepsPlaceholder}
              placeholderTextColor={tokens.textMuted}
              keyboardType="number-pad"
              selectTextOnFocus
              maxLength={3}
              style={[
                styles.numInput,
                {
                  backgroundColor: set.is_completed ? tokens.surface : tokens.surfaceElevated,
                  color: tokens.textPrimary,
                  borderColor: set.is_completed ? tokens.accent : tokens.border,
                },
              ]}
            />

            {/* Optional RIR Column (Progressive Disclosure) */}
            {showRir ? (
              <TextInput
                value={rirText}
                onFocus={() => {
                  isEditingRir.current = true;
                }}
                onChangeText={(txt) => setRirText(txt.replace(/[^0-9]/g, ''))}
                onBlur={handleRirBlur}
                placeholder="—"
                placeholderTextColor={tokens.textMuted}
                keyboardType="number-pad"
                selectTextOnFocus
                maxLength={2}
                style={[
                  styles.rirInput,
                  {
                    backgroundColor: set.is_completed ? tokens.surface : tokens.surfaceElevated,
                    color: tokens.textPrimary,
                    borderColor: set.is_completed ? tokens.accent : tokens.border,
                  },
                ]}
              />
            ) : null}

            {/* 1-Tap Checkmark Button */}
            <Animated.View style={animatedCheckStyle}>
              <Pressable
                onPress={handlePressCheck}
                hitSlop={6}
                style={[
                  styles.checkBtn,
                  {
                    backgroundColor: set.is_completed ? tokens.accent : tokens.surfaceElevated,
                    borderColor: set.is_completed ? tokens.accent : tokens.border,
                  },
                ]}
              >
                <Check
                  size={17}
                  color={set.is_completed ? tokens.accentText : tokens.textMuted}
                  strokeWidth={set.is_completed ? 3.2 : 2.2}
                />
              </Pressable>
            </Animated.View>
          </Animated.View>
        </GestureDetector>
      </View>

      {/* Live Animated PR Pills */}
      {prBadges.length > 0 ? (
        <Animated.View entering={ZoomIn.duration(210)} style={styles.prRow}>
          {prBadges.map((label) => (
            <View
              key={label}
              style={[
                styles.prPill,
                { backgroundColor: tokens.accentSoft, borderColor: tokens.accent },
              ]}
            >
              <Award size={11} color={tokens.accent} />
              <Text style={[styles.prPillText, { color: tokens.accent }]}>{label}</Text>
            </View>
          ))}
        </Animated.View>
      ) : null}

      <SetTypePickerSheet
        visible={typeSheetOpen}
        currentType={set.set_type}
        displayBadge={badgeInfo.text}
        onClose={() => setTypeSheetOpen(false)}
        onSelectType={onChangeSetType}
        onDeleteSet={onDeleteSet}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  outerWrap: {
    marginBottom: 6,
  },
  swipeContainer: {
    position: 'relative',
    borderRadius: 12,
    overflow: 'hidden',
  },
  deleteActionBehind: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: 72,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
  },
  deleteBehindTap: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 6,
    borderRadius: 12,
    gap: 7,
  },
  setBadge: {
    width: 34,
    height: 38,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  setBadgeText: {
    fontSize: 13,
    fontWeight: '900',
  },
  prevCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  prevText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  numInput: {
    width: 68,
    height: 38,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    paddingVertical: 0,
  },
  rirInput: {
    width: 44,
    height: 38,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    paddingVertical: 0,
  },
  checkBtn: {
    width: 40,
    height: 38,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  prRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingLeft: 44,
    paddingTop: 5,
    paddingBottom: 2,
  },
  prPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  prPillText: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
});
