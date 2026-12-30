import { BarChart3, TrendingUp } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { STRINGS } from '../../src/constants/strings';
import { useTheme } from '../../src/theme/ThemeContext';

export default function ProgressPlaceholderScreen() {
  const { tokens } = useTheme();

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: tokens.bg }]} edges={['top']}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: tokens.textPrimary }]}>
          {STRINGS.progress.title}
        </Text>
      </View>

      <View style={styles.centerWrap}>
        <View
          style={[
            styles.card,
            { backgroundColor: tokens.surface, borderColor: tokens.border },
          ]}
        >
          <View style={[styles.iconBox, { backgroundColor: tokens.accentSoft }]}>
            <TrendingUp size={28} color={tokens.accent} />
          </View>

          <View style={[styles.badge, { backgroundColor: tokens.accentSoft }]}>
            <BarChart3 size={12} color={tokens.accent} />
            <Text style={[styles.badgeText, { color: tokens.accent }]}>
              {STRINGS.progress.comingSoonBadge}
            </Text>
          </View>

          <Text style={[styles.cardTitle, { color: tokens.textPrimary }]}>
            {STRINGS.progress.comingSoonTitle}
          </Text>
          <Text style={[styles.cardBody, { color: tokens.textSecondary }]}>
            {STRINGS.progress.comingSoonBody}
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 8,
  },
  title: {
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: -0.7,
  },
  centerWrap: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  card: {
    borderRadius: 22,
    padding: 26,
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  iconBox: {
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
  },
});
