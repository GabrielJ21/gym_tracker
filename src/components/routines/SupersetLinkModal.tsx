import * as Haptics from 'expo-haptics';
import { Link2 } from 'lucide-react-native';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { STRINGS } from '../../constants/strings';
import { useTheme } from '../../theme/ThemeContext';
import { ModalSheet } from '../ui/ModalSheet';
import { NumericText } from '../ui/NumericText';
import type { EditableRoutineExerciseItem } from './RoutineExerciseEditorCard';

interface SupersetLinkModalProps {
  visible: boolean;
  sourceLocalKey: string | null;
  items: EditableRoutineExerciseItem[];
  onClose: () => void;
  onSelectTarget: (sourceLocalKey: string, targetLocalKey: string) => void;
}

export function SupersetLinkModal({
  visible,
  sourceLocalKey,
  items,
  onClose,
  onSelectTarget,
}: SupersetLinkModalProps) {
  const { tokens } = useTheme();
  const sourceItem = items.find((i) => i.localKey === sourceLocalKey) ?? null;
  const candidates = items.filter((i) => i.localKey !== sourceLocalKey);

  return (
    <ModalSheet
      visible={visible}
      onClose={onClose}
      title={STRINGS.routineEditor.linkSupersetModalTitle}
      subtitle={
        sourceItem
          ? `Pair "${sourceItem.exercise_name}" with another movement`
          : STRINGS.routineEditor.linkSupersetModalSubtitle
      }
    >
      <ScrollView contentContainerStyle={styles.list}>
        {candidates.map((candidate) => {
          const idx = items.findIndex((x) => x.localKey === candidate.localKey);
          return (
            <Pressable
              key={candidate.localKey}
              onPress={() => {
                if (!sourceLocalKey) return;
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
                onSelectTarget(sourceLocalKey, candidate.localKey);
                onClose();
              }}
              style={({ pressed }) => [
                styles.row,
                {
                  backgroundColor: pressed ? tokens.surfacePressed : tokens.surfaceElevated,
                  borderColor: tokens.border,
                },
              ]}
            >
              <View style={[styles.numBadge, { backgroundColor: tokens.surface }]}>
                <NumericText style={[styles.numText, { color: tokens.textSecondary }]}>
                  {idx + 1}
                </NumericText>
              </View>
              <View style={styles.textCol}>
                <Text style={[styles.name, { color: tokens.textPrimary }]} numberOfLines={1}>
                  {candidate.exercise_name}
                </Text>
                <Text style={[styles.meta, { color: tokens.textMuted }]}>
                  {candidate.muscle_group} • {candidate.equipment}
                </Text>
              </View>
              <Link2 size={17} color={tokens.accent} />
            </Pressable>
          );
        })}
      </ScrollView>
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  list: {
    padding: 16,
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 13,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  numBadge: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numText: {
    fontSize: 12,
    fontWeight: '800',
  },
  textCol: {
    flex: 1,
  },
  name: {
    fontSize: 15,
    fontWeight: '700',
  },
  meta: {
    fontSize: 12,
    marginTop: 2,
  },
});
