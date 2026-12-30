import * as Haptics from 'expo-haptics';
import { Activity, Plus, Scale, Trash2 } from 'lucide-react-native';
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
import type { BodyweightTrendPoint } from '../../db/repositories/bodyweightRepo';
import { useTheme } from '../../theme/ThemeContext';
import type { BodyweightLog, WeightUnit } from '../../types/models';
import {
  buildAreaPath,
  buildLinePath,
  computeNiceYScale,
  formatAxisTick,
  formatShortChartDate,
  mapSeriesToCoords,
  roundSvg,
} from '../../utils/chartMath';
import { hexWithAlpha, toLocalDateKey } from '../../utils/color';
import { formatWeight, kgToDisplay } from '../../utils/units';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { NumericText } from '../ui/NumericText';
import { LogBodyweightModal } from './LogBodyweightModal';

interface BodyweightSectionProps {
  logs: BodyweightLog[];
  trendPoints: BodyweightTrendPoint[];
  unit: WeightUnit;
  onSaveLog: (loggedDate: string, weightKg: number, note: string | null) => Promise<void>;
  onDeleteLog: (id: string) => Promise<void>;
}

const CHART_HEIGHT = 188;
const PLOT_LEFT = 42;
const PLOT_RIGHT_PAD = 14;
const PLOT_TOP = 14;
const PLOT_BOTTOM_PAD = 28;

export function BodyweightSection({
  logs,
  trendPoints,
  unit,
  onSaveLog,
  onDeleteLog,
}: BodyweightSectionProps) {
  const { theme, tokens } = useTheme();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<{
    date: string;
    weightKg: number | null;
    note: string | null;
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BodyweightLog | null>(null);

  const [chartWidth, setChartWidth] = useState<number>(308);
  const [selectedIdx, setSelectedIdx] = useState<number>(-1);
  const [showAllLogs, setShowAllLogs] = useState(false);

  useEffect(() => {
    setSelectedIdx(trendPoints.length > 0 ? trendPoints.length - 1 : -1);
  }, [trendPoints.length]);

  const activeIndex =
    trendPoints.length === 0
      ? -1
      : selectedIdx >= 0 && selectedIdx < trendPoints.length
        ? selectedIdx
        : trendPoints.length - 1;

  const activePoint = activeIndex >= 0 ? trendPoints[activeIndex] : null;
  const latestPoint =
    trendPoints.length > 0 ? trendPoints[trendPoints.length - 1] : null;

  const dailyDisplay = useMemo(
    () => trendPoints.map((p) => kgToDisplay(p.weight_kg, unit)),
    [trendPoints, unit]
  );

  const avgDisplay = useMemo(
    () => trendPoints.map((p) => kgToDisplay(p.moving_avg_7d_kg, unit)),
    [trendPoints, unit]
  );

  const yScale = useMemo(
    () => computeNiceYScale([...dailyDisplay, ...avgDisplay], { clampZeroFloor: false }),
    [dailyDisplay, avgDisplay]
  );

  const safeSvgWidth = Math.max(220, Math.round(chartWidth));
  const plotWidth = Math.max(40, safeSvgWidth - PLOT_LEFT - PLOT_RIGHT_PAD);
  const plotHeight = CHART_HEIGHT - PLOT_TOP - PLOT_BOTTOM_PAD;
  const baselineY = PLOT_TOP + plotHeight;

  const dailyCoords = useMemo(
    () =>
      mapSeriesToCoords(dailyDisplay, yScale.yMin, yScale.yMax, {
        left: PLOT_LEFT,
        top: PLOT_TOP,
        width: plotWidth,
        height: plotHeight,
      }),
    [dailyDisplay, yScale.yMin, yScale.yMax, plotWidth, plotHeight]
  );

  const avgCoords = useMemo(
    () =>
      mapSeriesToCoords(avgDisplay, yScale.yMin, yScale.yMax, {
        left: PLOT_LEFT,
        top: PLOT_TOP,
        width: plotWidth,
        height: plotHeight,
      }),
    [avgDisplay, yScale.yMin, yScale.yMax, plotWidth, plotHeight]
  );

  const dailyLinePath = useMemo(() => buildLinePath(dailyCoords), [dailyCoords]);
  const avgLinePath = useMemo(() => buildLinePath(avgCoords), [avgCoords]);
  const avgAreaPath = useMemo(
    () => buildAreaPath(avgCoords, baselineY),
    [avgCoords, baselineY]
  );

  const avgChangeDisplay = useMemo(() => {
    if (avgDisplay.length < 2) return null;
    return Math.round((avgDisplay[avgDisplay.length - 1] - avgDisplay[0]) * 10) / 10;
  }, [avgDisplay]);

  const handleChartLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (Number.isFinite(w) && w > 120 && Math.abs(w - chartWidth) > 1) {
      setChartWidth(w);
    }
  };

  const openNewWeightModal = () => {
    const today = toLocalDateKey(new Date());
    const todayExisting = logs.find((l) => l.logged_date === today);
    setEditingEntry({
      date: today,
      weightKg: todayExisting?.weight_kg ?? latestPoint?.weight_kg ?? null,
      note: todayExisting?.note ?? null,
    });
    setModalOpen(true);
  };

  const openEditLogModal = (log: BodyweightLog) => {
    Haptics.selectionAsync().catch(() => {});
    setEditingEntry({
      date: log.logged_date,
      weightKg: log.weight_kg,
      note: log.note,
    });
    setModalOpen(true);
  };

  const innerBoxBg = theme.isDark ? tokens.surfaceElevated : tokens.bg;
  const visibleLogs = showAllLogs ? logs : logs.slice(0, 7);

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: tokens.surface, borderColor: tokens.border },
      ]}
    >
      {/* Header + "+ Log Weight" Button */}
      <View style={styles.headerRow}>
        <View style={[styles.iconBadge, { backgroundColor: tokens.accentSoft }]}>
          <Scale size={18} color={tokens.accent} />
        </View>
        <Text style={[styles.title, { color: tokens.textPrimary }]}>
          {STRINGS.progress.bodyweightTitle}
        </Text>
        <Button
          label={`+ ${STRINGS.progress.logWeightCta}`}
          onPress={openNewWeightModal}
          size="sm"
        />
      </View>

      {trendPoints.length === 0 ? (
        <View
          style={[
            styles.emptyBox,
            { backgroundColor: innerBoxBg, borderColor: tokens.border },
          ]}
        >
          <Activity size={24} color={tokens.textMuted} />
          <Text style={[styles.emptyTitle, { color: tokens.textPrimary }]}>
            {STRINGS.progress.noBodyweightTitle}
          </Text>
          <Text style={[styles.emptySub, { color: tokens.textSecondary }]}>
            {STRINGS.progress.noBodyweightSub}
          </Text>
          <View style={styles.emptyCtaWrap}>
            <Button
              label={`+ ${STRINGS.progress.logWeightCta}`}
              onPress={openNewWeightModal}
              variant="soft"
              size="sm"
              icon={<Plus size={15} color={tokens.accent} strokeWidth={2.6} />}
            />
          </View>
        </View>
      ) : (
        <>
          {/* Summary KPI Strip */}
          {latestPoint ? (
            <View style={styles.kpiRow}>
              <View
                style={[
                  styles.kpiBox,
                  { backgroundColor: innerBoxBg, borderColor: tokens.border },
                ]}
              >
                <Text style={[styles.kpiLabel, { color: tokens.textMuted }]}>Latest</Text>
                <NumericText style={[styles.kpiVal, { color: tokens.textPrimary }]}>
                  {formatWeight(latestPoint.weight_kg, unit)}
                </NumericText>
              </View>

              <View
                style={[
                  styles.kpiBox,
                  { backgroundColor: innerBoxBg, borderColor: tokens.border },
                ]}
              >
                <Text style={[styles.kpiLabel, { color: tokens.textMuted }]}>
                  {STRINGS.progress.movingAvgLegend}
                </Text>
                <NumericText style={[styles.kpiVal, { color: tokens.accent }]}>
                  {formatWeight(latestPoint.moving_avg_7d_kg, unit)}
                </NumericText>
              </View>

              <View
                style={[
                  styles.kpiBox,
                  { backgroundColor: innerBoxBg, borderColor: tokens.border },
                ]}
              >
                <Text style={[styles.kpiLabel, { color: tokens.textMuted }]}>Avg Trend</Text>
                <NumericText style={[styles.kpiVal, { color: tokens.textPrimary }]}>
                  {avgChangeDisplay === null
                    ? '—'
                    : `${avgChangeDisplay > 0 ? '+' : ''}${avgChangeDisplay} ${unit}`}
                </NumericText>
              </View>
            </View>
          ) : null}

          {/* Dual-Series SVG Trend Chart (Daily + 7-Day Moving Average) */}
          <View
            onLayout={handleChartLayout}
            style={[
              styles.chartWrap,
              { backgroundColor: innerBoxBg, borderColor: tokens.border },
            ]}
          >
            {/* Point Inspector & Legend */}
            <View style={styles.chartTopRow}>
              {activePoint ? (
                <View style={styles.inspectCol}>
                  <View style={styles.inspectNumsRow}>
                    <NumericText style={[styles.inspectPrimary, { color: tokens.textPrimary }]}>
                      {formatWeight(activePoint.weight_kg, unit)}
                    </NumericText>
                    <NumericText style={[styles.inspectAvg, { color: tokens.accent }]}>
                      Avg {formatWeight(activePoint.moving_avg_7d_kg, unit)}
                    </NumericText>
                  </View>
                  <Text
                    style={[styles.inspectDate, { color: tokens.textMuted }]}
                    numberOfLines={1}
                  >
                    {formatShortChartDate(activePoint.logged_date)}
                    {activePoint.note ? ` • ${activePoint.note}` : ''}
                  </Text>
                </View>
              ) : null}

              <View style={styles.legendRow}>
                <View style={styles.legendItem}>
                  <View
                    style={[
                      styles.legendDot,
                      { backgroundColor: tokens.textSecondary },
                    ]}
                  />
                  <Text style={[styles.legendLabel, { color: tokens.textMuted }]}>
                    {STRINGS.progress.dailyEntryLegend}
                  </Text>
                </View>

                <View style={styles.legendItem}>
                  <View
                    style={[styles.legendLine, { backgroundColor: tokens.accent }]}
                  />
                  <Text style={[styles.legendLabel, { color: tokens.textSecondary }]}>
                    {STRINGS.progress.movingAvgLegend}
                  </Text>
                </View>
              </View>
            </View>

            <Svg
              width={safeSvgWidth}
              height={CHART_HEIGHT}
              viewBox={`0 0 ${safeSvgWidth} ${CHART_HEIGHT}`}
            >
              <Defs>
                <LinearGradient id="bwAvgAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <Stop
                    offset="0%"
                    stopColor={tokens.accent}
                    stopOpacity={theme.isDark ? '0.24' : '0.18'}
                  />
                  <Stop offset="100%" stopColor={tokens.accent} stopOpacity="0.0" />
                </LinearGradient>
              </Defs>

              {/* Horizontal Gridlines & Axis Ticks */}
              {yScale.ticks.map((tickVal, idx) => {
                const denom = yScale.yMax - yScale.yMin;
                const ratio = denom > 1e-9 ? (tickVal - yScale.yMin) / denom : 0.5;
                const y = roundSvg(PLOT_TOP + plotHeight - ratio * plotHeight);
                return (
                  <G key={`bw-tick-${idx}`}>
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

              {/* 1-Point Edge Case vs 2+ Points Dual Series */}
              {dailyCoords.length === 1 ? (
                <G>
                  <Line
                    x1={PLOT_LEFT}
                    y1={dailyCoords[0].y}
                    x2={PLOT_LEFT + plotWidth}
                    y2={dailyCoords[0].y}
                    stroke={hexWithAlpha(tokens.accent, 0.5)}
                    strokeWidth={1.5}
                    strokeDasharray="4,4"
                  />
                  <Circle
                    cx={dailyCoords[0].x}
                    cy={dailyCoords[0].y}
                    r={12}
                    fill={hexWithAlpha(tokens.accent, 0.2)}
                  />
                  <Circle
                    cx={dailyCoords[0].x}
                    cy={dailyCoords[0].y}
                    r={5.5}
                    fill={tokens.accent}
                    stroke={tokens.surface}
                    strokeWidth={2}
                  />
                </G>
              ) : (
                <G>
                  {/* 7-Day Avg Area Fill */}
                  {avgAreaPath ? <Path d={avgAreaPath} fill="url(#bwAvgAreaGrad)" /> : null}

                  {/* Daily Weigh-in Subtle Dashed Connector */}
                  {dailyLinePath ? (
                    <Path
                      d={dailyLinePath}
                      fill="none"
                      stroke={hexWithAlpha(tokens.textSecondary, 0.42)}
                      strokeWidth={1.4}
                      strokeDasharray="3,3"
                    />
                  ) : null}

                  {/* 7-Day Moving Average Bold Trend Line */}
                  {avgLinePath ? (
                    <Path
                      d={avgLinePath}
                      fill="none"
                      stroke={tokens.accent}
                      strokeWidth={2.6}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  ) : null}

                  {/* Selected Day Vertical Guide */}
                  {activeIndex >= 0 && dailyCoords[activeIndex] ? (
                    <Line
                      x1={dailyCoords[activeIndex].x}
                      y1={PLOT_TOP}
                      x2={dailyCoords[activeIndex].x}
                      y2={baselineY}
                      stroke={hexWithAlpha(tokens.accent, 0.45)}
                      strokeWidth={1.2}
                      strokeDasharray="3,3"
                    />
                  ) : null}

                  {/* Daily Entry Dots */}
                  {dailyCoords.map((pt, idx) => {
                    const isActive = idx === activeIndex;
                    const showDot = dailyCoords.length <= 32 || isActive || idx === dailyCoords.length - 1;
                    if (!showDot) return null;
                    return (
                      <Circle
                        key={`bw-daily-${idx}`}
                        cx={pt.x}
                        cy={pt.y}
                        r={isActive ? 4.2 : 2.8}
                        fill={isActive ? tokens.textPrimary : tokens.surface}
                        stroke={tokens.textSecondary}
                        strokeWidth={1.6}
                      />
                    );
                  })}

                  {/* Active 7-Day Avg Marker */}
                  {activeIndex >= 0 && avgCoords[activeIndex] ? (
                    <Circle
                      cx={avgCoords[activeIndex].x}
                      cy={avgCoords[activeIndex].y}
                      r={4.8}
                      fill={tokens.accent}
                      stroke={tokens.surface}
                      strokeWidth={2}
                    />
                  ) : null}

                  {/* Hit Targets */}
                  {dailyCoords.map((pt, idx) => {
                    const sliceW = Math.max(8, plotWidth / dailyCoords.length);
                    const rawX = pt.x - sliceW / 2;
                    const clampedX = roundSvg(
                      Math.max(PLOT_LEFT - 4, Math.min(PLOT_LEFT + plotWidth - 4, rawX))
                    );
                    return (
                      <Rect
                        key={`bw-hit-${idx}`}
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

              {/* X-Axis Labels */}
              {trendPoints.length === 1 ? (
                <SvgText
                  x={dailyCoords[0].x}
                  y={CHART_HEIGHT - 8}
                  fontSize="10"
                  fontWeight="600"
                  fill={tokens.textMuted}
                  textAnchor="middle"
                >
                  {formatShortChartDate(trendPoints[0].logged_date)}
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
                    {formatShortChartDate(trendPoints[0].logged_date)}
                  </SvgText>
                  {trendPoints.length >= 4 ? (
                    <SvgText
                      x={roundSvg(PLOT_LEFT + plotWidth / 2)}
                      y={CHART_HEIGHT - 8}
                      fontSize="10"
                      fontWeight="600"
                      fill={tokens.textMuted}
                      textAnchor="middle"
                    >
                      {formatShortChartDate(
                        trendPoints[Math.floor(trendPoints.length / 2)].logged_date
                      )}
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
                    {formatShortChartDate(
                      trendPoints[trendPoints.length - 1].logged_date
                    )}
                  </SvgText>
                </G>
              )}
            </Svg>
          </View>

          {/* Recent Bodyweight Entries List with Delete Action */}
          {logs.length > 0 ? (
            <View style={styles.entriesSection}>
              <View style={styles.entriesHeaderRow}>
                <Text style={[styles.entriesTitle, { color: tokens.textPrimary }]}>
                  Recent Entries
                </Text>
                <NumericText style={[styles.entriesCount, { color: tokens.textMuted }]}>
                  {logs.length} {logs.length === 1 ? 'entry' : 'entries'}
                </NumericText>
              </View>

              <View style={styles.entriesList}>
                {visibleLogs.map((log) => (
                  <View
                    key={log.id}
                    style={[
                      styles.entryRow,
                      { backgroundColor: innerBoxBg, borderColor: tokens.border },
                    ]}
                  >
                    <Pressable
                      onPress={() => openEditLogModal(log)}
                      style={styles.entryMainTap}
                    >
                      <View style={styles.entryLeft}>
                        <Text style={[styles.entryDate, { color: tokens.textPrimary }]}>
                          {formatShortChartDate(log.logged_date)}{' '}
                          <Text style={[styles.entryYmd, { color: tokens.textMuted }]}>
                            ({log.logged_date})
                          </Text>
                        </Text>
                        {log.note ? (
                          <Text
                            style={[styles.entryNote, { color: tokens.textSecondary }]}
                            numberOfLines={1}
                          >
                            {log.note}
                          </Text>
                        ) : null}
                      </View>

                      <NumericText
                        style={[styles.entryWeight, { color: tokens.textPrimary }]}
                      >
                        {formatWeight(log.weight_kg, unit)}
                      </NumericText>
                    </Pressable>

                    <Pressable
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setDeleteTarget(log);
                      }}
                      hitSlop={10}
                      style={({ pressed }) => [
                        styles.deleteBtn,
                        {
                          backgroundColor: pressed
                            ? tokens.surfacePressed
                            : tokens.surface,
                          borderColor: tokens.border,
                        },
                      ]}
                    >
                      <Trash2 size={14} color={tokens.danger} />
                    </Pressable>
                  </View>
                ))}
              </View>

              {logs.length > 7 ? (
                <Pressable
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setShowAllLogs((prev) => !prev);
                  }}
                  style={[
                    styles.showMoreBtn,
                    { backgroundColor: innerBoxBg, borderColor: tokens.border },
                  ]}
                >
                  <Text style={[styles.showMoreText, { color: tokens.accent }]}>
                    {showAllLogs ? 'Show Fewer Entries' : `Show All ${logs.length} Entries`}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </>
      )}

      <LogBodyweightModal
        visible={modalOpen}
        unit={unit}
        initialDate={editingEntry?.date}
        initialWeightKg={editingEntry?.weightKg}
        initialNote={editingEntry?.note}
        onClose={() => setModalOpen(false)}
        onSave={onSaveLog}
      />

      <ConfirmDialog
        visible={Boolean(deleteTarget)}
        title="Delete Bodyweight Entry?"
        message={
          deleteTarget
            ? `Remove ${formatWeight(deleteTarget.weight_kg, unit)} logged on ${deleteTarget.logged_date}?`
            : ''
        }
        confirmLabel={STRINGS.common.delete}
        destructive
        onConfirm={async () => {
          if (!deleteTarget) return;
          const id = deleteTarget.id;
          setDeleteTarget(null);
          await onDeleteLog(id);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        }}
        onCancel={() => setDeleteTarget(null)}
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
  },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    fontSize: 16.5,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  emptyBox: {
    marginTop: 14,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 28,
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
  emptyCtaWrap: {
    marginTop: 8,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
  },
  kpiBox: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 9,
    borderRadius: 13,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 3,
  },
  kpiLabel: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  kpiVal: {
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: -0.2,
  },
  chartWrap: {
    marginTop: 12,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    paddingTop: 12,
    paddingBottom: 4,
    overflow: 'hidden',
  },
  chartTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    marginBottom: 4,
    gap: 8,
  },
  inspectCol: {
    flex: 1,
  },
  inspectNumsRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    gap: 8,
  },
  inspectPrimary: {
    fontSize: 19,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  inspectAvg: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  inspectDate: {
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 1,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 3,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  legendLine: {
    width: 14,
    height: 3,
    borderRadius: 2,
  },
  legendLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  entriesSection: {
    marginTop: 16,
  },
  entriesHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  entriesTitle: {
    fontSize: 14.5,
    fontWeight: '800',
  },
  entriesCount: {
    fontSize: 12,
    fontWeight: '700',
  },
  entriesList: {
    gap: 7,
  },
  entryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 13,
    paddingLeft: 13,
    paddingRight: 9,
    paddingVertical: 9,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  entryMainTap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  entryLeft: {
    flex: 1,
  },
  entryDate: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  entryYmd: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  entryNote: {
    fontSize: 12,
    marginTop: 2,
  },
  entryWeight: {
    fontSize: 14.5,
    fontWeight: '900',
  },
  deleteBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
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
