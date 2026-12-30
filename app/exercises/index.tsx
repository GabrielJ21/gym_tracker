import { router } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ExerciseBrowserView } from '../../src/components/exercises/ExerciseBrowserView';
import { STRINGS } from '../../src/constants/strings';
import { useTheme } from '../../src/theme/ThemeContext';

export default function StandaloneExerciseLibraryScreen() {
  const { tokens } = useTheme();

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: tokens.bg }]} edges={['top', 'bottom']}>
      <View style={[styles.header, { borderBottomColor: tokens.border }]}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          style={({ pressed }) => [
            styles.backBtn,
            { backgroundColor: pressed ? tokens.surfacePressed : tokens.surfaceElevated },
          ]}
        >
          <ChevronLeft size={20} color={tokens.textPrimary} />
        </Pressable>
        <Text style={[styles.title, { color: tokens.textPrimary }]}>
          {STRINGS.exerciseLibrary.title}
        </Text>
        <View style={styles.rightSpacer} />
      </View>

      <ExerciseBrowserView mode="library" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  rightSpacer: {
    width: 38,
  },
});
