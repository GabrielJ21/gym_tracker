import * as Haptics from 'expo-haptics';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '../../theme/ThemeContext';

type ButtonVariant = 'primary' | 'secondary' | 'soft' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: React.ReactNode;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  haptic?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  disabled = false,
  loading = false,
  fullWidth = false,
  haptic = true,
  style,
}: ButtonProps) {
  const { tokens } = useTheme();

  const handlePress = () => {
    if (disabled || loading) return;
    if (haptic) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    onPress();
  };

  const getColors = (pressed: boolean) => {
    switch (variant) {
      case 'primary':
        return {
          bg: tokens.accent,
          text: tokens.accentText,
          borderColor: 'transparent',
          opacity: pressed ? 0.86 : 1,
        };
      case 'soft':
        return {
          bg: pressed ? tokens.surfacePressed : tokens.accentSoft,
          text: tokens.accent,
          borderColor: 'transparent',
          opacity: 1,
        };
      case 'secondary':
        return {
          bg: pressed ? tokens.surfacePressed : tokens.surfaceElevated,
          text: tokens.textPrimary,
          borderColor: tokens.border,
          opacity: 1,
        };
      case 'danger':
        return {
          bg: pressed ? tokens.surfacePressed : tokens.surfaceElevated,
          text: tokens.danger,
          borderColor: tokens.border,
          opacity: 1,
        };
      case 'ghost':
        return {
          bg: pressed ? tokens.surfacePressed : 'transparent',
          text: tokens.textSecondary,
          borderColor: 'transparent',
          opacity: 1,
        };
    }
  };

  const sizeStyle =
    size === 'sm' ? styles.sizeSm : size === 'lg' ? styles.sizeLg : styles.sizeMd;
  const textSize =
    size === 'sm' ? styles.textSm : size === 'lg' ? styles.textLg : styles.textMd;

  return (
    <Pressable
      onPress={handlePress}
      disabled={disabled || loading}
      style={({ pressed }) => {
        const c = getColors(pressed);
        return [
          styles.base,
          sizeStyle,
          fullWidth && styles.fullWidth,
          {
            backgroundColor: c.bg,
            borderColor: c.borderColor,
            borderWidth: variant === 'secondary' || variant === 'danger' ? StyleSheet.hairlineWidth : 0,
            opacity: disabled ? 0.45 : c.opacity,
          },
          style,
        ];
      }}
    >
      {({ pressed }) => {
        const c = getColors(pressed);
        return loading ? (
          <ActivityIndicator size="small" color={c.text} />
        ) : (
          <View style={styles.contentRow}>
            {icon ? <View style={styles.iconWrap}>{icon}</View> : null}
            <Text style={[styles.label, textSize, { color: c.text }]} numberOfLines={1}>
              {label}
            </Text>
          </View>
        );
      }}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  fullWidth: {
    width: '100%',
  },
  sizeSm: {
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: 11,
  },
  sizeMd: {
    minHeight: 48,
    paddingHorizontal: 18,
  },
  sizeLg: {
    minHeight: 54,
    paddingHorizontal: 22,
    borderRadius: 16,
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrap: {
    marginRight: 8,
  },
  label: {
    fontWeight: '700',
    letterSpacing: 0.1,
  },
  textSm: {
    fontSize: 13,
  },
  textMd: {
    fontSize: 15,
  },
  textLg: {
    fontSize: 16,
  },
});
