import type { BodyweightLog, SyncStatus } from '../../types/models';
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

  async addLog(loggedDate: string, weightKg: number, note?: string | null): Promise<BodyweightLog> {
    const db = await getDatabase();
    const meta = createSyncMetadata();
    await db.runAsync(
      `INSERT INTO bodyweight_logs (
        id, logged_date, weight_kg, note,
        created_at, updated_at, deleted_at, sync_status
      ) VALUES (?, ?, ?, ?, ?, ?, NULL, 'dirty')`,
      [meta.id, loggedDate, weightKg, note?.trim() || null, meta.created_at, meta.updated_at]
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
