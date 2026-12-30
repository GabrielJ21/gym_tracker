import * as Haptics from 'expo-haptics';
import { AlertCircle } from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { STRINGS } from '../../constants/strings';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTheme } from '../../theme/ThemeContext';
import { calculatePlatesPerSide } from '../../utils/plates';
import { displayToKg, formatWeight, kgToDisplay } from '../../utils/units';
import { Button } from '../ui/Button';
import { ModalSheet } from '../ui/ModalSheet';
import { NumericText } from '../ui/NumericText';

interface PlateCalculatorSheetProps {
  visible: boolean;
  initialWeightKg: number;
  onClose: () => void;
  onApplyWeightKg?: (weightKg: number) => void;
}

const BAR_PRESETS_KG = [20, 15, 10, 0] as const;

export function PlateCalculatorSheet({
  visible,
  initialWeightKg,
  onClose,
  onApplyWeightKg,
}: PlateCalculatorSheetProps) {
  const { tokens } = useTheme();
  const settings = useSettingsStore((s) => s.settings);
  const unit = settings.weight_unit;

  const [barWeightKg, setBarWeightKg] = useState<number>(settings.default_bar_weight_kg);
  const [weightInput, setWeightInput] = useState<string>('');

  useEffect(() => {
    if (!visible) return;
    const defaultBar = settings.default_bar_weight_kg;
    setBarWeightKg(defaultBar);
    const startKg = initialWeightKg > 0 ? initialWeightKg : defaultBar + 40;
    setWeightInput(String(kgToDisplay(startKg, unit)));
  }, [visible, initialWeightKg, settings.default_bar_weight_kg, unit]);

  const targetWeightKg = useMemo(() => {
    const num = Number(weightInput);
    if (!Number.isFinite(num) || num < 0) return 0;
    return displayToKg(num, unit);
  }, [weightInput, unit]);

  const calc = useMemo(
    () => calculatePlatesPerSide(targetWeightKg, barWeightKg, settings.available_plates_kg),
    [targetWeightKg, barWeightKg, settings.available_plates_kg]
  );

  const stepDisplay = unit === 'kg' ? 2.5 : 5;

  const barChoicesKg = useMemo(() => {
    const customDefault = settings.default_bar_weight_kg;
    const matchesPreset = BAR_PRESETS_KG.some((p) => Math.abs(p - customDefault) < 0.1);
    if (matchesPreset) {
      return [...BAR_PRESETS_KG];
    }
    return [customDefault, ...BAR_PRESETS_KG];
  }, [settings.default_bar_weight_kg]);

  const bumpWeight = (deltaDisplay: number) => {
    Haptics.selectionAsync().catch(() => {});
    const cur = Number(weightInput) || 0;
    const next = Math.max(0, Math.round((cur + deltaDisplay) * 100) / 100);
    setWeightInput(String(next));
  };

  // Flatten individual plate slices for SVG barbell diagram (up to 10 plates rendered cleanly)
  const expandedPlates = useMemo(() => {
    const flat: Array<{
      plateKg: number;
      color: string;
      textColor: string;
      heightRatio: number;
    }> = [];
    for (const group of calc.platesPerSide) {
      for (let i = 0; i < group.count; i++) {
        flat.push({
          plateKg: group.plateKg,
          color: group.color,
          textColor: group.textColor,
          heightRatio: group.heightRatio,
        });
      }
    }
    return flat;
  }, [calc.platesPerSide]);

  const svgWidth = 320;
  const svgHeight = 148;
  const centerY = svgHeight / 2;
  const maxPlateHeight = 122;

  return (
    <ModalSheet
      visible={visible}
      onClose={onClose}
      title={STRINGS.activeWorkout.plateCalcTitle}
      subtitle={`Per-side loading (${unit})`}
      footer={
        onApplyWeightKg ? (
          <Button
            label={`${STRINGS.activeWorkout.plateCalcApply} (${formatWeight(calc.achievableWeightKg, unit)})`}
            onPress={() => {
              onApplyWeightKg(calc.achievableWeightKg);
              onClose();
            }}
            fullWidth
            size="lg"
          />
        ) : undefined
      }
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Target Weight Stepper & Input */}
        <View style={styles.inputRow}>
          <Pressable
            onPress={() => bumpWeight(-stepDisplay * 2)}
            style={[styles.stepBtn, { backgroundColor: tokens.surfaceElevated }]}
          >
            <NumericText style={[styles.stepBtnText, { color: tokens.textSecondary }]}>
              -{stepDisplay * 2}
            </NumericText>
          </Pressable>

          <Pressable
            onPress={() => bumpWeight(-stepDisplay)}
            style={[styles.stepBtn, { backgroundColor: tokens.surfaceElevated }]}
          >
            <NumericText style={[styles.stepBtnText, { color: tokens.textSecondary }]}>
              -{stepDisplay}
            </NumericText>
          </Pressable>

          <View
            style={[
              styles.weightInputBox,
              { backgroundColor: tokens.surfaceElevated, borderColor: tokens.accent },
            ]}
          >
            <TextInput
              value={weightInput}
              onChangeText={(txt) => setWeightInput(txt.replace(/[^0-9.]/g, ''))}
              keyboardType="decimal-pad"
              style={[styles.weightInput, { color: tokens.textPrimary }]}
              selectTextOnFocus
            />
            <Text style={[styles.unitSuffix, { color: tokens.textMuted }]}>{unit}</Text>
          </View>

          <Pressable
            onPress={() => bumpWeight(stepDisplay)}
            style={[styles.stepBtn, { backgroundColor: tokens.surfaceElevated }]}
          >
            <NumericText style={[styles.stepBtnText, { color: tokens.textPrimary }]}>
              +{stepDisplay}
            </NumericText>
          </Pressable>

          <Pressable
            onPress={() => bumpWeight(stepDisplay * 2)}
            style={[styles.stepBtn, { backgroundColor: tokens.surfaceElevated }]}
          >
            <NumericText style={[styles.stepBtnText, { color: tokens.textPrimary }]}>
              +{stepDisplay * 2}
            </NumericText>
          </Pressable>
        </View>

        {/* Bar Weight Quick Selector */}
        <View style={styles.barSelectorSection}>
          <Text style={[styles.smallLabel, { color: tokens.textMuted }]}>
            {STRINGS.activeWorkout.plateCalcBarWeight}
          </Text>
          <View style={styles.barPillsRow}>
            {barChoicesKg.map((bKg) => {
              const selected = Math.abs(barWeightKg - bKg) < 0.1;
              return (
                <Pressable
                  key={bKg}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setBarWeightKg(bKg);
                  }}
                  style={[
                    styles.barPill,
                    {
                      backgroundColor: selected ? tokens.accent : tokens.surfaceElevated,
                      borderColor: selected ? tokens.accent : tokens.border,
                    },
                  ]}
                >
                  <NumericText
                    style={[
                      styles.barPillText,
                      { color: selected ? tokens.accentText : tokens.textSecondary },
                    ]}
                  >
                    {bKg === 0 ? 'No Bar' : formatWeight(bKg, unit)}
                  </NumericText>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Visual Color-Coded Barbell Sleeve Diagram */}
        <View
          style={[
            styles.diagramCard,
            { backgroundColor: tokens.surface, borderColor: tokens.border },
          ]}
        >
          <View style={styles.diagramHeader}>
            <Text style={[styles.perSideHeading, { color: tokens.textSecondary }]}>
              {STRINGS.activeWorkout.plateCalcPerSide}
            </Text>
            <NumericText style={[styles.perSideWeight, { color: tokens.accent }]}>
              {formatWeight(calc.perSideKg, unit)} / side
            </NumericText>
          </View>

          <View style={styles.svgCenter}>
            <Svg width={svgWidth} height={svgHeight} viewBox={`0 0 ${svgWidth} ${svgHeight}`}>
              {/* Inner Bar Shaft (Left) */}
              <Rect
                x={8}
                y={centerY - 6}
                width={52}
                height={12}
                rx={3}
                fill="#64748B"
              />
              {/* Sleeve Stopper Collar */}
              <Rect
                x={58}
                y={centerY - 18}
                width={12}
                height={36}
                rx={3}
                fill="#94A3B8"
              />
              {/* Outer Loadable Barbell Sleeve */}
              <Rect
                x={70}
                y={centerY - 10}
                width={238}
                height={20}
                rx={4}
                fill="#475569"
              />

              {/* Stacked Color-Coded Plates */}
              <G>
                {expandedPlates.slice(0, 9).map((plate, idx) => {
                  const plateW = plate.plateKg >= 15 ? 24 : plate.plateKg >= 5 ? 20 : 16;
                  const plateH = Math.round(maxPlateHeight * plate.heightRatio);
                  const prevOffset = expandedPlates
                    .slice(0, idx)
                    .reduce(
                      (acc, p) => acc + (p.plateKg >= 15 ? 24 : p.plateKg >= 5 ? 20 : 16) + 3,
                      0
                    );
                  const x = 74 + prevOffset;
                  const y = centerY - plateH / 2;
                  const dispLabel = String(kgToDisplay(plate.plateKg, unit));

                  return (
                    <G key={`${plate.plateKg}-${idx}`}>
                      <Rect
                        x={x}
                        y={y}
                        width={plateW}
                        height={plateH}
                        rx={4}
                        fill={plate.color}
                      />
                      {plateH >= 54 ? (
                        <SvgText
                          x={x + plateW / 2}
                          y={centerY + 4}
                          fontSize={plateW >= 20 ? '9.5' : '8'}
                          fontWeight="bold"
                          fill={plate.textColor}
                          textAnchor="middle"
                        >
                          {dispLabel}
                        </SvgText>
                      ) : null}
                    </G>
                  );
                })}
              </G>
            </Svg>
          </View>

          {/* Per-Side Summary Chips */}
          {calc.belowBarWeight ? (
            <Text style={[styles.emptyNotice, { color: tokens.warning }]}>
              {STRINGS.activeWorkout.plateCalcBelowBar}
            </Text>
          ) : calc.platesPerSide.length === 0 ? (
            <Text style={[styles.emptyNotice, { color: tokens.textMuted }]}>
              {STRINGS.activeWorkout.plateCalcEmptyBar}
            </Text>
          ) : (
            <View style={styles.plateChipsWrap}>
              {calc.platesPerSide.map((p) => (
                <View
                  key={p.plateKg}
                  style={[
                    styles.plateChip,
                    { backgroundColor: tokens.surfaceElevated, borderColor: tokens.border },
                  ]}
                >
                  <View style={[styles.plateColorSwatch, { backgroundColor: p.color }]} />
                  <NumericText style={[styles.plateChipText, { color: tokens.textPrimary }]}>
                    {p.count} × {formatWeight(p.plateKg, unit)}
                  </NumericText>
                </View>
              ))}
            </View>
          )}

          {calc.remainderKg > 0.01 ? (
            <View
              style={[
                styles.remainderBanner,
                { backgroundColor: tokens.surfaceElevated, borderColor: tokens.warning },
              ]}
            >
              <AlertCircle size={14} color={tokens.warning} />
              <NumericText style={[styles.remainderText, { color: tokens.warning }]}>
                Closest loadable total: {formatWeight(calc.achievableWeightKg, unit)} (unmatched{' '}
                {formatWeight(calc.remainderKg, unit)})
              </NumericText>
            </View>
          ) : null}
        </View>
      </ScrollView>
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 18,
    gap: 16,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  stepBtn: {
    height: 46,
    paddingHorizontal: 10,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: {
    fontSize: 13,
    fontWeight: '800',
  },
  weightInputBox: {
    flex: 1,
    height: 50,
    borderRadius: 14,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    gap: 4,
  },
  weightInput: {
    fontSize: 20,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
    minWidth: 52,
    paddingVertical: 0,
  },
  unitSuffix: {
    fontSize: 13,
    fontWeight: '700',
  },
  barSelectorSection: {
    gap: 7,
  },
  smallLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  barPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  barPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  barPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  diagramCard: {
    borderRadius: 18,
    padding: 15,
    borderWidth: StyleSheet.hairlineWidth,
  },
  diagramHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  perSideHeading: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  perSideWeight: {
    fontSize: 14,
    fontWeight: '800',
  },
  svgCenter: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 4,
  },
  emptyNotice: {
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 4,
  },
  plateChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginTop: 8,
  },
  plateChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
  },
  plateColorSwatch: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  plateChipText: {
    fontSize: 13,
    fontWeight: '800',
  },
  remainderBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 12,
    padding: 10,
    borderRadius: 11,
    borderWidth: StyleSheet.hairlineWidth,
  },
  remainderText: {
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
});
