import { AlertTriangle, CheckCircle2, FileJson } from 'lucide-react-native';
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { STRINGS } from '../../constants/strings';
import type { BackupValidationSummary } from '../../services/dataPortability';
import { useTheme } from '../../theme/ThemeContext';
import { hexWithAlpha } from '../../utils/color';
import { Button } from '../ui/Button';
import { ModalSheet } from '../ui/ModalSheet';
import { NumericText } from '../ui/NumericText';

interface RestoreBackupModalProps {
  visible: boolean;
  summary: BackupValidationSummary | null;
  restoring: boolean;
  onCancel: () => void;
  onConfirmRestore: () => void;
}

function formatExportedDate(iso: string | null): string {
  if (!iso) return 'Unknown export date';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function RestoreBackupModal({
  visible,
  summary,
  restoring,
  onCancel,
  onConfirmRestore,
}: RestoreBackupModalProps) {
  const { theme, tokens } = useTheme();
  const innerBg = theme.isDark ? tokens.surfaceElevated : tokens.surface;

  const countRows: Array<{ label: string; count: number }> = summary
    ? [
        { label: 'Completed Workouts', count: summary.completedWorkoutsCount },
        { label: 'Completed Sets', count: summary.setsCount },
        { label: 'Saved Routines', count: summary.routinesCount },
        { label: 'Exercises', count: summary.exercisesCount },
        { label: 'Bodyweight Entries', count: summary.bodyweightLogsCount },
      ]
    : [];

  return (
    <ModalSheet
      visible={visible && Boolean(summary)}
      onClose={restoring ? () => {} : onCancel}
      title={STRINGS.settings.importConfirmTitle}
      subtitle="Validated IronPulse v1 SQLite backup payload"
      footer={
        <View style={styles.footerRow}>
          <View style={styles.btnCol}>
            <Button
              label={STRINGS.common.cancel}
              variant="secondary"
              onPress={onCancel}
              disabled={restoring}
              fullWidth
            />
          </View>
          <View style={styles.btnCol}>
            <Button
              label="Restore Backup"
              variant="primary"
              onPress={onConfirmRestore}
              loading={restoring}
              fullWidth
            />
          </View>
        </View>
      }
    >
      {summary ? (
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          {/* File Summary Badge */}
          <View
            style={[
              styles.fileBanner,
              { backgroundColor: innerBg, borderColor: tokens.border },
            ]}
          >
            <View style={[styles.fileIconBox, { backgroundColor: tokens.accentSoft }]}>
              <FileJson size={19} color={tokens.accent} />
            </View>
            <View style={styles.fileTextCol}>
              <Text
                style={[styles.fileName, { color: tokens.textPrimary }]}
                numberOfLines={1}
              >
                {summary.fileName}
              </Text>
              <Text style={[styles.fileMeta, { color: tokens.textMuted }]}>
                Exported: {formatExportedDate(summary.exportedAt)}
              </Text>
            </View>
            <CheckCircle2 size={18} color={tokens.success} />
          </View>

          {/* Record Counts Breakdown */}
          <View
            style={[
              styles.countsCard,
              { backgroundColor: innerBg, borderColor: tokens.border },
            ]}
          >
            {countRows.map((item, idx) => (
              <View
                key={item.label}
                style={[
                  styles.countRow,
                  idx < countRows.length - 1 && {
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: tokens.border,
                  },
                ]}
              >
                <Text style={[styles.countLabel, { color: tokens.textSecondary }]}>
                  {item.label}
                </Text>
                <NumericText style={[styles.countValue, { color: tokens.textPrimary }]}>
                  {item.count}
                </NumericText>
              </View>
            ))}
          </View>

          {/* Atomic Restore Warning */}
          <View
            style={[
              styles.warningBox,
              {
                backgroundColor: hexWithAlpha(
                  tokens.warning,
                  theme.isDark ? 0.14 : 0.1
                ),
                borderColor: hexWithAlpha(tokens.warning, 0.45),
              },
            ]}
          >
            <AlertTriangle size={16} color={tokens.warning} />
            <Text style={[styles.warningText, { color: tokens.textPrimary }]}>
              Restoring runs in a single atomic transaction and replaces current local
              workouts, routines, bodyweight logs, and settings.
            </Text>
          </View>
        </ScrollView>
      ) : null}
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 18,
    gap: 14,
  },
  fileBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 13,
    borderRadius: 15,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 11,
  },
  fileIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fileTextCol: {
    flex: 1,
  },
  fileName: {
    fontSize: 14.5,
    fontWeight: '800',
  },
  fileMeta: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  countsCard: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  countRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 15,
    paddingVertical: 11,
  },
  countLabel: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  countValue: {
    fontSize: 15,
    fontWeight: '900',
  },
  warningBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 13,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  warningText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: '600',
  },
  footerRow: {
    flexDirection: 'row',
    gap: 10,
    paddingBottom: 4,
  },
  btnCol: {
    flex: 1,
  },
});
