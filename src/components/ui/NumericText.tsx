import React from 'react';
import { StyleSheet, Text, type TextProps } from 'react-native';

/**
 * Enforces tabular numerals (`fontVariant: ['tabular-nums']`) on all numeric displays
 * (weights, reps, sets, timers, analytics) to prevent layout jitter.
 */
export function NumericText({ style, children, ...rest }: TextProps) {
  return (
    <Text {...rest} style={[styles.tabular, style]}>
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  tabular: {
    fontVariant: ['tabular-nums'],
  },
});
