export interface Category {
  id: string;
  name: string;
  createdAt: string;
}

export interface Feed {
  id: string;
  url: string;
  title: string;
  description: string;
  siteUrl: string;
  categoryId: string | null;
  lastFetchedAt: string | null;
  lastError?: string | null;
  createdAt: string;
}

export interface Article {
  id: string;
  feedId: string;
  feedTitle: string;
  guid: string;
  title: string;
  link: string;
  author: string;
  publishedAt: string;
  summary: string;
  contentMarkdown: string;
  coverImage?: string;
  readingTimeMinutes: number;
  isRead: boolean;
  isStarred: boolean;
  isOfflineSaved: boolean;
  offlineSavedAt?: string;
  fullTextFetched?: boolean;
}

export type SmartView = 'all' | 'unread' | 'starred' | 'offline';

export type ActiveNavigation =
  | { type: 'smart'; view: SmartView }
  | { type: 'category'; categoryId: string }
  | { type: 'uncategorized' }
  | { type: 'feed'; feedId: string };

export type ReaderFontFamily = 'serif' | 'sans';
export type ReaderFontSize = 'sm' | 'base' | 'lg';
export type ThemeMode = 'light' | 'dark';

export interface ReaderPreferences {
  theme: ThemeMode;
  fontFamily: ReaderFontFamily;
  fontSize: ReaderFontSize;
  focusMode: boolean;
}

export interface RecommendedFeed {
  title: string;
  url: string;
  description: string;
  suggestedCategory: string;
}

export interface StoredStateSnapshot {
  categories: Category[];
  feeds: Feed[];
  articles: Article[];
}
