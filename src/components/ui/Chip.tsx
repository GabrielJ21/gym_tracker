import * as Haptics from 'expo-haptics';
import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useTheme } from '../../theme/ThemeContext';

interface ChipProps {
  label: string;
  selected: boolean;
  onPress: () => void;
  compact?: boolean;
}

export function Chip({ label, selected, onPress, compact = false }: ChipProps) {
  const { tokens } = useTheme();

  const handlePress = () => {
    Haptics.selectionAsync().catch(() => {});
    onPress();
  };

  return (
    <Pressable
      onPress={handlePress}
      style={({ pressed }) => [
        styles.chip,
        compact && styles.chipCompact,
        {
          backgroundColor: selected
            ? tokens.accent
            : pressed
              ? tokens.surfacePressed
              : tokens.surfaceElevated,
          borderColor: selected ? tokens.accent : tokens.border,
        },
      ]}
    >
      <Text
        style={[
          styles.label,
          compact && styles.labelCompact,
          {
            color: selected ? tokens.accentText : tokens.textSecondary,
            fontWeight: selected ? '700' : '600',
          },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    marginRight: 8,
  },
  chipCompact: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    marginRight: 6,
  },
  label: {
    fontSize: 13,
  },
  labelCompact: {
    fontSize: 12,
  },
});
