import { router, useLocalSearchParams } from 'expo-router';
import { Dumbbell, X, Zap } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../../src/components/ui/Button';
import { STRINGS } from '../../src/constants/strings';
import { useTheme } from '../../src/theme/ThemeContext';

export default function ActiveWorkoutPlaceholderModal() {
  const { routineName } = useLocalSearchParams<{ routineId?: string; routineName?: string }>();
  const { tokens } = useTheme();

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: tokens.bg }]} edges={['top', 'bottom']}>
      <View style={[styles.topBar, { borderBottomColor: tokens.border }]}>
        <View style={styles.titleWrap}>
          <Text style={[styles.label, { color: tokens.accent }]}>SESSION PREVIEW</Text>
          <Text style={[styles.workoutTitle, { color: tokens.textPrimary }]} numberOfLines={1}>
            {routineName || 'Empty Workout'}
          </Text>
        </View>

        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          style={({ pressed }) => [
            styles.closeBtn,
            { backgroundColor: pressed ? tokens.surfacePressed : tokens.surfaceElevated },
          ]}
        >
          <X size={19} color={tokens.textPrimary} />
        </Pressable>
      </View>

      <View style={styles.center}>
        <View
          style={[
            styles.card,
            { backgroundColor: tokens.surface, borderColor: tokens.border },
          ]}
        >
          <View style={[styles.iconWrap, { backgroundColor: tokens.accentSoft }]}>
            <Dumbbell size={28} color={tokens.accent} />
          </View>

          <View style={[styles.badge, { backgroundColor: tokens.accentSoft }]}>
            <Zap size={12} color={tokens.accent} />
            <Text style={[styles.badgeText, { color: tokens.accent }]}>Coming in Phase 3</Text>
          </View>

          <Text style={[styles.cardTitle, { color: tokens.textPrimary }]}>
            {STRINGS.workoutHub.phase3NoticeTitle}
          </Text>
          <Text style={[styles.cardBody, { color: tokens.textSecondary }]}>
            {STRINGS.workoutHub.phase3NoticeBody}
          </Text>

          <View style={styles.btnWrap}>
            <Button label="Return to Workout Hub" onPress={() => router.back()} fullWidth />
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  titleWrap: {
    flex: 1,
    paddingRight: 12,
  },
  label: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  workoutTitle: {
    fontSize: 19,
    fontWeight: '900',
    marginTop: 2,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  card: {
    borderRadius: 22,
    padding: 26,
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  iconWrap: {
    width: 58,
    height: 58,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: 12,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 8,
  },
  cardBody: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 21,
    marginBottom: 22,
  },
  btnWrap: {
    width: '100%',
  },
});
