import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import {
  Award,
  ChevronDown,
  ChevronRight,
  Dumbbell,
  TrendingUp,
} from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import { LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  G,
  Line,
  LinearGradient,
  Path,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import { STRINGS } from '../../constants/strings';
import { useTheme } from '../../theme/ThemeContext';
import type {
  AnalyticsExerciseOption,
  ExerciseAnalyticsData,
  ExerciseSessionPoint,
  WeightUnit,
} from '../../types/models';
import {
  buildAreaPath,
  buildLinePath,
  computeNiceYScale,
  formatAxisTick,
  formatShortChartDate,
  mapSeriesToCoords,
  roundSvg,
} from '../../utils/chartMath';
import { hexWithAlpha } from '../../utils/color';
import { formatWeight, kgToDisplay } from '../../utils/units';
import { NumericText } from '../ui/NumericText';
import { AnalyticsExercisePickerModal } from './AnalyticsExercisePickerModal';

type ExerciseMetricTab = '1rm' | 'weight' | 'volume';

interface ExerciseAnalyticsSectionProps {
  options: AnalyticsExerciseOption[];
  selectedExercise: AnalyticsExerciseOption | null;
  analytics: ExerciseAnalyticsData | null;
  unit: WeightUnit;
  onSelectExercise: (exercise: AnalyticsExerciseOption) => void;
}

const CHART_HEIGHT = 188;
const PLOT_LEFT = 42;
const PLOT_RIGHT_PAD = 14;
const PLOT_TOP = 14;
const PLOT_BOTTOM_PAD = 28;

function getMetricKg(point: ExerciseSessionPoint, tab: ExerciseMetricTab): number {
  if (tab === '1rm') return point.best1RMKg;
  if (tab === 'weight') return point.heaviestWeightKg;
  return point.sessionVolumeKg;
}

export function ExerciseAnalyticsSection({
  options,
  selectedExercise,
  analytics,
  unit,
  onSelectExercise,
}: ExerciseAnalyticsSectionProps) {
  const { theme, tokens } = useTheme();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [metricTab, setMetricTab] = useState<ExerciseMetricTab>('1rm');
  const [chartWidth, setChartWidth] = useState<number>(308);
  const [selectedIdx, setSelectedIdx] = useState<number>(-1);
  const [showAllSessions, setShowAllSessions] = useState(false);

  const points = analytics?.pointsChronological ?? [];

  // Default selected point to latest session whenever exercise or points count changes
  useEffect(() => {
    setSelectedIdx(points.length > 0 ? points.length - 1 : -1);
    setShowAllSessions(false);
  }, [selectedExercise?.id, points.length]);

  const activeIndex =
    points.length === 0
      ? -1
      : selectedIdx >= 0 && selectedIdx < points.length
        ? selectedIdx
        : points.length - 1;

  const activePoint = activeIndex >= 0 ? points[activeIndex] : null;

  const displaySeries = useMemo(
    () => points.map((pt) => kgToDisplay(getMetricKg(pt, metricTab), unit)),
    [points, metricTab, unit]
  );

  const yScale = useMemo(() => computeNiceYScale(displaySeries), [displaySeries]);

  const safeSvgWidth = Math.max(220, Math.round(chartWidth));
  const plotWidth = Math.max(40, safeSvgWidth - PLOT_LEFT - PLOT_RIGHT_PAD);
  const plotHeight = CHART_HEIGHT - PLOT_TOP - PLOT_BOTTOM_PAD;
  const baselineY = PLOT_TOP + plotHeight;

  const coords = useMemo(
    () =>
      mapSeriesToCoords(displaySeries, yScale.yMin, yScale.yMax, {
        left: PLOT_LEFT,
        top: PLOT_TOP,
        width: plotWidth,
        height: plotHeight,
      }),
    [displaySeries, yScale.yMin, yScale.yMax, plotWidth, plotHeight]
  );

  const linePath = useMemo(() => buildLinePath(coords), [coords]);
  const areaPath = useMemo(() => buildAreaPath(coords, baselineY), [coords, baselineY]);

  const netDeltaDisplay = useMemo(() => {
    if (displaySeries.length < 2) return null;
    const diff =
      Math.round((displaySeries[displaySeries.length - 1] - displaySeries[0]) * 10) / 10;
    return diff;
  }, [displaySeries]);

  const handleChartLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (Number.isFinite(w) && w > 120 && Math.abs(w - chartWidth) > 1) {
      setChartWidth(w);
    }
  };

  const innerBoxBg = theme.isDark ? tokens.surfaceElevated : tokens.bg;
  const recentSessions = useMemo(() => [...points].reverse(), [points]);
  const visibleSessions = showAllSessions ? recentSessions : recentSessions.slice(0, 6);

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: tokens.surface, borderColor: tokens.border },
      ]}
    >
      {/* Section Header */}
      <View style={styles.headerRow}>
        <View style={[styles.iconBadge, { backgroundColor: tokens.accentSoft }]}>
          <TrendingUp size={18} color={tokens.accent} />
        </View>
        <Text style={[styles.title, { color: tokens.textPrimary }]}>
          {STRINGS.progress.exerciseAnalyticsTitle}
        </Text>
      </View>

      {/* Searchable Exercise Selector Button */}
      <Pressable
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
          setPickerOpen(true);
        }}
        style={({ pressed }) => [
          styles.pickerButton,
          {
            backgroundColor: pressed ? tokens.surfacePressed : innerBoxBg,
            borderColor: tokens.border,
          },
        ]}
      >
        <View style={styles.pickerTextCol}>
          <Text
            style={[styles.pickerExName, { color: tokens.textPrimary }]}
            numberOfLines={1}
          >
            {selectedExercise ? selectedExercise.name : STRINGS.progress.pickExercise}
          </Text>
          {selectedExercise ? (
            <Text style={[styles.pickerMeta, { color: tokens.textMuted }]}>
              {selectedExercise.muscle_group} • {selectedExercise.equipment} •{' '}
              {selectedExercise.session_count}{' '}
              {selectedExercise.session_count === 1 ? 'session' : 'sessions'}
            </Text>
          ) : null}
        </View>

        <View
          style={[
            styles.changePill,
            { backgroundColor: tokens.accentSoft },
          ]}
        >
          <Text style={[styles.changePillText, { color: tokens.accent }]}>
            {STRINGS.common.search}
          </Text>
          <ChevronDown size={14} color={tokens.accent} strokeWidth={2.6} />
        </View>
      </Pressable>

      {/* All-Time PR Summary Cards */}
      <View style={styles.prGrid}>
        <View
          style={[
            styles.prBox,
            { backgroundColor: innerBoxBg, borderColor: tokens.border },
          ]}
        >
          <View style={styles.prLabelRow}>
            <Award size={12} color={tokens.accent} />
            <Text style={[styles.prLabel, { color: tokens.textMuted }]} numberOfLines={1}>
              {STRINGS.progress.prBestWeight}
            </Text>
          </View>
          <NumericText
            style={[styles.prValue, { color: tokens.textPrimary }]}
            numberOfLines={1}
          >
            {analytics && analytics.allTimeBestWeightKg > 0
              ? `${formatWeight(analytics.allTimeBestWeightKg, unit)} × ${analytics.allTimeBestWeightReps}`
              : '—'}
          </NumericText>
        </View>

        <View
          style={[
            styles.prBox,
            { backgroundColor: innerBoxBg, borderColor: tokens.border },
          ]}
        >
          <View style={styles.prLabelRow}>
            <TrendingUp size={12} color={tokens.accent} />
            <Text style={[styles.prLabel, { color: tokens.textMuted }]} numberOfLines={1}>
              {STRINGS.progress.prBest1RM}
            </Text>
          </View>
          <NumericText
            style={[styles.prValue, { color: tokens.textPrimary }]}
            numberOfLines={1}
          >
            {analytics && analytics.allTimeBest1RMKg > 0
              ? formatWeight(analytics.allTimeBest1RMKg, unit)
              : '—'}
          </NumericText>
        </View>

        <View
          style={[
            styles.prBox,
            { backgroundColor: innerBoxBg, borderColor: tokens.border },
          ]}
        >
          <View style={styles.prLabelRow}>
            <Dumbbell size={12} color={tokens.accent} />
            <Text style={[styles.prLabel, { color: tokens.textMuted }]} numberOfLines={1}>
              {STRINGS.progress.prBestVolume}
            </Text>
          </View>
          <NumericText
            style={[styles.prValue, { color: tokens.textPrimary }]}
            numberOfLines={1}
          >
            {analytics && analytics.allTimeBestSessionVolumeKg > 0
              ? formatWeight(analytics.allTimeBestSessionVolumeKg, unit)
              : '—'}
          </NumericText>
        </View>
      </View>

      {/* Switchable Metric Tabs: Est. 1RM | Top Weight | Session Vol */}
      <View
        style={[
          styles.tabsBar,
          { backgroundColor: innerBoxBg, borderColor: tokens.border },
        ]}
      >
        {(
          [
            { key: '1rm', label: STRINGS.progress.metric1RM },
            { key: 'weight', label: STRINGS.progress.metricTopWeight },
            { key: 'volume', label: STRINGS.progress.metricVolume },
          ] as const
        ).map((tab) => {
          const active = metricTab === tab.key;
          return (
            <Pressable
              key={tab.key}
              onPress={() => {
                if (metricTab === tab.key) return;
                Haptics.selectionAsync().catch(() => {});
                setMetricTab(tab.key);
              }}
              style={[
                styles.tabBtn,
                {
                  backgroundColor: active ? tokens.accent : 'transparent',
                },
              ]}
            >
              <Text
                style={[
                  styles.tabText,
                  {
                    color: active ? tokens.accentText : tokens.textSecondary,
                    fontWeight: active ? '800' : '600',
                  },
                ]}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Chart Area: 0-point Empty State vs 1+ Point Crisp SVG Chart */}
      {points.length === 0 ? (
        <View
          style={[
            styles.emptyChartBox,
            { backgroundColor: innerBoxBg, borderColor: tokens.border },
          ]}
        >
          <Dumbbell size={24} color={tokens.textMuted} />
          <Text style={[styles.emptyTitle, { color: tokens.textPrimary }]}>
            {STRINGS.progress.noExerciseHistoryTitle}
          </Text>
          <Text style={[styles.emptySub, { color: tokens.textSecondary }]}>
            {STRINGS.progress.noExerciseHistorySub}
          </Text>
        </View>
      ) : (
        <View
          onLayout={handleChartLayout}
          style={[
            styles.chartContainer,
            { backgroundColor: innerBoxBg, borderColor: tokens.border },
          ]}
        >
          {/* Active Point Inspection Readout */}
          {activePoint ? (
            <View style={styles.inspectHeader}>
              <View style={styles.inspectLeft}>
                <NumericText style={[styles.inspectValue, { color: tokens.textPrimary }]}>
                  {formatWeight(getMetricKg(activePoint, metricTab), unit)}
                  {metricTab === 'weight' && activePoint.topSetReps > 0
                    ? ` × ${activePoint.topSetReps}`
                    : ''}
                </NumericText>
                <Text
                  style={[styles.inspectMeta, { color: tokens.textMuted }]}
                  numberOfLines={1}
                >
                  {formatShortChartDate(activePoint.dateKey)} • {activePoint.workoutName}
                </Text>
              </View>

              {netDeltaDisplay !== null ? (
                <View
                  style={[
                    styles.deltaPill,
                    {
                      backgroundColor:
                        netDeltaDisplay > 0
                          ? hexWithAlpha(tokens.success, theme.isDark ? 0.18 : 0.13)
                          : netDeltaDisplay < 0
                            ? hexWithAlpha(tokens.warning, theme.isDark ? 0.18 : 0.13)
                            : tokens.surface,
                    },
                  ]}
                >
                  <NumericText
                    style={[
                      styles.deltaText,
                      {
                        color:
                          netDeltaDisplay > 0
                            ? tokens.success
                            : netDeltaDisplay < 0
                              ? tokens.warning
                              : tokens.textSecondary,
                      },
                    ]}
                  >
                    {netDeltaDisplay > 0 ? '+' : ''}
                    {netDeltaDisplay} {unit}
                  </NumericText>
                </View>
              ) : (
                <View style={[styles.deltaPill, { backgroundColor: tokens.accentSoft }]}>
                  <Text style={[styles.deltaText, { color: tokens.accent }]}>
                    Baseline (1 log)
                  </Text>
                </View>
              )}
            </View>
          ) : null}

          {/* Theme-Aware SVG Line Chart */}
          <Svg
            width={safeSvgWidth}
            height={CHART_HEIGHT}
            viewBox={`0 0 ${safeSvgWidth} ${CHART_HEIGHT}`}
          >
            <Defs>
              <LinearGradient id="exerciseAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <Stop
                  offset="0%"
                  stopColor={tokens.accent}
                  stopOpacity={theme.isDark ? '0.28' : '0.22'}
                />
                <Stop offset="100%" stopColor={tokens.accent} stopOpacity="0.0" />
              </LinearGradient>
            </Defs>

            {/* Horizontal Y-Axis Gridlines & Labels */}
            {yScale.ticks.map((tickVal, tIdx) => {
              const denom = yScale.yMax - yScale.yMin;
              const ratio = denom > 1e-9 ? (tickVal - yScale.yMin) / denom : 0.5;
              const y = roundSvg(PLOT_TOP + plotHeight - ratio * plotHeight);
              return (
                <G key={`tick-${tIdx}`}>
                  <Line
                    x1={PLOT_LEFT}
                    y1={y}
                    x2={PLOT_LEFT + plotWidth}
                    y2={y}
                    stroke={tokens.border}
                    strokeWidth={1}
                    strokeDasharray="3,4"
                  />
                  <SvgText
                    x={PLOT_LEFT - 7}
                    y={y + 3.5}
                    fontSize="10"
                    fontWeight="600"
                    fill={tokens.textMuted}
                    textAnchor="end"
                  >
                    {formatAxisTick(tickVal)}
                  </SvgText>
                </G>
              );
            })}

            {/* 1-Point Edge Case vs 2+ Points Line & Area */}
            {coords.length === 1 ? (
              <G>
                <Line
                  x1={PLOT_LEFT}
                  y1={coords[0].y}
                  x2={PLOT_LEFT + plotWidth}
                  y2={coords[0].y}
                  stroke={hexWithAlpha(tokens.accent, 0.5)}
                  strokeWidth={1.5}
                  strokeDasharray="4,4"
                />
                <Circle
                  cx={coords[0].x}
                  cy={coords[0].y}
                  r={12}
                  fill={hexWithAlpha(tokens.accent, 0.2)}
                />
                <Circle
                  cx={coords[0].x}
                  cy={coords[0].y}
                  r={5.5}
                  fill={tokens.accent}
                  stroke={tokens.surface}
                  strokeWidth={2}
                />
              </G>
            ) : (
              <G>
                {areaPath ? <Path d={areaPath} fill="url(#exerciseAreaGrad)" /> : null}
                {linePath ? (
                  <Path
                    d={linePath}
                    fill="none"
                    stroke={tokens.accent}
                    strokeWidth={2.6}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ) : null}

                {/* Selected Point Vertical Guide */}
                {activeIndex >= 0 && coords[activeIndex] ? (
                  <Line
                    x1={coords[activeIndex].x}
                    y1={PLOT_TOP}
                    x2={coords[activeIndex].x}
                    y2={baselineY}
                    stroke={hexWithAlpha(tokens.accent, 0.45)}
                    strokeWidth={1.2}
                    strokeDasharray="3,3"
                  />
                ) : null}

                {/* Data Point Dots */}
                {coords.map((pt, idx) => {
                  const isActive = idx === activeIndex;
                  const showEveryDot = coords.length <= 26;
                  if (!showEveryDot && !isActive && idx !== 0 && idx !== coords.length - 1) {
                    return null;
                  }
                  return (
                    <G key={`dot-${idx}`}>
                      {isActive ? (
                        <Circle
                          cx={pt.x}
                          cy={pt.y}
                          r={9}
                          fill={hexWithAlpha(tokens.accent, 0.22)}
                        />
                      ) : null}
                      <Circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isActive ? 5 : 3.4}
                        fill={isActive ? tokens.accent : tokens.surface}
                        stroke={tokens.accent}
                        strokeWidth={isActive ? 2 : 1.8}
                      />
                    </G>
                  );
                })}

                {/* Tappable Hit Columns for Smooth Point Inspection */}
                {coords.map((pt, idx) => {
                  const sliceW = Math.max(8, plotWidth / coords.length);
                  const rawX = pt.x - sliceW / 2;
                  const clampedX = roundSvg(
                    Math.max(PLOT_LEFT - 4, Math.min(PLOT_LEFT + plotWidth - 4, rawX))
                  );
                  return (
                    <Rect
                      key={`hit-${idx}`}
                      x={clampedX}
                      y={PLOT_TOP}
                      width={roundSvg(sliceW)}
                      height={plotHeight}
                      fill="transparent"
                      onPress={() => {
                        if (selectedIdx !== idx) {
                          Haptics.selectionAsync().catch(() => {});
                          setSelectedIdx(idx);
                        }
                      }}
                    />
                  );
                })}
              </G>
            )}

            {/* X-Axis Date Labels */}
            {points.length === 1 ? (
              <SvgText
                x={coords[0].x}
                y={CHART_HEIGHT - 8}
                fontSize="10"
                fontWeight="600"
                fill={tokens.textMuted}
                textAnchor="middle"
              >
                {formatShortChartDate(points[0].dateKey)}
              </SvgText>
            ) : (
              <G>
                <SvgText
                  x={PLOT_LEFT}
                  y={CHART_HEIGHT - 8}
                  fontSize="10"
                  fontWeight="600"
                  fill={tokens.textMuted}
                  textAnchor="start"
                >
                  {formatShortChartDate(points[0].dateKey)}
                </SvgText>
                {points.length >= 4 ? (
                  <SvgText
                    x={roundSvg(PLOT_LEFT + plotWidth / 2)}
                    y={CHART_HEIGHT - 8}
                    fontSize="10"
                    fontWeight="600"
                    fill={tokens.textMuted}
                    textAnchor="middle"
                  >
                    {formatShortChartDate(points[Math.floor(points.length / 2)].dateKey)}
                  </SvgText>
                ) : null}
                <SvgText
                  x={roundSvg(PLOT_LEFT + plotWidth)}
                  y={CHART_HEIGHT - 8}
                  fontSize="10"
                  fontWeight="600"
                  fill={tokens.textMuted}
                  textAnchor="end"
                >
                  {formatShortChartDate(points[points.length - 1].dateKey)}
                </SvgText>
              </G>
            )}
          </Svg>
        </View>
      )}

      {/* Chronological Exercise Session History */}
      {recentSessions.length > 0 ? (
        <View style={styles.historyBlock}>
          <View style={styles.historyHeaderRow}>
            <Text style={[styles.historyHeading, { color: tokens.textPrimary }]}>
              {STRINGS.progress.exerciseHistoryHeading}
            </Text>
            <NumericText style={[styles.historyCount, { color: tokens.textMuted }]}>
              {recentSessions.length}{' '}
              {recentSessions.length === 1 ? 'session' : 'sessions'}
            </NumericText>
          </View>

          <View style={styles.historyStack}>
            {visibleSessions.map((session) => (
              <Pressable
                key={session.workoutId}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  router.push(`/history/${session.workoutId}`);
                }}
                style={({ pressed }) => [
                  styles.sessionCard,
                  {
                    backgroundColor: pressed ? tokens.surfacePressed : innerBoxBg,
                    borderColor: tokens.border,
                  },
                ]}
              >
                <View style={styles.sessionTopRow}>
                  <View style={styles.sessionTitleCol}>
                    <Text style={[styles.sessionDate, { color: tokens.textMuted }]}>
                      {formatShortChartDate(session.dateKey)}
                    </Text>
                    <Text
                      style={[styles.sessionName, { color: tokens.textPrimary }]}
                      numberOfLines={1}
                    >
                      {session.workoutName}
                    </Text>
                  </View>

                  <View style={styles.sessionKpiRight}>
                    <NumericText style={[styles.sessionPrimaryStat, { color: tokens.accent }]}>
                      1RM {formatWeight(session.best1RMKg, unit)}
                    </NumericText>
                    <NumericText style={[styles.sessionSubStat, { color: tokens.textMuted }]}>
                      Vol {formatWeight(session.sessionVolumeKg, unit)}
                    </NumericText>
                  </View>

                  <ChevronRight size={16} color={tokens.textMuted} />
                </View>

                <View style={styles.setsChipsWrap}>
                  {session.workingSets.map((ws, sIdx) => {
                    const hasPr = ws.is_pr_weight || ws.is_pr_1rm || ws.is_pr_volume;
                    return (
                      <View
                        key={ws.id}
                        style={[
                          styles.setPill,
                          {
                            backgroundColor: hasPr ? tokens.accentSoft : tokens.surface,
                            borderColor: hasPr ? tokens.accent : tokens.border,
                          },
                        ]}
                      >
                        <NumericText
                          style={[
                            styles.setPillText,
                            { color: hasPr ? tokens.accent : tokens.textSecondary },
                          ]}
                        >
                          {sIdx + 1}: {formatWeight(ws.weight_kg, unit)} × {ws.reps}
                          {ws.rir != null ? ` @${ws.rir}` : ''}
                          {hasPr ? ' ★' : ''}
                        </NumericText>
                      </View>
                    );
                  })}
                </View>
              </Pressable>
            ))}
          </View>

          {recentSessions.length > 6 ? (
            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setShowAllSessions((prev) => !prev);
              }}
              style={[
                styles.showMoreBtn,
                { backgroundColor: innerBoxBg, borderColor: tokens.border },
              ]}
            >
              <Text style={[styles.showMoreText, { color: tokens.accent }]}>
                {showAllSessions
                  ? 'Show Fewer Sessions'
                  : `Show All ${recentSessions.length} Sessions`}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <AnalyticsExercisePickerModal
        visible={pickerOpen}
        options={options}
        selectedId={selectedExercise?.id ?? null}
        onClose={() => setPickerOpen(false)}
        onSelect={onSelectExercise}
      />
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
    marginBottom: 12,
  },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 16.5,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  pickerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 15,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  pickerTextCol: {
    flex: 1,
  },
  pickerExName: {
    fontSize: 15.5,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  pickerMeta: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  changePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  changePillText: {
    fontSize: 12,
    fontWeight: '800',
  },
  prGrid: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  prBox: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 9,
    borderRadius: 13,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 5,
  },
  prLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  prLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    flex: 1,
  },
  prValue: {
    fontSize: 13.5,
    fontWeight: '900',
    letterSpacing: -0.2,
  },
  tabsBar: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 3,
    borderWidth: StyleSheet.hairlineWidth,
    marginTop: 12,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabText: {
    fontSize: 12.5,
  },
  emptyChartBox: {
    marginTop: 12,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 30,
    paddingHorizontal: 20,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    marginTop: 4,
  },
  emptySub: {
    fontSize: 12.5,
    textAlign: 'center',
    lineHeight: 18,
  },
  chartContainer: {
    marginTop: 12,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    paddingTop: 12,
    paddingBottom: 4,
    overflow: 'hidden',
  },
  inspectHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    marginBottom: 4,
    gap: 8,
  },
  inspectLeft: {
    flex: 1,
  },
  inspectValue: {
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  inspectMeta: {
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 1,
  },
  deltaPill: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 9,
  },
  deltaText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  historyBlock: {
    marginTop: 16,
  },
  historyHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 9,
  },
  historyHeading: {
    fontSize: 14.5,
    fontWeight: '800',
  },
  historyCount: {
    fontSize: 12,
    fontWeight: '700',
  },
  historyStack: {
    gap: 8,
  },
  sessionCard: {
    borderRadius: 14,
    padding: 12,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 9,
  },
  sessionTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sessionTitleCol: {
    flex: 1,
  },
  sessionDate: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  sessionName: {
    fontSize: 14.5,
    fontWeight: '800',
    marginTop: 1,
  },
  sessionKpiRight: {
    alignItems: 'flex-end',
  },
  sessionPrimaryStat: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  sessionSubStat: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 1,
  },
  setsChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  setPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
  },
  setPillText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  showMoreBtn: {
    marginTop: 10,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
  },
  showMoreText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
});
