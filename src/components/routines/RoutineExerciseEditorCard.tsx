import * as Haptics from 'expo-haptics';
import {
  ArrowDown,
  ArrowUp,
  Link2,
  Link2Off,
  Minus,
  Plus,
  Timer,
  Trash2,
} from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { STRINGS } from '../../constants/strings';
import { useTheme } from '../../theme/ThemeContext';
import type { Equipment, MuscleGroup } from '../../types/models';
import { formatRestDuration } from '../../utils/format';
import { NumericText } from '../ui/NumericText';

export interface EditableRoutineExerciseItem {
  localKey: string;
  id?: string;
  exercise_id: string;
  exercise_name: string;
  muscle_group: MuscleGroup;
  equipment: Equipment;
  default_rest_seconds: number;
  superset_group_id: string | null;
  target_sets: number;
  target_rep_min: string;
  target_rep_max: string;
  rest_seconds: number;
}

interface RoutineExerciseEditorCardProps {
  item: EditableRoutineExerciseItem;
  index: number;
  totalCount: number;
  supersetColor: string | null;
  supersetLabel: string | null;
  onChange: (localKey: string, patch: Partial<EditableRoutineExerciseItem>) => void;
  onMoveUp: (index: number) => void;
  onMoveDown: (index: number) => void;
  onRemove: (localKey: string) => void;
  onOpenSupersetLink: (localKey: string) => void;
  onUnlinkSuperset: (localKey: string) => void;
}

const REST_STEPS = [60, 90, 120, 150, 180, 240] as const;

export function RoutineExerciseEditorCard({
  item,
  index,
  totalCount,
  supersetColor,
  supersetLabel,
  onChange,
  onMoveUp,
  onMoveDown,
  onRemove,
  onOpenSupersetLink,
  onUnlinkSuperset,
}: RoutineExerciseEditorCardProps) {
  const { tokens } = useTheme();

  const cycleRestTime = () => {
    Haptics.selectionAsync().catch(() => {});
    const currentIdx = REST_STEPS.indexOf(item.rest_seconds as (typeof REST_STEPS)[number]);
    const nextRest =
      currentIdx === -1 ? 90 : REST_STEPS[(currentIdx + 1) % REST_STEPS.length];
    onChange(item.localKey, { rest_seconds: nextRest });
  };

  const adjustSets = (delta: number) => {
    const next = Math.max(1, Math.min(20, item.target_sets + delta));
    if (next === item.target_sets) return;
    Haptics.selectionAsync().catch(() => {});
    onChange(item.localKey, { target_sets: next });
  };

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: tokens.surface,
          borderColor: supersetColor ?? tokens.border,
        },
      ]}
    >
      {/* Sleek Colored Vertical Superset Connector Bar */}
      {supersetColor ? (
        <View style={[styles.supersetBar, { backgroundColor: supersetColor }]} />
      ) : null}

      <View style={styles.inner}>
        {/* Header: Order badge, title, reorder & delete actions */}
        <View style={styles.topRow}>
          <View style={styles.titleArea}>
            <View style={styles.badgeLine}>
              <View style={[styles.indexBadge, { backgroundColor: tokens.surfaceElevated }]}>
                <NumericText style={[styles.indexText, { color: tokens.textSecondary }]}>
                  {index + 1}
                </NumericText>
              </View>
              {supersetColor && supersetLabel ? (
                <View
                  style={[
                    styles.supersetPill,
                    { backgroundColor: tokens.surfaceElevated, borderColor: supersetColor },
                  ]}
                >
                  <View style={[styles.supersetDot, { backgroundColor: supersetColor }]} />
                  <Text style={[styles.supersetPillText, { color: supersetColor }]}>
                    {supersetLabel}
                  </Text>
                </View>
              ) : null}
            </View>

            <Text style={[styles.exerciseName, { color: tokens.textPrimary }]} numberOfLines={1}>
              {item.exercise_name}
            </Text>
            <Text style={[styles.metaText, { color: tokens.textMuted }]}>
              {item.muscle_group} • {item.equipment}
            </Text>
          </View>

          <View style={styles.actionIcons}>
            <Pressable
              disabled={index === 0}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                onMoveUp(index);
              }}
              style={[
                styles.iconBtn,
                {
                  backgroundColor: tokens.surfaceElevated,
                  opacity: index === 0 ? 0.35 : 1,
                },
              ]}
            >
              <ArrowUp size={15} color={tokens.textSecondary} />
            </Pressable>

            <Pressable
              disabled={index === totalCount - 1}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                onMoveDown(index);
              }}
              style={[
                styles.iconBtn,
                {
                  backgroundColor: tokens.surfaceElevated,
                  opacity: index === totalCount - 1 ? 0.35 : 1,
                },
              ]}
            >
              <ArrowDown size={15} color={tokens.textSecondary} />
            </Pressable>

            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                onRemove(item.localKey);
              }}
              style={[styles.iconBtn, { backgroundColor: tokens.surfaceElevated }]}
            >
              <Trash2 size={15} color={tokens.danger} />
            </Pressable>
          </View>
        </View>

        {/* Controls Grid: Sets Stepper | Target Rep Range | Custom Rest */}
        <View style={styles.controlsGrid}>
          {/* Sets Stepper */}
          <View style={styles.controlCol}>
            <Text style={[styles.controlLabel, { color: tokens.textMuted }]}>
              {STRINGS.routineEditor.targetSets}
            </Text>
            <View
              style={[
                styles.stepperBox,
                { backgroundColor: tokens.surfaceElevated, borderColor: tokens.border },
              ]}
            >
              <Pressable onPress={() => adjustSets(-1)} hitSlop={8} style={styles.stepTap}>
                <Minus size={14} color={tokens.textSecondary} />
              </Pressable>
              <NumericText style={[styles.stepperValue, { color: tokens.textPrimary }]}>
                {item.target_sets}
              </NumericText>
              <Pressable onPress={() => adjustSets(1)} hitSlop={8} style={styles.stepTap}>
                <Plus size={14} color={tokens.textSecondary} />
              </Pressable>
            </View>
          </View>

          {/* Rep Range (Min - Max) */}
          <View style={styles.controlColWide}>
            <Text style={[styles.controlLabel, { color: tokens.textMuted }]}>Rep Range</Text>
            <View style={styles.repRangeRow}>
              <TextInput
                value={item.target_rep_min}
                onChangeText={(txt) =>
                  onChange(item.localKey, { target_rep_min: txt.replace(/[^0-9]/g, '') })
                }
                keyboardType="number-pad"
                maxLength={3}
                placeholder="6"
                placeholderTextColor={tokens.textMuted}
                style={[
                  styles.repInput,
                  {
                    backgroundColor: tokens.surfaceElevated,
                    color: tokens.textPrimary,
                    borderColor: tokens.border,
                  },
                ]}
              />
              <Text style={[styles.repDash, { color: tokens.textMuted }]}>–</Text>
              <TextInput
                value={item.target_rep_max}
                onChangeText={(txt) =>
                  onChange(item.localKey, { target_rep_max: txt.replace(/[^0-9]/g, '') })
                }
                keyboardType="number-pad"
                maxLength={3}
                placeholder="10"
                placeholderTextColor={tokens.textMuted}
                style={[
                  styles.repInput,
                  {
                    backgroundColor: tokens.surfaceElevated,
                    color: tokens.textPrimary,
                    borderColor: tokens.border,
                  },
                ]}
              />
            </View>
          </View>

          {/* Rest Timer Button */}
          <View style={styles.controlCol}>
            <Text style={[styles.controlLabel, { color: tokens.textMuted }]}>
              {STRINGS.common.rest}
            </Text>
            <Pressable
              onPress={cycleRestTime}
              style={({ pressed }) => [
                styles.restBtn,
                {
                  backgroundColor: pressed ? tokens.surfacePressed : tokens.surfaceElevated,
                  borderColor: tokens.border,
                },
              ]}
            >
              <Timer size={13} color={tokens.accent} />
              <NumericText style={[styles.restValue, { color: tokens.textPrimary }]}>
                {formatRestDuration(item.rest_seconds)}
              </NumericText>
            </Pressable>
          </View>
        </View>

        {/* Superset Toggle Footer */}
        {totalCount > 1 ? (
          <View style={styles.supersetActionRow}>
            {item.superset_group_id ? (
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  onUnlinkSuperset(item.localKey);
                }}
                style={({ pressed }) => [
                  styles.supersetBtn,
                  { backgroundColor: pressed ? tokens.surfacePressed : tokens.surfaceElevated },
                ]}
              >
                <Link2Off size={13} color={tokens.textSecondary} />
                <Text style={[styles.supersetBtnText, { color: tokens.textSecondary }]}>
                  {STRINGS.routineEditor.unlinkSuperset}
                </Text>
              </Pressable>
            ) : (
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  onOpenSupersetLink(item.localKey);
                }}
                style={({ pressed }) => [
                  styles.supersetBtn,
                  { backgroundColor: pressed ? tokens.surfacePressed : tokens.surfaceElevated },
                ]}
              >
                <Link2 size={13} color={tokens.accent} />
                <Text style={[styles.supersetBtnText, { color: tokens.accent }]}>
                  {STRINGS.routineEditor.linkSuperset}
                </Text>
              </Pressable>
            )}
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  supersetBar: {
    width: 5,
  },
  inner: {
    flex: 1,
    padding: 15,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  titleArea: {
    flex: 1,
  },
  badgeLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 5,
  },
  indexBadge: {
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  indexText: {
    fontSize: 11,
    fontWeight: '800',
  },
  supersetPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 7,
    borderWidth: StyleSheet.hairlineWidth,
  },
  supersetDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  supersetPillText: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  exerciseName: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  metaText: {
    fontSize: 12,
    marginTop: 2,
  },
  actionIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconBtn: {
    width: 31,
    height: 31,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlsGrid: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    marginTop: 14,
  },
  controlCol: {
    flex: 1,
  },
  controlColWide: {
    flex: 1.35,
  },
  controlLabel: {
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 6,
    letterSpacing: 0.2,
  },
  stepperBox: {
    height: 40,
    borderRadius: 11,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
  },
  stepTap: {
    width: 26,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperValue: {
    fontSize: 15,
    fontWeight: '800',
  },
  repRangeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  repInput: {
    flex: 1,
    height: 40,
    borderRadius: 11,
    borderWidth: StyleSheet.hairlineWidth,
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    paddingVertical: 0,
  },
  repDash: {
    fontSize: 14,
    fontWeight: '700',
  },
  restBtn: {
    height: 40,
    borderRadius: 11,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 8,
  },
  restValue: {
    fontSize: 13,
    fontWeight: '700',
  },
  supersetActionRow: {
    marginTop: 12,
    flexDirection: 'row',
  },
  supersetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 9,
  },
  supersetBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
