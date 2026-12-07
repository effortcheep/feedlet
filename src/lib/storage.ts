import type { Article, Category, Feed, ReaderPreferences, StoredStateSnapshot } from '../types/rss';

const DB_NAME = 'moyue_rss_offline_db';
const DB_VERSION = 1;
const STORE_KV = 'kv_store';
const SNAPSHOT_KEY = 'library_snapshot_v1';
const FALLBACK_LS_KEY = 'moyue_rss_library_v1';
const PREFS_LS_KEY = 'moyue_rss_prefs_v1';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_KV)) {
        db.createObjectStore(STORE_KV);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Failed to open IndexedDB'));
  });
}

export async function loadLibrarySnapshot(): Promise<StoredStateSnapshot | null> {
  try {
    const db = await openDb();
    const data = await new Promise<StoredStateSnapshot | null>((resolve, reject) => {
      const tx = db.transaction(STORE_KV, 'readonly');
      const store = tx.objectStore(STORE_KV);
      const req = store.get(SNAPSHOT_KEY);
      req.onsuccess = () => resolve((req.result as StoredStateSnapshot | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (data) return data;
  } catch {
    // Fallback to localStorage below
  }

  try {
    const raw = localStorage.getItem(FALLBACK_LS_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StoredStateSnapshot;
  } catch {
    return null;
  }
}

export async function saveLibrarySnapshot(snapshot: StoredStateSnapshot): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_KV, 'readwrite');
      const store = tx.objectStore(STORE_KV);
      const req = store.put(snapshot, SNAPSHOT_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    db.close();
  } catch {
    // Fallback to localStorage
    try {
      localStorage.setItem(FALLBACK_LS_KEY, JSON.stringify(snapshot));
    } catch {
      // Ignore storage quota errors silently
    }
  }
}

export function estimateOfflineStorageBytes(articles: Article[]): number {
  const offlineArticles = articles.filter((a) => a.isOfflineSaved);
  let bytes = 0;
  for (const a of offlineArticles) {
    bytes += (a.title.length + a.contentMarkdown.length + a.summary.length) * 2;
  }
  return bytes;
}

export function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function loadPreferences(): ReaderPreferences {
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)').matches;

  const defaults: ReaderPreferences = {
    theme: prefersDark ? 'dark' : 'light',
    fontFamily: 'serif',
    fontSize: 'base',
    focusMode: false,
  };

  try {
    const raw = localStorage.getItem(PREFS_LS_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<ReaderPreferences>;
    return {
      theme: parsed.theme === 'dark' || parsed.theme === 'light' ? parsed.theme : defaults.theme,
      fontFamily: parsed.fontFamily === 'sans' || parsed.fontFamily === 'serif' ? parsed.fontFamily : defaults.fontFamily,
      fontSize:
        parsed.fontSize === 'sm' || parsed.fontSize === 'base' || parsed.fontSize === 'lg'
          ? parsed.fontSize
          : defaults.fontSize,
      focusMode: Boolean(parsed.focusMode),
    };
  } catch {
    return defaults;
  }
}

export function savePreferences(prefs: ReaderPreferences): void {
  try {
    localStorage.setItem(PREFS_LS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore
  }
}

export function createEntityId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function mergeFeedArticles(
  existing: Article[],
  feed: Feed,
  incoming: Array<{
    guid: string;
    title: string;
    link: string;
    author: string;
    publishedAt: string;
    summary: string;
    contentMarkdown: string;
    coverImage?: string;
    readingTimeMinutes: number;
  }>
): { merged: Article[]; addedCount: number } {
  const existingByKey = new Map<string, Article>();
  for (const art of existing) {
    if (art.feedId === feed.id) {
      existingByKey.set(art.guid, art);
    }
  }

  let addedCount = 0;
  const updatedIds = new Set<string>();
  const nextForFeed: Article[] = [];

  for (const item of incoming) {
    const prev = existingByKey.get(item.guid);
    if (prev) {
      updatedIds.add(prev.id);
      nextForFeed.push({
        ...prev,
        feedTitle: feed.title,
        title: item.title,
        link: item.link || prev.link,
        author: item.author || prev.author,
        publishedAt: item.publishedAt || prev.publishedAt,
        summary: item.summary || prev.summary,
        // Preserve already-fetched full text if user saved it
        contentMarkdown: prev.fullTextFetched
          ? prev.contentMarkdown
          : item.contentMarkdown || prev.contentMarkdown,
        coverImage: item.coverImage || prev.coverImage,
        readingTimeMinutes: prev.fullTextFetched
          ? prev.readingTimeMinutes
          : item.readingTimeMinutes,
      });
    } else {
      addedCount += 1;
      nextForFeed.push({
        id: createEntityId('art'),
        feedId: feed.id,
        feedTitle: feed.title,
        guid: item.guid,
        title: item.title,
        link: item.link,
        author: item.author,
        publishedAt: item.publishedAt,
        summary: item.summary,
        contentMarkdown: item.contentMarkdown,
        coverImage: item.coverImage,
        readingTimeMinutes: item.readingTimeMinutes,
        isRead: false,
        isStarred: false,
        isOfflineSaved: false,
      });
    }
  }

  // Keep older articles from this feed that were not in latest payload (especially offline/starred)
  const keptOld = existing.filter((art) => {
    if (art.feedId !== feed.id) return true;
    return !updatedIds.has(art.id);
  });

  const merged = [...nextForFeed, ...keptOld].sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
  );

  return { merged, addedCount };
}

export function buildCategoryCountMap(
  categories: Category[],
  feeds: Feed[],
  articles: Article[]
): Map<string, number> {
  const feedCategoryMap = new Map<string, string | null>();
  for (const feed of feeds) {
    feedCategoryMap.set(feed.id, feed.categoryId);
  }
  const counts = new Map<string, number>();
  for (const cat of categories) {
    counts.set(cat.id, 0);
  }
  for (const art of articles) {
    if (art.isRead) continue;
    const catId = feedCategoryMap.get(art.feedId);
    if (catId && counts.has(catId)) {
      counts.set(catId, (counts.get(catId) ?? 0) + 1);
    }
  }
  return counts;
}
