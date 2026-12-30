import * as Haptics from 'expo-haptics';
import { Check, Search, X } from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { MUSCLE_GROUPS } from '../../constants/config';
import { STRINGS } from '../../constants/strings';
import { useTheme } from '../../theme/ThemeContext';
import type { AnalyticsExerciseOption, MuscleGroup } from '../../types/models';
import { formatRelativeDate } from '../../utils/format';
import { Chip } from '../ui/Chip';
import { ModalSheet } from '../ui/ModalSheet';
import { NumericText } from '../ui/NumericText';

interface AnalyticsExercisePickerModalProps {
  visible: boolean;
  options: AnalyticsExerciseOption[];
  selectedId: string | null;
  onClose: () => void;
  onSelect: (exercise: AnalyticsExerciseOption) => void;
}

export function AnalyticsExercisePickerModal({
  visible,
  options,
  selectedId,
  onClose,
  onSelect,
}: AnalyticsExercisePickerModalProps) {
  const { theme, tokens } = useTheme();
  const [search, setSearch] = useState('');
  const [muscleFilter, setMuscleFilter] = useState<MuscleGroup | 'All'>('All');

  useEffect(() => {
    if (!visible) {
      setSearch('');
      setMuscleFilter('All');
    }
  }, [visible]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return options.filter((opt) => {
      if (muscleFilter !== 'All' && opt.muscle_group !== muscleFilter) {
        return false;
      }
      if (!q) return true;
      return (
        opt.name.toLowerCase().includes(q) ||
        opt.muscle_group.toLowerCase().includes(q) ||
        opt.equipment.toLowerCase().includes(q)
      );
    });
  }, [options, search, muscleFilter]);

  const loggedCount = useMemo(
    () => options.filter((o) => o.session_count > 0).length,
    [options]
  );

  const subtleBg = theme.isDark ? tokens.surfaceElevated : tokens.surface;

  return (
    <ModalSheet
      visible={visible}
      onClose={onClose}
      title={STRINGS.progress.pickExercise}
      subtitle={
        loggedCount > 0
          ? `${loggedCount} ${loggedCount === 1 ? 'movement' : 'movements'} with logged history prioritized`
          : 'Search movements by name, muscle group, or equipment'
      }
      fullHeight
    >
      <View style={styles.container}>
        {/* Search Input */}
        <View style={styles.searchWrap}>
          <View
            style={[
              styles.searchBox,
              { backgroundColor: subtleBg, borderColor: tokens.border },
            ]}
          >
            <Search size={17} color={tokens.textMuted} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder={STRINGS.exerciseLibrary.searchPlaceholder}
              placeholderTextColor={tokens.textMuted}
              style={[styles.searchInput, { color: tokens.textPrimary }]}
              autoCorrect={false}
            />
            {search.length > 0 ? (
              <Pressable onPress={() => setSearch('')} hitSlop={10}>
                <X size={16} color={tokens.textMuted} />
              </Pressable>
            ) : null}
          </View>

          {/* Muscle Filter Chips */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsScroll}
            keyboardShouldPersistTaps="handled"
          >
            <Chip
              label={STRINGS.common.all}
              selected={muscleFilter === 'All'}
              onPress={() => setMuscleFilter('All')}
              compact
            />
            {MUSCLE_GROUPS.map((mg) => (
              <Chip
                key={mg}
                label={mg}
                selected={muscleFilter === mg}
                onPress={() => setMuscleFilter(mg)}
                compact
              />
            ))}
          </ScrollView>
        </View>

        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Text style={[styles.emptyTitle, { color: tokens.textPrimary }]}>
                {STRINGS.exerciseLibrary.emptySearchTitle}
              </Text>
              <Text style={[styles.emptySub, { color: tokens.textSecondary }]}>
                Try adjusting your search or muscle group filter.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const isSelected = item.id === selectedId;
            const hasHistory = item.session_count > 0;

            return (
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  onSelect(item);
                  onClose();
                }}
                style={({ pressed }) => [
                  styles.rowCard,
                  {
                    backgroundColor: pressed
                      ? tokens.surfacePressed
                      : tokens.surface,
                    borderColor: isSelected ? tokens.accent : tokens.border,
                    borderWidth: isSelected ? 1.5 : StyleSheet.hairlineWidth,
                  },
                ]}
              >
                <View style={styles.rowInfo}>
                  <Text
                    style={[styles.exName, { color: tokens.textPrimary }]}
                    numberOfLines={1}
                  >
                    {item.name}
                  </Text>
                  <Text style={[styles.exMeta, { color: tokens.textMuted }]}>
                    {item.muscle_group} • {item.equipment}
                    {hasHistory && item.last_performed_at
                      ? ` • ${STRINGS.common.lastPerformed} ${formatRelativeDate(item.last_performed_at)}`
                      : ''}
                  </Text>
                </View>

                {hasHistory ? (
                  <View style={[styles.historyPill, { backgroundColor: tokens.accentSoft }]}>
                    <NumericText style={[styles.historyPillText, { color: tokens.accent }]}>
                      {item.session_count} {item.session_count === 1 ? 'log' : 'logs'}
                    </NumericText>
                  </View>
                ) : (
                  <Text style={[styles.noLogsText, { color: tokens.textMuted }]}>0 logs</Text>
                )}

                {isSelected ? (
                  <View style={[styles.checkCircle, { backgroundColor: tokens.accent }]}>
                    <Check size={13} color={tokens.accentText} strokeWidth={3} />
                  </View>
                ) : null}
              </Pressable>
            );
          }}
        />
      </View>
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  searchWrap: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 6,
    gap: 10,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    borderRadius: 13,
    paddingHorizontal: 13,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 9,
  },
  searchInput: {
    flex: 1,
    fontSize: 14.5,
    paddingVertical: 0,
  },
  chipsScroll: {
    paddingRight: 8,
    paddingBottom: 4,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 28,
    gap: 8,
  },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 15,
    gap: 10,
  },
  rowInfo: {
    flex: 1,
  },
  exName: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  exMeta: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  historyPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  historyPillText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  noLogsText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyBox: {
    paddingVertical: 44,
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 6,
  },
  emptySub: {
    fontSize: 13,
    textAlign: 'center',
  },
});
