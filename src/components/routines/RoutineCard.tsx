import * as Haptics from 'expo-haptics';
import { Calendar, Copy, Edit3, Eye, MoreHorizontal, Play, Trash2 } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { STRINGS } from '../../constants/strings';
import { useTheme } from '../../theme/ThemeContext';
import type { RoutineSummary } from '../../types/models';
import { formatRelativeDate } from '../../utils/format';
import { ModalSheet } from '../ui/ModalSheet';
import { NumericText } from '../ui/NumericText';

interface RoutineCardProps {
  routine: RoutineSummary;
  onStart: (routine: RoutineSummary) => void;
  onPreview: (routine: RoutineSummary) => void;
  onEdit: (routine: RoutineSummary) => void;
  onDuplicate: (routine: RoutineSummary) => void;
  onDelete: (routine: RoutineSummary) => void;
}

export function RoutineCard({
  routine,
  onStart,
  onPreview,
  onEdit,
  onDuplicate,
  onDelete,
}: RoutineCardProps) {
  const { tokens } = useTheme();
  const [menuVisible, setMenuVisible] = useState(false);

  const cardAccent = routine.color_accent || tokens.accent;
  const exercisePreview =
    routine.exercise_names.length > 0
      ? routine.exercise_names.slice(0, 3).join(' • ') +
        (routine.exercise_names.length > 3 ? ` +${routine.exercise_names.length - 3}` : '')
      : 'No exercises';

  return (
    <>
      <Pressable
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
          onPreview(routine);
        }}
        style={({ pressed }) => [
          styles.card,
          {
            backgroundColor: pressed ? tokens.surfacePressed : tokens.surface,
            borderColor: tokens.border,
          },
        ]}
      >
        {/* Left Color Accent Edge */}
        <View style={[styles.accentStripe, { backgroundColor: cardAccent }]} />

        <View style={styles.cardInner}>
          {/* Top Row: Title + Menu */}
          <View style={styles.headerRow}>
            <View style={styles.titleBlock}>
              <Text style={[styles.routineName, { color: tokens.textPrimary }]} numberOfLines={1}>
                {routine.name}
              </Text>
              {routine.description ? (
                <Text
                  style={[styles.description, { color: tokens.textSecondary }]}
                  numberOfLines={1}
                >
                  {routine.description}
                </Text>
              ) : null}
            </View>

            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setMenuVisible(true);
              }}
              hitSlop={10}
              style={({ pressed }) => [
                styles.menuButton,
                {
                  backgroundColor: pressed ? tokens.surfacePressed : tokens.surfaceElevated,
                },
              ]}
            >
              <MoreHorizontal size={18} color={tokens.textSecondary} />
            </Pressable>
          </View>

          {/* Muscle Group Chips */}
          {routine.muscle_groups.length > 0 ? (
            <View style={styles.muscleTagsRow}>
              {routine.muscle_groups.slice(0, 5).map((mg) => (
                <View
                  key={mg}
                  style={[
                    styles.muscleTag,
                    { backgroundColor: tokens.surfaceElevated, borderColor: tokens.border },
                  ]}
                >
                  <Text style={[styles.muscleTagText, { color: tokens.textSecondary }]}>
                    {mg}
                  </Text>
                </View>
              ))}
              {routine.muscle_groups.length > 5 ? (
                <View
                  style={[
                    styles.muscleTag,
                    { backgroundColor: tokens.surfaceElevated, borderColor: tokens.border },
                  ]}
                >
                  <NumericText style={[styles.muscleTagText, { color: tokens.textMuted }]}>
                    +{routine.muscle_groups.length - 5}
                  </NumericText>
                </View>
              ) : null}
            </View>
          ) : null}

          {/* Exercise Movement Preview */}
          <Text style={[styles.exercisePreview, { color: tokens.textMuted }]} numberOfLines={1}>
            {exercisePreview}
          </Text>

          {/* Bottom Stats & Prominent Start Button */}
          <View style={styles.footerRow}>
            <View style={styles.statsColumn}>
              <NumericText style={[styles.countStat, { color: tokens.textPrimary }]}>
                {routine.exercise_count}{' '}
                {routine.exercise_count === 1
                  ? STRINGS.common.exercise
                  : STRINGS.common.exercises}{' '}
                <Text style={{ color: tokens.textMuted }}>•</Text> {routine.total_target_sets}{' '}
                {STRINGS.common.sets}
              </NumericText>

              <View style={styles.lastPerformedRow}>
                <Calendar size={12} color={tokens.textMuted} />
                <Text style={[styles.lastPerformedText, { color: tokens.textMuted }]}>
                  {routine.last_performed_at
                    ? `${STRINGS.common.lastPerformed} ${formatRelativeDate(routine.last_performed_at)}`
                    : STRINGS.common.neverPerformed}
                </Text>
              </View>
            </View>

            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
                onStart(routine);
              }}
              style={({ pressed }) => [
                styles.startButton,
                {
                  backgroundColor: tokens.accent,
                  opacity: pressed ? 0.86 : 1,
                },
              ]}
            >
              <Play size={15} color={tokens.accentText} fill={tokens.accentText} />
              <Text style={[styles.startButtonText, { color: tokens.accentText }]}>
                {STRINGS.workoutHub.startRoutine}
              </Text>
            </Pressable>
          </View>
        </View>
      </Pressable>

      {/* Routine Action Menu Sheet */}
      <ModalSheet
        visible={menuVisible}
        onClose={() => setMenuVisible(false)}
        title={routine.name}
        subtitle={`${routine.exercise_count} exercises • ${routine.total_target_sets} sets`}
      >
        <View style={styles.menuList}>
          <MenuActionRow
            icon={<Eye size={18} color={tokens.textPrimary} />}
            label="View Routine Details"
            color={tokens.textPrimary}
            onPress={() => {
              setMenuVisible(false);
              onPreview(routine);
            }}
          />
          <MenuActionRow
            icon={<Edit3 size={18} color={tokens.textPrimary} />}
            label="Edit Routine"
            color={tokens.textPrimary}
            onPress={() => {
              setMenuVisible(false);
              onEdit(routine);
            }}
          />
          <MenuActionRow
            icon={<Copy size={18} color={tokens.textPrimary} />}
            label="Duplicate Routine"
            color={tokens.textPrimary}
            onPress={() => {
              setMenuVisible(false);
              onDuplicate(routine);
            }}
          />
          <MenuActionRow
            icon={<Trash2 size={18} color={tokens.danger} />}
            label="Delete Routine"
            color={tokens.danger}
            onPress={() => {
              setMenuVisible(false);
              onDelete(routine);
            }}
          />
        </View>
      </ModalSheet>
    </>
  );
}

function MenuActionRow({
  icon,
  label,
  color,
  onPress,
}: {
  icon: React.ReactNode;
  label: string;
  color: string;
  onPress: () => void;
}) {
  const { tokens } = useTheme();
  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onPress();
      }}
      style={({ pressed }) => [
        styles.menuActionRow,
        {
          backgroundColor: pressed ? tokens.surfacePressed : tokens.surfaceElevated,
        },
      ]}
    >
      {icon}
      <Text style={[styles.menuActionLabel, { color }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  accentStripe: {
    width: 4.5,
  },
  cardInner: {
    flex: 1,
    padding: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  titleBlock: {
    flex: 1,
  },
  routineName: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  description: {
    fontSize: 13,
    marginTop: 3,
  },
  menuButton: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  muscleTagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 11,
  },
  muscleTag: {
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
  },
  muscleTagText: {
    fontSize: 11,
    fontWeight: '700',
  },
  exercisePreview: {
    fontSize: 12,
    marginTop: 10,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    gap: 12,
  },
  statsColumn: {
    flex: 1,
    gap: 4,
  },
  countStat: {
    fontSize: 13,
    fontWeight: '700',
  },
  lastPerformedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  lastPerformedText: {
    fontSize: 12,
  },
  startButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    height: 44,
    paddingHorizontal: 20,
    borderRadius: 13,
  },
  startButtonText: {
    fontSize: 15,
    fontWeight: '800',
  },
  menuList: {
    padding: 16,
    gap: 8,
  },
  menuActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    height: 50,
    borderRadius: 14,
  },
  menuActionLabel: {
    fontSize: 15,
    fontWeight: '700',
  },
});
