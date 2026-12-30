import { Check } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { THEME_LIST, type AppTheme } from '../../theme/tokens';
import { NumericText } from '../ui/NumericText';

export function ThemePickerGrid() {
  const { themeId, tokens, setTheme } = useTheme();

  return (
    <View style={styles.grid}>
      {THEME_LIST.map((item) => (
        <ThemeSwatchCard
          key={item.id}
          item={item}
          isActive={themeId === item.id}
          outerBorder={tokens.border}
          onSelect={() => setTheme(item.id)}
        />
      ))}
    </View>
  );
}

interface ThemeSwatchCardProps {
  item: AppTheme;
  isActive: boolean;
  outerBorder: string;
  onSelect: () => void;
}

function ThemeSwatchCard({ item, isActive, outerBorder, onSelect }: ThemeSwatchCardProps) {
  const t = item.tokens;
  const modeTag = item.id === 'amethyst' ? 'OLED' : item.isDark ? 'DARK' : 'LIGHT';

  return (
    <Pressable
      onPress={onSelect}
      style={({ pressed }) => [
        styles.cardWrapper,
        {
          backgroundColor: t.bg,
          borderColor: isActive ? t.accent : outerBorder,
          borderWidth: isActive ? 2 : 1,
          opacity: pressed ? 0.9 : 1,
        },
      ]}
    >
      {/* Mini Live App Preview Canvas */}
      <View
        style={[
          styles.previewSurface,
          {
            backgroundColor: t.surfaceElevated,
            borderColor: t.border,
          },
        ]}
      >
        <View style={styles.previewTopRow}>
          <View style={[styles.modePill, { backgroundColor: t.accentSoft }]}>
            <Text style={[styles.modePillText, { color: t.accent }]}>{modeTag}</Text>
          </View>

          {isActive ? (
            <View style={[styles.activeCheck, { backgroundColor: t.accent }]}>
              <Check size={12} color={t.accentText} strokeWidth={3.2} />
            </View>
          ) : (
            <View style={[styles.inactiveDot, { borderColor: t.border }]} />
          )}
        </View>

        {/* Simulated Set Row Preview */}
        <View style={styles.mockSetRow}>
          <View style={[styles.mockSetNum, { backgroundColor: t.surface }]}>
            <NumericText style={[styles.mockSetNumText, { color: t.textSecondary }]}>
              1
            </NumericText>
          </View>
          <View style={styles.mockBars}>
            <View style={[styles.mockLinePrimary, { backgroundColor: t.textPrimary }]} />
            <View style={[styles.mockLineSecondary, { backgroundColor: t.textMuted }]} />
          </View>
          <View style={[styles.mockAccentBtn, { backgroundColor: t.accent }]}>
            <Check size={10} color={t.accentText} strokeWidth={3} />
          </View>
        </View>

        {/* Superset Palette Dots */}
        <View style={styles.paletteRow}>
          {t.supersetPalette.map((hue, idx) => (
            <View key={idx} style={[styles.paletteDot, { backgroundColor: hue }]} />
          ))}
        </View>
      </View>

      {/* Theme Title & Subtitle */}
      <View style={styles.metaFooter}>
        <Text style={[styles.themeName, { color: t.textPrimary }]} numberOfLines={1}>
          {item.name}
        </Text>
        <Text style={[styles.themeSubtitle, { color: t.textSecondary }]} numberOfLines={1}>
          {item.subtitle}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  cardWrapper: {
    width: '48%',
    flexGrow: 1,
    minWidth: 150,
    borderRadius: 18,
    padding: 11,
  },
  previewSurface: {
    borderRadius: 12,
    padding: 10,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  previewTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modePill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  modePillText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  activeCheck: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inactiveDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
  },
  mockSetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  mockSetNum: {
    width: 20,
    height: 20,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mockSetNumText: {
    fontSize: 10,
    fontWeight: '700',
  },
  mockBars: {
    flex: 1,
    gap: 4,
  },
  mockLinePrimary: {
    height: 5,
    width: '78%',
    borderRadius: 3,
    opacity: 0.9,
  },
  mockLineSecondary: {
    height: 4,
    width: '50%',
    borderRadius: 2,
    opacity: 0.55,
  },
  mockAccentBtn: {
    width: 20,
    height: 20,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  paletteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  paletteDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  metaFooter: {
    marginTop: 10,
    paddingHorizontal: 2,
  },
  themeName: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  themeSubtitle: {
    fontSize: 11,
    marginTop: 2,
  },
});
