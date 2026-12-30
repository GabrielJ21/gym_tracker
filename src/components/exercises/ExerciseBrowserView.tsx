import * as Haptics from 'expo-haptics';
import { Check, Pin, Plus, Search, Trash2, X } from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { EQUIPMENT_TYPES, MUSCLE_GROUPS } from '../../constants/config';
import { STRINGS } from '../../constants/strings';
import { exerciseRepo } from '../../db/repositories/exerciseRepo';
import { useTheme } from '../../theme/ThemeContext';
import type { Equipment, Exercise, MuscleGroup } from '../../types/models';
import { formatRestDuration } from '../../utils/format';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { NumericText } from '../ui/NumericText';
import { CreateExerciseModal } from './CreateExerciseModal';

interface ExerciseBrowserViewProps {
  mode: 'picker' | 'library';
  selectedIds?: Set<string>;
  onToggleSelect?: (exercise: Exercise) => void;
  onExerciseCreated?: (exercise: Exercise) => void;
}

export function ExerciseBrowserView({
  mode,
  selectedIds,
  onToggleSelect,
  onExerciseCreated,
}: ExerciseBrowserViewProps) {
  const { tokens } = useTheme();

  const [search, setSearch] = useState('');
  const [muscleGroup, setMuscleGroup] = useState<MuscleGroup | 'All'>('All');
  const [equipment, setEquipment] = useState<Equipment | 'All'>('All');
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [loading, setLoading] = useState(true);

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editingExercise, setEditingExercise] = useState<Exercise | null>(null);
  const [deletingExercise, setDeletingExercise] = useState<Exercise | null>(null);

  const loadExercises = useCallback(async () => {
    setLoading(true);
    try {
      const list = await exerciseRepo.list({
        search,
        muscleGroup,
        equipment,
      });
      setExercises(list);
    } finally {
      setLoading(false);
    }
  }, [search, muscleGroup, equipment]);

  useEffect(() => {
    loadExercises();
  }, [loadExercises]);

  const hasActiveFilters =
    search.trim().length > 0 || muscleGroup !== 'All' || equipment !== 'All';

  const resetFilters = () => {
    setSearch('');
    setMuscleGroup('All');
    setEquipment('All');
  };

  const handleSavedExercise = async (saved: Exercise) => {
    setCreateModalOpen(false);
    setEditingExercise(null);
    await loadExercises();
    if (!editingExercise) {
      onExerciseCreated?.(saved);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingExercise) return;
    await exerciseRepo.softDelete(deletingExercise.id);
    setDeletingExercise(null);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    await loadExercises();
  };

  const renderItem = ({ item }: { item: Exercise }) => {
    const isSelected = Boolean(selectedIds?.has(item.id));

    return (
      <Pressable
        onPress={() => {
          if (mode === 'picker') {
            Haptics.selectionAsync().catch(() => {});
            onToggleSelect?.(item);
          } else {
            Haptics.selectionAsync().catch(() => {});
            setEditingExercise(item);
          }
        }}
        style={({ pressed }) => [
          styles.exerciseRow,
          {
            backgroundColor: isSelected
              ? tokens.accentSoft
              : pressed
                ? tokens.surfacePressed
                : tokens.surface,
            borderColor: isSelected ? tokens.accent : tokens.border,
          },
        ]}
      >
        <View style={styles.rowMain}>
          <View style={styles.titleLine}>
            <Text style={[styles.exerciseName, { color: tokens.textPrimary }]} numberOfLines={1}>
              {item.name}
            </Text>
            {item.is_custom ? (
              <View style={[styles.customPill, { backgroundColor: tokens.accentSoft }]}>
                <Text style={[styles.customPillText, { color: tokens.accent }]}>
                  {STRINGS.exerciseLibrary.customBadge}
                </Text>
              </View>
            ) : null}
          </View>

          <View style={styles.metaLine}>
            <Text style={[styles.metaPrimary, { color: tokens.textSecondary }]}>
              {item.muscle_group}
            </Text>
            <Text style={[styles.metaDot, { color: tokens.textMuted }]}>•</Text>
            <Text style={[styles.metaSecondary, { color: tokens.textMuted }]}>
              {item.equipment}
            </Text>
            <Text style={[styles.metaDot, { color: tokens.textMuted }]}>•</Text>
            <NumericText style={[styles.metaSecondary, { color: tokens.textMuted }]}>
              {formatRestDuration(item.default_rest_seconds)}
            </NumericText>
          </View>

          {item.pinned_note ? (
            <View style={styles.pinnedRow}>
              <Pin size={11} color={tokens.warning} />
              <Text style={[styles.pinnedText, { color: tokens.warning }]} numberOfLines={1}>
                {item.pinned_note}
              </Text>
            </View>
          ) : null}
        </View>

        {mode === 'picker' ? (
          <View
            style={[
              styles.checkCircle,
              {
                backgroundColor: isSelected ? tokens.accent : tokens.surfaceElevated,
                borderColor: isSelected ? tokens.accent : tokens.border,
              },
            ]}
          >
            {isSelected ? <Check size={15} color={tokens.accentText} strokeWidth={3} /> : null}
          </View>
        ) : item.is_custom ? (
          <Pressable
            onPress={() => setDeletingExercise(item)}
            hitSlop={10}
            style={({ pressed }) => [
              styles.deleteIconBtn,
              { backgroundColor: pressed ? tokens.surfacePressed : tokens.surfaceElevated },
            ]}
          >
            <Trash2 size={15} color={tokens.danger} />
          </Pressable>
        ) : null}
      </Pressable>
    );
  };

  return (
    <View style={styles.container}>
      {/* Search + Quick Create Row */}
      <View style={styles.searchSection}>
        <View
          style={[
            styles.searchBar,
            {
              backgroundColor: tokens.surfaceElevated,
              borderColor: tokens.border,
            },
          ]}
        >
          <Search size={17} color={tokens.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder={STRINGS.exerciseLibrary.searchPlaceholder}
            placeholderTextColor={tokens.textMuted}
            style={[styles.searchInput, { color: tokens.textPrimary }]}
            returnKeyType="search"
            autoCorrect={false}
          />
          {search.length > 0 ? (
            <Pressable onPress={() => setSearch('')} hitSlop={10}>
              <X size={16} color={tokens.textMuted} />
            </Pressable>
          ) : null}
        </View>

        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            setEditingExercise(null);
            setCreateModalOpen(true);
          }}
          style={({ pressed }) => [
            styles.createQuickBtn,
            {
              backgroundColor: pressed ? tokens.surfacePressed : tokens.accentSoft,
            },
          ]}
        >
          <Plus size={17} color={tokens.accent} strokeWidth={2.5} />
          <Text style={[styles.createQuickText, { color: tokens.accent }]}>Custom</Text>
        </Pressable>
      </View>

      {/* Muscle Group Filter Chips */}
      <View style={styles.filterBlock}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsScroll}
          keyboardShouldPersistTaps="handled"
        >
          <Chip
            label={STRINGS.common.all}
            selected={muscleGroup === 'All'}
            onPress={() => setMuscleGroup('All')}
            compact
          />
          {MUSCLE_GROUPS.map((m) => (
            <Chip
              key={m}
              label={m}
              selected={muscleGroup === m}
              onPress={() => setMuscleGroup(muscleGroup === m ? 'All' : m)}
              compact
            />
          ))}
        </ScrollView>

        {/* Equipment Filter Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[styles.chipsScroll, styles.secondChipRow]}
          keyboardShouldPersistTaps="handled"
        >
          <Chip
            label="All Gear"
            selected={equipment === 'All'}
            onPress={() => setEquipment('All')}
            compact
          />
          {EQUIPMENT_TYPES.map((eq) => (
            <Chip
              key={eq}
              label={eq}
              selected={equipment === eq}
              onPress={() => setEquipment(equipment === eq ? 'All' : eq)}
              compact
            />
          ))}
        </ScrollView>
      </View>

      {/* Count & Active Filter Bar */}
      <View style={styles.countBar}>
        <NumericText style={[styles.countText, { color: tokens.textMuted }]}>
          {exercises.length} {exercises.length === 1 ? 'exercise' : 'exercises'}
        </NumericText>
        {hasActiveFilters ? (
          <Pressable onPress={resetFilters} hitSlop={8}>
            <Text style={[styles.clearFilterText, { color: tokens.accent }]}>Reset filters</Text>
          </Pressable>
        ) : null}
      </View>

      {/* Exercise List */}
      <FlatList
        data={exercises}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          !loading ? (
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: tokens.surface, borderColor: tokens.border },
              ]}
            >
              <Text style={[styles.emptyTitle, { color: tokens.textPrimary }]}>
                {STRINGS.exerciseLibrary.emptySearchTitle}
              </Text>
              <Text style={[styles.emptySubtitle, { color: tokens.textSecondary }]}>
                {STRINGS.exerciseLibrary.emptySearchSubtitle}
              </Text>
              <View style={styles.emptyActions}>
                <Button
                  label={
                    search.trim()
                      ? `Create "${search.trim()}"`
                      : STRINGS.exerciseLibrary.createCustom
                  }
                  onPress={() => {
                    setEditingExercise(null);
                    setCreateModalOpen(true);
                  }}
                  variant="primary"
                  size="md"
                />
                {hasActiveFilters ? (
                  <Button
                    label="Clear Filters"
                    onPress={resetFilters}
                    variant="secondary"
                    size="md"
                  />
                ) : null}
              </View>
            </View>
          ) : undefined
        }
      />

      <CreateExerciseModal
        visible={createModalOpen || Boolean(editingExercise)}
        initialName={search}
        editingExercise={editingExercise}
        onClose={() => {
          setCreateModalOpen(false);
          setEditingExercise(null);
        }}
        onSaved={handleSavedExercise}
      />

      <ConfirmDialog
        visible={Boolean(deletingExercise)}
        title={STRINGS.exerciseLibrary.deleteCustomTitle}
        message={STRINGS.exerciseLibrary.deleteCustomBody}
        confirmLabel={STRINGS.common.delete}
        destructive
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingExercise(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  searchSection: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 10,
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    borderRadius: 13,
    paddingHorizontal: 12,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 0,
  },
  createQuickBtn: {
    height: 44,
    paddingHorizontal: 13,
    borderRadius: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  createQuickText: {
    fontSize: 13,
    fontWeight: '700',
  },
  filterBlock: {
    paddingTop: 10,
  },
  chipsScroll: {
    paddingHorizontal: 16,
  },
  secondChipRow: {
    paddingTop: 7,
  },
  countBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 6,
  },
  countText: {
    fontSize: 12,
    fontWeight: '600',
  },
  clearFilterText: {
    fontSize: 12,
    fontWeight: '700',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 28,
    gap: 8,
  },
  exerciseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 15,
    paddingVertical: 13,
    borderRadius: 15,
    borderWidth: StyleSheet.hairlineWidth,
  },
  rowMain: {
    flex: 1,
    paddingRight: 12,
  },
  titleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  exerciseName: {
    fontSize: 15,
    fontWeight: '700',
    flexShrink: 1,
  },
  customPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  customPillText: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  metaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    gap: 6,
  },
  metaPrimary: {
    fontSize: 12,
    fontWeight: '600',
  },
  metaSecondary: {
    fontSize: 12,
  },
  metaDot: {
    fontSize: 11,
  },
  pinnedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 6,
  },
  pinnedText: {
    fontSize: 12,
    fontWeight: '500',
    flex: 1,
  },
  checkCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCard: {
    marginTop: 18,
    padding: 24,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 18,
  },
  emptyActions: {
    flexDirection: 'row',
    gap: 10,
  },
});
