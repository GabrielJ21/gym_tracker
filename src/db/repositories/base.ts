import * as Crypto from 'expo-crypto';
import type { SyncMetadata } from '../../types/models';

export function generateId(): string {
  try {
    return Crypto.randomUUID();
  } catch {
    // Fallback RFC4122 v4 UUID if native randomUUID is unavailable
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function createSyncMetadata(explicitId?: string): SyncMetadata {
  const timestamp = nowIso();
  return {
    id: explicitId ?? generateId(),
    created_at: timestamp,
    updated_at: timestamp,
    deleted_at: null,
    sync_status: 'dirty',
  };
}

export function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}
