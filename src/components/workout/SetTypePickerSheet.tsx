import * as Haptics from 'expo-haptics';
import { Check, Flame, Layers, ShieldAlert, Trash2 } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { STRINGS } from '../../constants/strings';
import { useTheme } from '../../theme/ThemeContext';
import type { SetType } from '../../types/models';
import { ModalSheet } from '../ui/ModalSheet';
import { NumericText } from '../ui/NumericText';

interface SetTypePickerSheetProps {
  visible: boolean;
  currentType: SetType;
  displayBadge: string;
  onClose: () => void;
  onSelectType: (type: SetType) => void;
  onDeleteSet: () => void;
}

export function SetTypePickerSheet({
  visible,
  currentType,
  displayBadge,
  onClose,
  onSelectType,
  onDeleteSet,
}: SetTypePickerSheetProps) {
  const { tokens } = useTheme();

  const options: Array<{
    type: SetType;
    badge: string;
    badgeColor: string;
    title: string;
    desc: string;
    icon?: React.ReactNode;
  }> = [
    {
      type: 'normal',
      badge: '1',
      badgeColor: tokens.textPrimary,
      title: STRINGS.activeWorkout.setTypeNormal,
      desc: STRINGS.activeWorkout.setTypeNormalDesc,
    },
    {
      type: 'warmup',
      badge: 'W',
      badgeColor: tokens.warning,
      title: STRINGS.activeWorkout.setTypeWarmup,
      desc: STRINGS.activeWorkout.setTypeWarmupDesc,
      icon: <Flame size={14} color={tokens.warning} />,
    },
    {
      type: 'drop',
      badge: 'D',
      badgeColor: tokens.supersetPalette[1],
      title: STRINGS.activeWorkout.setTypeDrop,
      desc: STRINGS.activeWorkout.setTypeDropDesc,
      icon: <Layers size={14} color={tokens.supersetPalette[1]} />,
    },
    {
      type: 'failure',
      badge: 'F',
      badgeColor: tokens.danger,
      title: STRINGS.activeWorkout.setTypeFailure,
      desc: STRINGS.activeWorkout.setTypeFailureDesc,
      icon: <ShieldAlert size={14} color={tokens.danger} />,
    },
  ];

  return (
    <ModalSheet
      visible={visible}
      onClose={onClose}
      title={`${STRINGS.activeWorkout.setTypeTitle} (Set ${displayBadge})`}
    >
      <View style={styles.list}>
        {options.map((opt) => {
          const selected = currentType === opt.type;
          return (
            <Pressable
              key={opt.type}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                onSelectType(opt.type);
                onClose();
              }}
              style={({ pressed }) => [
                styles.optionRow,
                {
                  backgroundColor: selected
                    ? tokens.accentSoft
                    : pressed
                      ? tokens.surfacePressed
                      : tokens.surfaceElevated,
                  borderColor: selected ? tokens.accent : tokens.border,
                },
              ]}
            >
              <View style={[styles.badgeBox, { backgroundColor: tokens.surface }]}>
                <NumericText style={[styles.badgeText, { color: opt.badgeColor }]}>
                  {opt.badge}
                </NumericText>
              </View>

              <View style={styles.copyCol}>
                <Text style={[styles.optTitle, { color: tokens.textPrimary }]}>{opt.title}</Text>
                <Text style={[styles.optDesc, { color: tokens.textMuted }]}>{opt.desc}</Text>
              </View>

              {selected ? <Check size={18} color={tokens.accent} strokeWidth={2.8} /> : null}
            </Pressable>
          );
        })}

        <Pressable
          onPress={() => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
            onDeleteSet();
            onClose();
          }}
          style={({ pressed }) => [
            styles.deleteRow,
            {
              backgroundColor: pressed ? tokens.surfacePressed : tokens.surfaceElevated,
              borderColor: tokens.border,
            },
          ]}
        >
          <Trash2 size={18} color={tokens.danger} />
          <Text style={[styles.deleteLabel, { color: tokens.danger }]}>
            {STRINGS.activeWorkout.deleteSet}
          </Text>
        </Pressable>
      </View>
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  list: {
    padding: 16,
    gap: 9,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 13,
    borderRadius: 15,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  badgeBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontSize: 14,
    fontWeight: '900',
  },
  copyCol: {
    flex: 1,
  },
  optTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  optDesc: {
    fontSize: 12,
    marginTop: 2,
  },
  deleteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    height: 48,
    marginTop: 6,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  deleteLabel: {
    fontSize: 15,
    fontWeight: '800',
  },
});
