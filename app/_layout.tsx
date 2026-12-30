import { Stack, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ConfirmDialog } from '../src/components/ui/ConfirmDialog';
import { ActiveWorkoutMiniBar } from '../src/components/workout/ActiveWorkoutMiniBar';
import { STRINGS } from '../src/constants/strings';
import { getDatabase } from '../src/db/database';
import { configureRestTimerNotifications } from '../src/services/restTimerNotifications';
import { useSettingsStore } from '../src/store/useSettingsStore';
import { useWorkoutStore } from '../src/store/useWorkoutStore';
import { ThemeProvider, useTheme } from '../src/theme/ThemeContext';
import { THEMES } from '../src/theme/tokens';

function RootNavigationStack() {
  const { theme, tokens } = useTheme();
  const session = useWorkoutStore((s) => s.session);
  const pendingCrashResumePrompt = useWorkoutStore((s) => s.pendingCrashResumePrompt);
  const acknowledgeResumePrompt = useWorkoutStore((s) => s.acknowledgeResumePrompt);
  const discardWorkout = useWorkoutStore((s) => s.discardWorkout);

  return (
    <View style={[styles.flex, { backgroundColor: tokens.bg }]}>
      <StatusBar style={theme.statusBarStyle} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: tokens.bg },
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="routine/[id]"
          options={{
            presentation: 'card',
            animation: 'slide_from_bottom',
          }}
        />
        <Stack.Screen
          name="routine/preview/[id]"
          options={{
            presentation: 'card',
            animation: 'slide_from_right',
          }}
        />
        <Stack.Screen
          name="exercises/index"
          options={{
            presentation: 'card',
            animation: 'slide_from_right',
          }}
        />
        <Stack.Screen
          name="history/[id]"
          options={{
            presentation: 'card',
            animation: 'slide_from_right',
          }}
        />
        <Stack.Screen
          name="workout/active"
          options={{
            presentation: 'fullScreenModal',
            animation: 'slide_from_bottom',
          }}
        />
      </Stack>

      {/* Persistent Spotify-Style Minimizable Active Workout Mini-Bar */}
      <ActiveWorkoutMiniBar />

      {/* Crash / Reopen Auto-Recovered Session Resume Prompt */}
      <ConfirmDialog
        visible={Boolean(pendingCrashResumePrompt && session)}
        title={STRINGS.workoutHub.resumePromptTitle}
        message={STRINGS.workoutHub.resumePromptBody(session?.workout.name ?? 'Workout')}
        confirmLabel={STRINGS.workoutHub.resumeAction}
        cancelLabel={STRINGS.workoutHub.discardAction}
        dismissOnBackdrop={false}
        onConfirm={() => {
          acknowledgeResumePrompt();
          router.push('/workout/active');
        }}
        onCancel={() => {
          discardWorkout();
        }}
      />
    </View>
  );
}

export default function RootLayout() {
  const [bootError, setBootError] = useState<string | null>(null);
  const [isReady, setIsReady] = useState(false);
  const hydrateSettings = useSettingsStore((s) => s.hydrate);
  const hydrateRecoveredWorkout = useWorkoutStore((s) => s.hydrateRecoveredWorkout);

  useEffect(() => {
    let mounted = true;
    configureRestTimerNotifications();
    (async () => {
      try {
        await getDatabase();
        await hydrateSettings();
        await hydrateRecoveredWorkout();
        if (mounted) {
          setIsReady(true);
        }
      } catch (err) {
        if (mounted) {
          setBootError(err instanceof Error ? err.message : 'Database initialization failed.');
        }
      }
    })();
    return () => {
      mounted = false;
    };
  }, [hydrateSettings, hydrateRecoveredWorkout]);

  const fallbackTokens = THEMES.volta.tokens;

  if (bootError) {
    return (
      <View style={[styles.bootContainer, { backgroundColor: fallbackTokens.bg }]}>
        <Text style={[styles.errorTitle, { color: fallbackTokens.danger }]}>
          Initialization Error
        </Text>
        <Text style={[styles.errorBody, { color: fallbackTokens.textSecondary }]}>
          {bootError}
        </Text>
      </View>
    );
  }

  if (!isReady) {
    return (
      <View style={[styles.bootContainer, { backgroundColor: fallbackTokens.bg }]}>
        <ActivityIndicator size="large" color={fallbackTokens.accent} />
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={styles.flex}>
      <SafeAreaProvider>
        <ThemeProvider>
          <RootNavigationStack />
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  bootContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 8,
  },
  errorBody: {
    fontSize: 14,
    textAlign: 'center',
  },
});
