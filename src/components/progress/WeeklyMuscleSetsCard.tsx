import { BarChart3 } from 'lucide-react-native';
import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { STRINGS } from '../../constants/strings';
import { useTheme } from '../../theme/ThemeContext';
import type { WeeklyMuscleSetStat } from '../../types/models';
import { NumericText } from '../ui/NumericText';

interface WeeklyMuscleSetsCardProps {
  stats: WeeklyMuscleSetStat[];
  totalWeeklySets: number;
  weekLabel: string;
}

export function WeeklyMuscleSetsCard({
  stats,
  totalWeeklySets,
  weekLabel,
}: WeeklyMuscleSetsCardProps) {
  const { theme, tokens } = useTheme();

  const maxSets = useMemo(() => {
    let max = 1;
    for (const item of stats) {
      if (item.workingSets > max) {
        max = item.workingSets;
      }
    }
    return max;
  }, [stats]);

  const trackBg = theme.isDark ? tokens.surfaceElevated : tokens.bg;

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: tokens.surface, borderColor: tokens.border },
      ]}
    >
      {/* Card Header */}
      <View style={styles.headerRow}>
        <View style={[styles.iconBadge, { backgroundColor: tokens.accentSoft }]}>
          <BarChart3 size={18} color={tokens.accent} />
        </View>

        <View style={styles.headerCopy}>
          <Text style={[styles.title, { color: tokens.textPrimary }]}>
            {STRINGS.progress.weeklySetsTitle}
          </Text>
          <Text style={[styles.subtitle, { color: tokens.textMuted }]}>
            {STRINGS.progress.weeklySetsSubtitle}
          </Text>
        </View>

        <View
          style={[
            styles.totalPill,
            { backgroundColor: trackBg, borderColor: tokens.border },
          ]}
        >
          <NumericText style={[styles.totalNum, { color: tokens.accent }]}>
            {totalWeeklySets}
          </NumericText>
          <Text style={[styles.totalUnit, { color: tokens.textSecondary }]}>
            {STRINGS.common.sets}
          </Text>
        </View>
      </View>

      {weekLabel ? (
        <View style={styles.weekRangeRow}>
          <Text style={[styles.weekRangeText, { color: tokens.textSecondary }]}>
            {weekLabel}
          </Text>
        </View>
      ) : null}

      {/* Horizontal Muscle Group Breakdown */}
      <View style={styles.barsStack}>
        {stats.map((row) => {
          const hasSets = row.workingSets > 0;
          const pct = hasSets
            ? Math.min(100, Math.max(7, Math.round((row.workingSets / maxSets) * 100)))
            : 0;

          return (
            <View key={row.muscleGroup} style={styles.barRow}>
              <Text
                style={[
                  styles.muscleLabel,
                  {
                    color: hasSets ? tokens.textPrimary : tokens.textMuted,
                    fontWeight: hasSets ? '700' : '600',
                  },
                ]}
                numberOfLines={1}
              >
                {row.muscleGroup}
              </Text>

              <View
                style={[
                  styles.track,
                  {
                    backgroundColor: trackBg,
                    borderColor: tokens.border,
                  },
                ]}
              >
                {hasSets ? (
                  <View
                    style={[
                      styles.fill,
                      {
                        width: `${pct}%`,
                        backgroundColor: tokens.accent,
                      },
                    ]}
                  />
                ) : null}
              </View>

              <NumericText
                style={[
                  styles.countText,
                  {
                    color: hasSets ? tokens.textPrimary : tokens.textMuted,
                    fontWeight: hasSets ? '800' : '600',
                  },
                ]}
              >
                {row.workingSets}
              </NumericText>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    padding: 16,
    borderWidth: StyleSheet.hairlineWidth,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCopy: {
    flex: 1,
  },
  title: {
    fontSize: 16.5,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  subtitle: {
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 1,
  },
  totalPill: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 11,
    borderWidth: StyleSheet.hairlineWidth,
  },
  totalNum: {
    fontSize: 15,
    fontWeight: '900',
  },
  totalUnit: {
    fontSize: 11,
    fontWeight: '700',
  },
  weekRangeRow: {
    marginTop: 8,
    marginBottom: 2,
  },
  weekRangeText: {
    fontSize: 11.5,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  barsStack: {
    marginTop: 12,
    gap: 8,
  },
  barRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  muscleLabel: {
    width: 92,
    fontSize: 13,
  },
  track: {
    flex: 1,
    height: 11,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
  },
  countText: {
    width: 32,
    textAlign: 'right',
    fontSize: 13,
  },
});
