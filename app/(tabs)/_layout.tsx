import * as Haptics from 'expo-haptics';
import { Tabs } from 'expo-router';
import { CalendarClock, Dumbbell, SlidersHorizontal, TrendingUp } from 'lucide-react-native';
import React from 'react';
import { Platform, StyleSheet } from 'react-native';
import { STRINGS } from '../../src/constants/strings';
import { useTheme } from '../../src/theme/ThemeContext';

export default function TabsLayout() {
  const { tokens } = useTheme();

  return (
    <Tabs
      screenListeners={{
        tabPress: () => {
          Haptics.selectionAsync().catch(() => {});
        },
      }}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: tokens.accent,
        tabBarInactiveTintColor: tokens.textMuted,
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
          marginTop: 2,
        },
        tabBarStyle: {
          backgroundColor: tokens.surface,
          borderTopColor: tokens.border,
          borderTopWidth: StyleSheet.hairlineWidth,
          paddingTop: 6,
          height: Platform.OS === 'ios' ? 86 : 64,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: STRINGS.tabs.workout,
          tabBarIcon: ({ color, size }) => <Dumbbell size={size - 2} color={color} />,
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: STRINGS.tabs.history,
          tabBarIcon: ({ color, size }) => <CalendarClock size={size - 2} color={color} />,
        }}
      />
      <Tabs.Screen
        name="progress"
        options={{
          title: STRINGS.tabs.progress,
          tabBarIcon: ({ color, size }) => <TrendingUp size={size - 2} color={color} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: STRINGS.tabs.settings,
          tabBarIcon: ({ color, size }) => <SlidersHorizontal size={size - 2} color={color} />,
        }}
      />
    </Tabs>
  );
}
