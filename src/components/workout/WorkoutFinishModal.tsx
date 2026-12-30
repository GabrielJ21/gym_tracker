import { Award, Check, Clock, Dumbbell, RefreshCw, Trophy } from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { STRINGS } from '../../constants/strings';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTheme } from '../../theme/ThemeContext';
import type { HydratedActiveWorkout } from '../../types/models';
import { formatTimerClock } from '../../utils/format';
import { formatWeight } from '../../utils/units';
import { Button } from '../ui/Button';
import { ModalSheet } from '../ui/ModalSheet';
import { NumericText } from '../ui/NumericText';

interface WorkoutFinishModalProps {
  visible: boolean;
  session: HydratedActiveWorkout | null;
  canOfferRoutineUpdate: boolean;
  hasTodayOnlySwap: boolean;
  saving: boolean;
  onClose: () => void;
  onConfirmFinish: (updateRoutineTemplate: boolean) => void;
}

export function WorkoutFinishModal({
  visible,
  session,
  canOfferRoutineUpdate,
  hasTodayOnlySwap,
  saving,
  onClose,
  onConfirmFinish,
}: WorkoutFinishModalProps) {
  const { tokens } = useTheme();
  const unit = useSettingsStore((s) => s.settings.weight_unit);
  const [updateTemplate, setUpdateTemplate] = useState(false);

  useEffect(() => {
    if (visible) {
      // Default unchecked if a "Today Only" quick swap occurred; otherwise false until user opts in
      setUpdateTemplate(false);
    }
  }, [visible, hasTodayOnlySwap]);

  const stats = useMemo(() => {
    if (!session) {
      return {
        durationSec: 0,
        workingSetsCount: 0,
        totalVolumeKg: 0,
        prEntries: [] as Array<{ id: string; exerciseName: string; labels: string[] }>,
      };
    }

    const startedMs = new Date(session.workout.started_at).getTime();
    const durationSec = Math.max(
      1,
      Math.floor((Date.now() - (Number.isNaN(startedMs) ? Date.now() : startedMs)) / 1000)
    );

    let workingSetsCount = 0;
    let totalVolumeKg = 0;
    const prEntries: Array<{ id: string; exerciseName: string; labels: string[] }> = [];

    for (const block of session.exercises) {
      for (const s of block.sets) {
        if (!s.is_completed) continue;
        if (s.set_type !== 'warmup') {
          workingSetsCount++;
          totalVolumeKg += s.weight_kg * s.reps;
        }
        const labels: string[] = [];
        if (s.is_pr_weight) labels.push('Weight');
        if (s.is_pr_1rm) labels.push('1RM');
        if (s.is_pr_volume) labels.push('Volume');
        if (labels.length > 0) {
          prEntries.push({
            id: s.id,
            exerciseName: block.exercise_name,
            labels,
          });
        }
      }
    }

    return {
      durationSec,
      workingSetsCount,
      totalVolumeKg,
      prEntries,
    };
  }, [session]);

  return (
    <ModalSheet
      visible={visible}
      onClose={onClose}
      title={STRINGS.activeWorkout.finishModalTitle}
      subtitle={session?.workout.name || STRINGS.activeWorkout.finishModalSubtitle}
      footer={
        <Button
          label={STRINGS.activeWorkout.doneSaveWorkout}
          onPress={() => onConfirmFinish(canOfferRoutineUpdate && updateTemplate)}
          loading={saving}
          fullWidth
          size="lg"
        />
      }
    >
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Celebratory Header Emblem */}
        <View style={styles.heroCenter}>
          <View style={[styles.trophyCircle, { backgroundColor: tokens.accentSoft }]}>
            <Trophy size={30} color={tokens.accent} />
          </View>
        </View>

        {/* 2x2 Summary Metrics Grid */}
        <View style={styles.statsGrid}>
          <View
            style={[
              styles.statCard,
              { backgroundColor: tokens.surfaceElevated, borderColor: tokens.border },
            ]}
          >
            <Clock size={15} color={tokens.accent} />
            <NumericText style={[styles.statValue, { color: tokens.textPrimary }]}>
              {formatTimerClock(stats.durationSec)}
            </NumericText>
            <Text style={[styles.statLabel, { color: tokens.textMuted }]}>
              {STRINGS.activeWorkout.statDuration}
            </Text>
          </View>

          <View
            style={[
              styles.statCard,
              { backgroundColor: tokens.surfaceElevated, borderColor: tokens.border },
            ]}
          >
            <Dumbbell size={15} color={tokens.accent} />
            <NumericText style={[styles.statValue, { color: tokens.textPrimary }]}>
              {stats.workingSetsCount}
            </NumericText>
            <Text style={[styles.statLabel, { color: tokens.textMuted }]}>
              {STRINGS.activeWorkout.statWorkingSets}
            </Text>
          </View>

          <View
            style={[
              styles.statCard,
              { backgroundColor: tokens.surfaceElevated, borderColor: tokens.border },
            ]}
          >
            <NumericText style={[styles.statValue, { color: tokens.textPrimary }]}>
              {formatWeight(stats.totalVolumeKg, unit)}
            </NumericText>
            <Text style={[styles.statLabel, { color: tokens.textMuted }]}>
              {STRINGS.activeWorkout.statVolume}
            </Text>
          </View>

          <View
            style={[
              styles.statCard,
              { backgroundColor: tokens.surfaceElevated, borderColor: tokens.border },
            ]}
          >
            <Award size={15} color={tokens.warning} />
            <NumericText style={[styles.statValue, { color: tokens.textPrimary }]}>
              {stats.prEntries.length}
            </NumericText>
            <Text style={[styles.statLabel, { color: tokens.textMuted }]}>
              {STRINGS.activeWorkout.statPRs}
            </Text>
          </View>
        </View>

        {/* PR Highlights List */}
        {stats.prEntries.length > 0 ? (
          <View
            style={[
              styles.prListCard,
              { backgroundColor: tokens.surface, borderColor: tokens.border },
            ]}
          >
            <Text style={[styles.prSectionTitle, { color: tokens.textSecondary }]}>
              Personal Records Achieved
            </Text>
            {stats.prEntries.map((pr) => (
              <View key={pr.id} style={styles.prRow}>
                <Award size={14} color={tokens.accent} />
                <Text style={[styles.prExName, { color: tokens.textPrimary }]} numberOfLines={1}>
                  {pr.exerciseName}
                </Text>
                <View style={[styles.prBadgePill, { backgroundColor: tokens.accentSoft }]}>
                  <Text style={[styles.prBadgeText, { color: tokens.accent }]}>
                    {pr.labels.join(' • ')}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        ) : null}

        {/* Optional Update Routine Template Toggle */}
        {canOfferRoutineUpdate ? (
          <Pressable
            onPress={() => setUpdateTemplate((prev) => !prev)}
            style={[
              styles.templateToggleCard,
              {
                backgroundColor: updateTemplate ? tokens.accentSoft : tokens.surfaceElevated,
                borderColor: updateTemplate ? tokens.accent : tokens.border,
              },
            ]}
          >
            <RefreshCw
              size={18}
              color={updateTemplate ? tokens.accent : tokens.textSecondary}
            />
            <View style={styles.templateCopy}>
              <Text style={[styles.templateTitle, { color: tokens.textPrimary }]}>
                {STRINGS.activeWorkout.updateRoutineToggleTitle}
              </Text>
              <Text style={[styles.templateSub, { color: tokens.textSecondary }]}>
                {STRINGS.activeWorkout.updateRoutineToggleSub}
              </Text>
            </View>
            <View
              style={[
                styles.checkbox,
                {
                  backgroundColor: updateTemplate ? tokens.accent : tokens.surface,
                  borderColor: updateTemplate ? tokens.accent : tokens.border,
                },
              ]}
            >
              {updateTemplate ? (
                <Check size={14} color={tokens.accentText} strokeWidth={3} />
              ) : null}
            </View>
          </Pressable>
        ) : null}
      </ScrollView>
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 18,
    gap: 16,
  },
  heroCenter: {
    alignItems: 'center',
    marginBottom: 2,
  },
  trophyCircle: {
    width: 62,
    height: 62,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  statCard: {
    width: '48%',
    flexGrow: 1,
    padding: 14,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 5,
  },
  statValue: {
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  prListCard: {
    padding: 14,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 9,
  },
  prSectionTitle: {
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  prRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  prExName: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
  },
  prBadgePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 7,
  },
  prBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  templateToggleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    gap: 12,
  },
  templateCopy: {
    flex: 1,
  },
  templateTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  templateSub: {
    fontSize: 12,
    marginTop: 2,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
