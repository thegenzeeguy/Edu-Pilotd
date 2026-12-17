import { openDB, DBSchema, IDBPDatabase } from 'idb';
import { BookmarkRecord, OfflinePack, PracticeSessionRecord } from '../types';

interface ExamPilotDB extends DBSchema {
  offlinePacks: {
    key: string;
    value: OfflinePack;
  };
  pendingSessions: {
    key: string;
    value: PracticeSessionRecord;
  };
  pendingBookmarks: {
    key: string;
    value: BookmarkRecord;
  };
  syncMeta: {
    key: string;
    value: { key: string; value: string };
  };
}

let dbPromise: Promise<IDBPDatabase<ExamPilotDB>> | null = null;

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB<ExamPilotDB>('exampilot-offline-v1', 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('offlinePacks')) {
          db.createObjectStore('offlinePacks', { keyPath: 'packId' });
        }
        if (!db.objectStoreNames.contains('pendingSessions')) {
          db.createObjectStore('pendingSessions', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('pendingBookmarks')) {
          db.createObjectStore('pendingBookmarks', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('syncMeta')) {
          db.createObjectStore('syncMeta', { keyPath: 'key' });
        }
      },
    });
  }
  return dbPromise;
}

export async function saveOfflinePack(pack: OfflinePack): Promise<void> {
  const db = await getDb();
  await db.put('offlinePacks', pack);
}

export async function getAllOfflinePacks(): Promise<OfflinePack[]> {
  const db = await getDb();
  return db.getAll('offlinePacks');
}

export async function deleteOfflinePack(packId: string): Promise<void> {
  const db = await getDb();
  await db.delete('offlinePacks', packId);
}

export async function clearAllOfflinePacks(): Promise<void> {
  const db = await getDb();
  await db.clear('offlinePacks');
}

export async function queueOfflineSession(session: PracticeSessionRecord): Promise<void> {
  const db = await getDb();
  await db.put('pendingSessions', session);
}

export async function getPendingSessions(): Promise<PracticeSessionRecord[]> {
  const db = await getDb();
  return db.getAll('pendingSessions');
}

export async function removePendingSession(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('pendingSessions', id);
}

export async function queueOfflineBookmark(bookmark: BookmarkRecord): Promise<void> {
  const db = await getDb();
  await db.put('pendingBookmarks', bookmark);
}

export async function getPendingBookmarks(): Promise<BookmarkRecord[]> {
  const db = await getDb();
  return db.getAll('pendingBookmarks');
}

export async function removePendingBookmark(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('pendingBookmarks', id);
}

export async function setLastSyncDate(isoDate: string): Promise<void> {
  const db = await getDb();
  await db.put('syncMeta', { key: 'lastSyncAt', value: isoDate });
}

export async function getLastSyncDate(): Promise<string | null> {
  const db = await getDb();
  const row = await db.get('syncMeta', 'lastSyncAt');
  return row?.value ?? null;
}

export async function estimateStorageUsage(): Promise<{ usedBytes: number; quotaBytes: number }> {
  if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.estimate) {
    try {
      const est = await navigator.storage.estimate();
      return {
        usedBytes: est.usage || 0,
        quotaBytes: est.quota || 50 * 1024 * 1024,
      };
    } catch {
      // Fallback
    }
  }
  const packs = await getAllOfflinePacks();
  const usedBytes = packs.reduce((sum, p) => sum + p.sizeBytes, 0);
  return { usedBytes, quotaBytes: 50 * 1024 * 1024 };
}
