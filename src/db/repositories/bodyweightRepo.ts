import type { BodyweightLog, SyncStatus } from '../../types/models';
import { toLocalDateKey } from '../../utils/color';
import { getDatabase } from '../database';
import { createSyncMetadata, nowIso } from './base';

interface BodyweightRow {
  id: string;
  logged_date: string;
  weight_kg: number;
  note: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  sync_status: SyncStatus;
}

function mapBodyweightRow(row: BodyweightRow): BodyweightLog {
  return {
    id: row.id,
    logged_date: row.logged_date,
    weight_kg: row.weight_kg,
    note: row.note,
    created_at: row.created_at,
    updated_at: row.updated_at,
    deleted_at: row.deleted_at,
    sync_status: row.sync_status,
  };
}

export interface BodyweightTrendPoint {
  id: string;
  logged_date: string;
  weight_kg: number;
  moving_avg_7d_kg: number;
  note: string | null;
}

function parseLocalDate(ymd: string): number {
  const [y, m, d] = ymd.split('-').map(Number);
  if (!y || !m || !d) return 0;
  return new Date(y, m - 1, d).getTime();
}

export const bodyweightRepo = {
  async listLogs(limit = 180): Promise<BodyweightLog[]> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<BodyweightRow>(
      `SELECT * FROM bodyweight_logs
       WHERE deleted_at IS NULL
       ORDER BY logged_date DESC, created_at DESC
       LIMIT ?`,
      [limit]
    );
    return rows.map(mapBodyweightRow);
  },

  /**
   * Upserts a daily bodyweight entry for `loggedDate` (YYYY-MM-DD), keeping one
   * clean canonical daily datapoint per calendar day for trend & 7-day moving average accuracy.
   */
  async addOrUpdateDailyLog(
    loggedDate: string,
    weightKg: number,
    note?: string | null
  ): Promise<BodyweightLog> {
    const db = await getDatabase();
    const cleanDate = loggedDate.trim() || toLocalDateKey(new Date());
    const cleanNote = note?.trim() || null;

    const existing = await db.getFirstAsync<BodyweightRow>(
      `SELECT * FROM bodyweight_logs
       WHERE logged_date = ? AND deleted_at IS NULL
       ORDER BY created_at DESC
       LIMIT 1`,
      [cleanDate]
    );

    if (existing) {
      const ts = nowIso();
      await db.runAsync(
        `UPDATE bodyweight_logs
         SET weight_kg = ?, note = ?, updated_at = ?, sync_status = 'dirty'
         WHERE id = ?`,
        [weightKg, cleanNote, ts, existing.id]
      );
      const updated = await db.getFirstAsync<BodyweightRow>(
        'SELECT * FROM bodyweight_logs WHERE id = ?',
        [existing.id]
      );
      if (!updated) throw new Error('Failed to read updated bodyweight log.');
      return mapBodyweightRow(updated);
    }

    const meta = createSyncMetadata();
    await db.runAsync(
      `INSERT INTO bodyweight_logs (
        id, logged_date, weight_kg, note,
        created_at, updated_at, deleted_at, sync_status
      ) VALUES (?, ?, ?, ?, ?, ?, NULL, 'dirty')`,
      [meta.id, cleanDate, weightKg, cleanNote, meta.created_at, meta.updated_at]
    );

    const inserted = await db.getFirstAsync<BodyweightRow>(
      'SELECT * FROM bodyweight_logs WHERE id = ?',
      [meta.id]
    );
    if (!inserted) {
      throw new Error('Failed to read inserted bodyweight log.');
    }
    return mapBodyweightRow(inserted);
  },

  async getTrendWithMovingAverage(limit = 90): Promise<BodyweightTrendPoint[]> {
    const logsDesc = await this.listLogs(limit);
    if (logsDesc.length === 0) return [];

    // Deduplicate by logged_date just in case imported data has multiple same-day logs
    const byDate = new Map<string, BodyweightLog>();
    for (const log of logsDesc) {
      if (!byDate.has(log.logged_date)) {
        byDate.set(log.logged_date, log);
      }
    }

    const asc = Array.from(byDate.values()).sort((a, b) =>
      a.logged_date.localeCompare(b.logged_date)
    );

    const DAY_MS = 24 * 60 * 60 * 1000;

    return asc.map((entry, idx) => {
      const targetDayMs = parseLocalDate(entry.logged_date);
      let sum = 0;
      let count = 0;
      for (let j = idx; j >= 0; j--) {
        const candidateMs = parseLocalDate(asc[j].logged_date);
        if (targetDayMs - candidateMs <= 6 * DAY_MS + 1000) {
          sum += asc[j].weight_kg;
          count++;
        } else {
          break;
        }
      }
      const avg = count > 0 ? Math.round((sum / count) * 100) / 100 : entry.weight_kg;
      return {
        id: entry.id,
        logged_date: entry.logged_date,
        weight_kg: entry.weight_kg,
        moving_avg_7d_kg: avg,
        note: entry.note,
      };
    });
  },

  async softDeleteLog(id: string): Promise<void> {
    const db = await getDatabase();
    const ts = nowIso();
    await db.runAsync(
      `UPDATE bodyweight_logs
       SET deleted_at = ?, updated_at = ?, sync_status = 'dirty'
       WHERE id = ?`,
      [ts, ts, id]
    );
  },
};
