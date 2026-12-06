import type { BoardviewDocument } from '../types/boardview';

const CACHE_INDEX_KEY = 'soft_empire_bv_offline_index_v1';
const CACHE_DOC_PREFIX = 'soft_empire_bv_offline_doc_v1_';
const MAX_CACHED_BOARDS = 10;

export interface CachedBoardEntry {
  boardId: string;
  brandName: string;
  brandSlug: string;
  modelName: string;
  modelSlug: string;
  boardVersion: string;
  componentsCount: number;
  cachedAt: string;
}

function readIndex(): CachedBoardEntry[] {
  try {
    const raw = window.localStorage.getItem(CACHE_INDEX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeIndex(entries: CachedBoardEntry[]) {
  try {
    window.localStorage.setItem(CACHE_INDEX_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage quota issues
  }
}

export function listOfflineCachedBoards(): CachedBoardEntry[] {
  return readIndex();
}

export function saveBoardToOfflineCache(doc: BoardviewDocument): boolean {
  const boardId = String(doc.id);
  const entry: CachedBoardEntry = {
    boardId,
    brandName: doc.brandName,
    brandSlug: doc.brandSlug,
    modelName: doc.modelName,
    modelSlug: doc.modelSlug,
    boardVersion: doc.boardVersion,
    componentsCount: doc.components.length,
    cachedAt: new Date().toISOString(),
  };

  let index = readIndex().filter((item) => item.boardId !== boardId);
  index.unshift(entry);

  while (index.length > MAX_CACHED_BOARDS) {
    const removed = index.pop();
    if (removed) {
      try {
        window.localStorage.removeItem(`${CACHE_DOC_PREFIX}${removed.boardId}`);
      } catch {
        // Ignore
      }
    }
  }

  const serialized = JSON.stringify(doc);
  try {
    window.localStorage.setItem(`${CACHE_DOC_PREFIX}${boardId}`, serialized);
    writeIndex(index);
    return true;
  } catch {
    // Evict oldest cached board and retry once
    const oldest = index.pop();
    if (oldest && oldest.boardId !== boardId) {
      try {
        window.localStorage.removeItem(`${CACHE_DOC_PREFIX}${oldest.boardId}`);
        window.localStorage.setItem(`${CACHE_DOC_PREFIX}${boardId}`, serialized);
        writeIndex(index);
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }
}

export function loadBoardFromOfflineCache(boardId: string): {
  doc: BoardviewDocument;
  cachedAt: string;
} | null {
  try {
    const raw = window.localStorage.getItem(`${CACHE_DOC_PREFIX}${boardId}`);
    if (!raw) return null;
    const doc = JSON.parse(raw) as BoardviewDocument;
    if (!doc || !Array.isArray(doc.components)) return null;
    const meta = readIndex().find((i) => i.boardId === String(boardId));
    return {
      doc,
      cachedAt: meta?.cachedAt || new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function removeBoardFromOfflineCache(boardId: string): void {
  try {
    window.localStorage.removeItem(`${CACHE_DOC_PREFIX}${boardId}`);
    const next = readIndex().filter((i) => i.boardId !== String(boardId));
    writeIndex(next);
  } catch {
    // Ignore
  }
}
