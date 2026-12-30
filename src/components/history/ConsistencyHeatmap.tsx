import * as Haptics from 'expo-haptics';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LayoutChangeEvent, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { STRINGS } from '../../constants/strings';
import { useTheme } from '../../theme/ThemeContext';
import type { HeatmapDayCell } from '../../types/models';
import { blendHexColors } from '../../utils/color';
import { NumericText } from '../ui/NumericText';

interface ConsistencyHeatmapProps {
  year: number;
  availableYears: number[];
  weeksGrid: HeatmapDayCell[][];
  totalWorkouts: number;
  totalWorkingSets: number;
  thisWeekWorkouts: number;
  currentWeekIndex: number;
  onSelectYear: (year: number) => void;
}

const WEEKDAY_LABELS = ['Mon', '', 'Wed', '', 'Fri', '', ''] as const;
const CELL_SIZE = 13;
const CELL_GAP = 3.5;
const COL_STEP = CELL_SIZE + CELL_GAP;
const GRID_RIGHT_PAD = 8;

export function ConsistencyHeatmap({
  year,
  availableYears,
  weeksGrid,
  totalWorkouts,
  totalWorkingSets,
  thisWeekWorkouts,
  currentWeekIndex,
  onSelectYear,
}: ConsistencyHeatmapProps) {
  const { theme, tokens } = useTheme();
  const [selectedCell, setSelectedCell] = useState<HeatmapDayCell | null>(null);
  const [viewportWidth, setViewportWidth] = useState<number>(0);

  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const lastAutoScrollKeyRef = useRef<string>('');

  const currentCalendarYear = new Date().getFullYear();
  const isCurrentYear = year === currentCalendarYear;

  // Reset selected day caption whenever year changes
  useEffect(() => {
    setSelectedCell(null);
  }, [year]);

  // Compute 5 distinct shade steps adapted cleanly for Dark/OLED (Volta, Crimson) and Light (Matcha, Chalk) themes
  const palette = useMemo(() => {
    const emptyBase = theme.isDark
      ? blendHexColors(tokens.surfaceElevated, tokens.border, 0.35)
      : blendHexColors(tokens.bg, tokens.border, 0.55);

    return [
      emptyBase,
      blendHexColors(emptyBase, tokens.accent, theme.isDark ? 0.28 : 0.3),
      blendHexColors(emptyBase, tokens.accent, theme.isDark ? 0.5 : 0.52),
      blendHexColors(emptyBase, tokens.accent, theme.isDark ? 0.74 : 0.76),
      tokens.accent,
    ] as const;
  }, [theme.isDark, tokens.surfaceElevated, tokens.bg, tokens.border, tokens.accent]);

  // Compute month labels (`Jan`–`Dec`) positioned precisely above the column containing the 1st of each month
  const monthMarkers = useMemo(() => {
    const markers: Array<{ label: string; left: number }> = [];
    const seenMonths = new Set<number>();

    weeksGrid.forEach((col, wIdx) => {
      for (const cell of col) {
        if (cell.isOutsideYear) continue;
        const [y, m, d] = cell.dateKey.split('-').map(Number);
        if (!y || !m || !d) continue;
        const monthIdx = m - 1;
        if (!seenMonths.has(monthIdx) && (d === 1 || wIdx === 0)) {
          seenMonths.add(monthIdx);
          const dt = new Date(y, monthIdx, d);
          const label = dt.toLocaleDateString('en-US', { month: 'short' });
          markers.push({ label, left: wIdx * COL_STEP });
          break;
        }
      }
    });

    return markers;
  }, [weeksGrid]);

  const totalContentWidth = useMemo(() => {
    if (weeksGrid.length === 0) return 0;
    return weeksGrid.length * CELL_SIZE + (weeksGrid.length - 1) * CELL_GAP + GRID_RIGHT_PAD;
  }, [weeksGrid.length]);

  const performAutoScroll = useCallback(
    (animated: boolean) => {
      if (!scrollRef.current || viewportWidth <= 0 || totalContentWidth <= 0) return;

      const maxScrollX = Math.max(0, totalContentWidth - viewportWidth);
      let targetX = maxScrollX;

      if (isCurrentYear && currentWeekIndex >= 0) {
        // Align the current week neatly near the right edge so recent activity is immediately visible
        const currentColRightEdge = (currentWeekIndex + 1) * COL_STEP + GRID_RIGHT_PAD;
        targetX = Math.max(0, Math.min(maxScrollX, currentColRightEdge - viewportWidth));
      }

      scrollRef.current.scrollTo({ x: targetX, animated });
    },
    [viewportWidth, totalContentWidth, isCurrentYear, currentWeekIndex]
  );

  // Auto-scroll when viewport width is measured or when year / week grid changes
  useEffect(() => {
    if (viewportWidth <= 0 || weeksGrid.length === 0) return;
    const scrollKey = `${year}-${weeksGrid.length}-${currentWeekIndex}`;
    const isInitialMount = lastAutoScrollKeyRef.current === '';
    if (lastAutoScrollKeyRef.current !== scrollKey) {
      lastAutoScrollKeyRef.current = scrollKey;
      const timer = setTimeout(() => {
        performAutoScroll(!isInitialMount);
      }, 40);
      return () => clearTimeout(timer);
    }
  }, [year, weeksGrid.length, currentWeekIndex, viewportWidth, performAutoScroll]);

  const handleScrollLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (Number.isFinite(w) && w > 0 && Math.abs(w - viewportWidth) > 1) {
      setViewportWidth(w);
    }
  };

  // Year navigation bounds
  const yearIdx = availableYears.indexOf(year);
  const canGoPrev = yearIdx > 0;
  const canGoNext = yearIdx >= 0 && yearIdx < availableYears.length - 1;

  const handleStepYear = (delta: -1 | 1) => {
    const nextIdx = yearIdx + delta;
    if (nextIdx < 0 || nextIdx >= availableYears.length) return;
    Haptics.selectionAsync().catch(() => {});
    onSelectYear(availableYears[nextIdx]);
  };

  const formatCellCaption = (cell: HeatmapDayCell): string => {
    const [y, m, d] = cell.dateKey.split('-').map(Number);
    const dt = new Date(y, (m || 1) - 1, d || 1);
    const dateLabel = dt.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    if (cell.workoutCount === 0) {
      return `${dateLabel} • Rest day`;
    }
    return `${dateLabel} • ${cell.workoutCount} ${cell.workoutCount === 1 ? 'workout' : 'workouts'} • ${cell.workingSetsCount} ${cell.workingSetsCount === 1 ? 'set' : 'sets'}`;
  };

  const controlBg = theme.isDark ? tokens.surfaceElevated : tokens.bg;

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: tokens.surface, borderColor: tokens.border },
      ]}
    >
      {/* Top Header: Title + Selected Year Summary & < Year > Selector */}
      <View style={styles.headerRow}>
        <View style={styles.titleBlock}>
          <Text style={[styles.title, { color: tokens.textPrimary }]}>
            {STRINGS.history.heatmapTitle}
          </Text>
          <NumericText style={[styles.summarySub, { color: tokens.textSecondary }]}>
            {totalWorkouts} {totalWorkouts === 1 ? 'workout' : 'workouts'} in {year}
            {isCurrentYear && thisWeekWorkouts > 0
              ? ` • ${thisWeekWorkouts} this week`
              : ''}
          </NumericText>
        </View>

        <View
          style={[
            styles.yearSelector,
            { backgroundColor: controlBg, borderColor: tokens.border },
          ]}
        >
          <Pressable
            onPress={() => handleStepYear(-1)}
            disabled={!canGoPrev}
            hitSlop={8}
            style={({ pressed }) => [
              styles.yearArrowBtn,
              {
                opacity: canGoPrev ? (pressed ? 0.65 : 1) : 0.28,
              },
            ]}
          >
            <ChevronLeft size={15} color={tokens.textPrimary} strokeWidth={2.6} />
          </Pressable>

          <Pressable
            onPress={() => {
              if (!isCurrentYear && availableYears.includes(currentCalendarYear)) {
                Haptics.selectionAsync().catch(() => {});
                onSelectYear(currentCalendarYear);
              }
            }}
            style={styles.yearValueWrap}
          >
            <NumericText style={[styles.yearValueText, { color: tokens.textPrimary }]}>
              {year}
            </NumericText>
          </Pressable>

          <Pressable
            onPress={() => handleStepYear(1)}
            disabled={!canGoNext}
            hitSlop={8}
            style={({ pressed }) => [
              styles.yearArrowBtn,
              {
                opacity: canGoNext ? (pressed ? 0.65 : 1) : 0.28,
              },
            ]}
          >
            <ChevronRight size={15} color={tokens.textPrimary} strokeWidth={2.6} />
          </Pressable>
        </View>
      </View>

      {/* Full-Year Scrollable Grid with Pinned Left Weekday Labels */}
      <View style={styles.gridWrapper}>
        {/* Pinned Mon / Wed / Fri Labels */}
        <View style={styles.dayLabelsCol}>
          <View style={styles.monthSpacer} />
          {WEEKDAY_LABELS.map((lbl, idx) => (
            <View key={idx} style={styles.dayLabelCell}>
              <Text style={[styles.dayLabelText, { color: tokens.textMuted }]}>
                {lbl}
              </Text>
            </View>
          ))}
        </View>

        {/* Horizontally Scrollable 52–53 Week Calendar */}
        <ScrollView
          ref={scrollRef}
          horizontal
          onLayout={handleScrollLayout}
          onContentSizeChange={() => {
            if (lastAutoScrollKeyRef.current === `${year}-${weeksGrid.length}-${currentWeekIndex}`) {
              performAutoScroll(false);
            }
          }}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[
            styles.scrollCanvas,
            { width: totalContentWidth },
          ]}
        >
          {/* Aligned Jan–Dec Month Labels Row */}
          <View style={[styles.monthHeaderRow, { width: totalContentWidth }]}>
            {monthMarkers.map((m) => (
              <Text
                key={`${year}-${m.label}-${m.left}`}
                style={[
                  styles.monthText,
                  { color: tokens.textMuted, left: m.left },
                ]}
                numberOfLines={1}
              >
                {m.label}
              </Text>
            ))}
          </View>

          {/* Uniform 52–53 Week Columns */}
          <View style={styles.columnsRow}>
            {weeksGrid.map((weekCol, wIdx) => (
              <View key={weekCol[0]?.dateKey ?? wIdx} style={styles.weekCol}>
                {weekCol.map((cell) => {
                  if (cell.isOutsideYear) {
                    return <View key={cell.dateKey} style={styles.outsideSpacer} />;
                  }

                  const isSelected = selectedCell?.dateKey === cell.dateKey;
                  const bg = cell.isFuture ? 'transparent' : palette[cell.intensity];

                  return (
                    <Pressable
                      key={cell.dateKey}
                      disabled={cell.isFuture}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setSelectedCell((prev) =>
                          prev?.dateKey === cell.dateKey ? null : cell
                        );
                      }}
                      style={[
                        styles.cell,
                        {
                          backgroundColor: bg,
                          borderColor: isSelected
                            ? tokens.textPrimary
                            : cell.isToday
                              ? tokens.accent
                              : cell.isFuture
                                ? tokens.border
                                : 'transparent',
                          borderWidth: isSelected
                            ? 1.5
                            : cell.isToday
                              ? 1.25
                              : cell.isFuture
                                ? 0.6
                                : 0,
                          opacity: cell.isFuture ? 0.25 : 1,
                        },
                      ]}
                    />
                  );
                })}
              </View>
            ))}
          </View>
        </ScrollView>
      </View>

      {/* Footer: Subtle Inline Selected Day Caption (when tapped) + Summary & Legend */}
      {selectedCell ? (
        <View
          style={[
            styles.selectedCaptionBar,
            { backgroundColor: controlBg, borderColor: tokens.border },
          ]}
        >
          <NumericText style={[styles.selectedCaptionText, { color: tokens.textPrimary }]}>
            {formatCellCaption(selectedCell)}
          </NumericText>
        </View>
      ) : null}

      <View style={styles.footerRow}>
        <NumericText style={[styles.captionText, { color: tokens.textMuted }]} numberOfLines={1}>
          {totalWorkingSets} working sets in {year}
        </NumericText>

        <View style={styles.legendRow}>
          <Text style={[styles.legendText, { color: tokens.textMuted }]}>
            {STRINGS.history.heatmapLess}
          </Text>
          {palette.map((color, idx) => (
            <View key={idx} style={[styles.legendSwatch, { backgroundColor: color }]} />
          ))}
          <Text style={[styles.legendText, { color: tokens.textMuted }]}>
            {STRINGS.history.heatmapMore}
          </Text>
        </View>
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
    justifyContent: 'space-between',
    marginBottom: 13,
    gap: 10,
  },
  titleBlock: {
    flex: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  summarySub: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  yearSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 11,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 3,
    height: 32,
  },
  yearArrowBtn: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  yearValueWrap: {
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  yearValueText: {
    fontSize: 13,
    fontWeight: '800',
  },
  gridWrapper: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  dayLabelsCol: {
    width: 28,
    marginRight: 6,
    gap: CELL_GAP,
  },
  monthSpacer: {
    height: 16,
  },
  dayLabelCell: {
    height: CELL_SIZE,
    justifyContent: 'center',
  },
  dayLabelText: {
    fontSize: 9.5,
    fontWeight: '700',
  },
  scrollCanvas: {
    paddingRight: GRID_RIGHT_PAD,
  },
  monthHeaderRow: {
    height: 16,
    marginBottom: CELL_GAP,
    position: 'relative',
  },
  monthText: {
    position: 'absolute',
    top: 1,
    fontSize: 10,
    fontWeight: '700',
  },
  columnsRow: {
    flexDirection: 'row',
    gap: CELL_GAP,
  },
  weekCol: {
    width: CELL_SIZE,
    gap: CELL_GAP,
  },
  outsideSpacer: {
    width: CELL_SIZE,
    height: CELL_SIZE,
  },
  cell: {
    width: CELL_SIZE,
    height: CELL_SIZE,
    borderRadius: 3.2,
  },
  selectedCaptionBar: {
    marginTop: 11,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
  },
  selectedCaptionText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    gap: 10,
  },
  captionText: {
    fontSize: 11.5,
    fontWeight: '600',
    flex: 1,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3.5,
  },
  legendText: {
    fontSize: 10,
    fontWeight: '600',
    marginHorizontal: 2,
  },
  legendSwatch: {
    width: 10,
    height: 10,
    borderRadius: 2.5,
  },
});
