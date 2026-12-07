import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AddFeedModal } from './components/AddFeedModal';
import { ArticleList, type ListQuickFilter } from './components/ArticleList';
import { ManageFeedModal } from './components/ManageFeedModal';
import { ReaderPane } from './components/ReaderPane';
import { Sidebar } from './components/Sidebar';
import { createInitialSeedSnapshot } from './lib/seedData';
import {
  createEntityId,
  loadLibrarySnapshot,
  loadPreferences,
  mergeFeedArticles,
  saveLibrarySnapshot,
  savePreferences,
} from './lib/storage';
import type {
  ActiveNavigation,
  Article,
  Category,
  Feed,
  ReaderFontFamily,
  ReaderFontSize,
  ReaderPreferences,
} from './types/rss';

interface FeedApiResponse {
  feed: {
    title: string;
    description: string;
    siteUrl: string;
    feedUrl: string;
  };
  articles: Array<{
    guid: string;
    title: string;
    link: string;
    author: string;
    publishedAt: string;
    summary: string;
    contentMarkdown: string;
    coverImage?: string;
    readingTimeMinutes: number;
  }>;
  error?: string;
}

interface ArticleContentApiResponse {
  title: string;
  contentMarkdown: string;
  readingTimeMinutes: number;
  error?: string;
}

export default function App() {
  const [hydrated, setHydrated] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [feeds, setFeeds] = useState<Feed[]>([]);
  const [articles, setArticles] = useState<Article[]>([]);

  const [prefs, setPrefs] = useState<ReaderPreferences>(() => loadPreferences());
  const [activeNav, setActiveNav] = useState<ActiveNavigation>({ type: 'smart', view: 'all' });
  const [selectedArticleId, setSelectedArticleId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [quickFilter, setQuickFilter] = useState<ListQuickFilter>('all');

  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isFetchingFullText, setIsFetchingFullText] = useState(false);
  const [fullTextError, setFullTextError] = useState<string | null>(null);

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [mobileShowReader, setMobileShowReader] = useState(false);

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [managingFeedId, setManagingFeedId] = useState<string | null>(null);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 3200);
  }, []);

  // Sync dark class & preferences
  useEffect(() => {
    document.documentElement.classList.toggle('dark', prefs.theme === 'dark');
    savePreferences(prefs);
  }, [prefs]);

  // Listen for browser online/offline changes
  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      showToast('网络已恢复连接');
    };
    const onOffline = () => {
      setIsOnline(false);
      showToast('当前已离线，可继续阅读本地缓存文章');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [showToast]);

  // Hydrate library from IndexedDB on mount
  useEffect(() => {
    let active = true;
    loadLibrarySnapshot()
      .then((snapshot) => {
        if (!active) return;
        const data = snapshot ?? createInitialSeedSnapshot();
        setCategories(data.categories);
        setFeeds(data.feeds);
        setArticles(data.articles);
        if (data.articles.length > 0) {
          setSelectedArticleId(data.articles[0].id);
        }
        setHydrated(true);
      })
      .catch(() => {
        if (!active) return;
        const seed = createInitialSeedSnapshot();
        setCategories(seed.categories);
        setFeeds(seed.feeds);
        setArticles(seed.articles);
        setSelectedArticleId(seed.articles[0]?.id ?? null);
        setHydrated(true);
      });
    return () => {
      active = false;
    };
  }, []);

  // Persist changes to IndexedDB for offline access
  useEffect(() => {
    if (!hydrated) return;
    const timer = window.setTimeout(() => {
      void saveLibrarySnapshot({ categories, feeds, articles });
    }, 220);
    return () => window.clearTimeout(timer);
  }, [hydrated, categories, feeds, articles]);

  // Helper: fetch a feed from backend proxy
  const fetchFeedFromServer = useCallback(async (url: string): Promise<FeedApiResponse> => {
    const res = await fetch(`/api/feed?url=${encodeURIComponent(url)}`);
    const data = (await res.json()) as FeedApiResponse;
    if (!res.ok) {
      throw new Error(data.error || `请求失败 (${res.status})`);
    }
    return data;
  }, []);

  // Subscribe to a new RSS / Atom / JSON Feed URL
  const handleSubscribeUrl = useCallback(
    async (rawUrl: string, categoryId: string | null) => {
      const data = await fetchFeedFromServer(rawUrl);
      const canonicalUrl = data.feed.feedUrl || rawUrl.trim();

      const existing = feeds.find(
        (f) => f.url.replace(/\/$/, '').toLowerCase() === canonicalUrl.replace(/\/$/, '').toLowerCase()
      );

      if (existing) {
        const { merged, addedCount } = mergeFeedArticles(articles, existing, data.articles);
        setFeeds((prev) =>
          prev.map((f) =>
            f.id === existing.id
              ? {
                  ...f,
                  categoryId: categoryId ?? f.categoryId,
                  lastFetchedAt: new Date().toISOString(),
                  lastError: null,
                }
              : f
          )
        );
        setArticles(merged);
        setActiveNav({ type: 'feed', feedId: existing.id });
        showToast(addedCount > 0 ? `该源已存在，已同步 ${addedCount} 篇新文章` : '该订阅源已更新至最新');
        return;
      }

      const nowIso = new Date().toISOString();
      const newFeed: Feed = {
        id: createEntityId('feed'),
        url: canonicalUrl,
        title: data.feed.title || new URL(canonicalUrl).hostname,
        description: data.feed.description || '',
        siteUrl: data.feed.siteUrl || canonicalUrl,
        categoryId,
        lastFetchedAt: nowIso,
        lastError: null,
        createdAt: nowIso,
      };

      const { merged, addedCount } = mergeFeedArticles(articles, newFeed, data.articles);
      setFeeds((prev) => [...prev, newFeed]);
      setArticles(merged);
      setActiveNav({ type: 'feed', feedId: newFeed.id });
      const firstNew = merged.find((a) => a.feedId === newFeed.id);
      if (firstNew) {
        setSelectedArticleId(firstNew.id);
      }
      showToast(`已订阅「${newFeed.title}」，获取 ${addedCount} 篇文章`);
    },
    [articles, feeds, fetchFeedFromServer, showToast]
  );

  // Refresh one or multiple feeds
  const refreshFeedsList = useCallback(
    async (targetFeeds: Feed[]) => {
      const fetchable = targetFeeds.filter((f) => !f.url.startsWith('https://moyue.local/'));
      if (fetchable.length === 0) {
        showToast('暂无可拉取的在线订阅源');
        return;
      }
      if (!isOnline) {
        showToast('当前处于离线状态，无法更新订阅源');
        return;
      }

      setIsRefreshing(true);
      let totalAdded = 0;
      let failedCount = 0;

      const updatedFeedMeta = new Map<string, Partial<Feed>>();
      let workingArticles = articles;

      await Promise.all(
        fetchable.map(async (feed) => {
          try {
            const data = await fetchFeedFromServer(feed.url);
            const result = mergeFeedArticles(workingArticles, feed, data.articles);
            workingArticles = result.merged;
            totalAdded += result.addedCount;
            updatedFeedMeta.set(feed.id, {
              lastFetchedAt: new Date().toISOString(),
              lastError: null,
            });
          } catch (err: unknown) {
            failedCount += 1;
            updatedFeedMeta.set(feed.id, {
              lastError: err instanceof Error ? err.message : '拉取失败',
            });
          }
        })
      );

      setFeeds((prev) =>
        prev.map((f) => {
          const patch = updatedFeedMeta.get(f.id);
          return patch ? { ...f, ...patch } : f;
        })
      );
      setArticles(workingArticles);
      setIsRefreshing(false);

      if (failedCount === fetchable.length) {
        showToast('更新失败，请检查网络或订阅源链接');
      } else if (totalAdded > 0) {
        showToast(
          failedCount > 0
            ? `已同步 ${totalAdded} 篇新文章（${failedCount} 个源更新失败）`
            : `已同步 ${totalAdded} 篇新文章`
        );
      } else {
        showToast(failedCount > 0 ? `已是最新（${failedCount} 个源暂不可访问）` : '订阅源均已是最新');
      }
    },
    [articles, fetchFeedFromServer, isOnline, showToast]
  );

  // Compute filtered articles for active view
  const scopedArticles = useMemo(() => {
    const feedCategoryMap = new Map<string, string | null>();
    for (const f of feeds) {
      feedCategoryMap.set(f.id, f.categoryId);
    }
    const validCatIds = new Set(categories.map((c) => c.id));

    return articles.filter((art) => {
      if (activeNav.type === 'smart') {
        if (activeNav.view === 'unread') return !art.isRead;
        if (activeNav.view === 'starred') return art.isStarred;
        if (activeNav.view === 'offline') return art.isOfflineSaved;
        return true;
      }
      if (activeNav.type === 'feed') {
        return art.feedId === activeNav.feedId;
      }
      if (activeNav.type === 'category') {
        return feedCategoryMap.get(art.feedId) === activeNav.categoryId;
      }
      if (activeNav.type === 'uncategorized') {
        const catId = feedCategoryMap.get(art.feedId);
        return !catId || !validCatIds.has(catId);
      }
      return true;
    });
  }, [articles, feeds, categories, activeNav]);

  const visibleArticles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedArticles.filter((art) => {
      if (quickFilter === 'unread' && art.isRead) return false;
      if (quickFilter === 'offline' && !art.isOfflineSaved) return false;
      if (!q) return true;
      return (
        art.title.toLowerCase().includes(q) ||
        art.summary.toLowerCase().includes(q) ||
        art.feedTitle.toLowerCase().includes(q) ||
        art.contentMarkdown.toLowerCase().includes(q)
      );
    });
  }, [scopedArticles, quickFilter, searchQuery]);

  // Active header title/subtitle
  const { viewTitle, viewSubtitle, activeScopeFeeds } = useMemo(() => {
    if (activeNav.type === 'smart') {
      const titles: Record<typeof activeNav.view, string> = {
        all: '全部文章',
        unread: '未读文章',
        starred: '星标收藏',
        offline: '离线阅读库',
      };
      return {
        viewTitle: titles[activeNav.view],
        viewSubtitle:
          activeNav.view === 'offline'
            ? `已保存在本地，无网络也可阅读`
            : `${visibleArticles.length} 篇文章`,
        activeScopeFeeds: feeds,
      };
    }
    if (activeNav.type === 'category') {
      const cat = categories.find((c) => c.id === activeNav.categoryId);
      const catFeeds = feeds.filter((f) => f.categoryId === activeNav.categoryId);
      return {
        viewTitle: cat?.name || '分类',
        viewSubtitle: `${catFeeds.length} 个订阅源 · ${visibleArticles.length} 篇文章`,
        activeScopeFeeds: catFeeds,
      };
    }
    if (activeNav.type === 'uncategorized') {
      const validIds = new Set(categories.map((c) => c.id));
      const uncFeeds = feeds.filter((f) => !f.categoryId || !validIds.has(f.categoryId));
      return {
        viewTitle: '未分类',
        viewSubtitle: `${uncFeeds.length} 个订阅源`,
        activeScopeFeeds: uncFeeds,
      };
    }
    const feed = feeds.find((f) => f.id === activeNav.feedId);
    return {
      viewTitle: feed?.title || '订阅源',
      viewSubtitle: feed?.description || undefined,
      activeScopeFeeds: feed ? [feed] : [],
    };
  }, [activeNav, categories, feeds, visibleArticles.length]);

  const selectedArticle = useMemo(
    () => articles.find((a) => a.id === selectedArticleId) ?? null,
    [articles, selectedArticleId]
  );

  const selectedIndexInVisible = useMemo(
    () => visibleArticles.findIndex((a) => a.id === selectedArticleId),
    [visibleArticles, selectedArticleId]
  );

  const handleSelectArticle = useCallback((article: Article) => {
    setSelectedArticleId(article.id);
    setFullTextError(null);
    setMobileShowReader(true);
    if (!article.isRead) {
      setArticles((prev) =>
        prev.map((a) => (a.id === article.id ? { ...a, isRead: true } : a))
      );
    }
  }, []);

  const handleToggleRead = useCallback((articleId: string) => {
    setArticles((prev) =>
      prev.map((a) => (a.id === articleId ? { ...a, isRead: !a.isRead } : a))
    );
  }, []);

  const handleToggleStar = useCallback((articleId: string) => {
    setArticles((prev) =>
      prev.map((a) => (a.id === articleId ? { ...a, isStarred: !a.isStarred } : a))
    );
  }, []);

  const handleToggleOfflineSave = useCallback(
    (articleId: string) => {
      setArticles((prev) =>
        prev.map((a) => {
          if (a.id !== articleId) return a;
          const nextSaved = !a.isOfflineSaved;
          showToast(nextSaved ? '已保存至本地离线阅读库' : '已移出离线阅读库');
          return {
            ...a,
            isOfflineSaved: nextSaved,
            offlineSavedAt: nextSaved ? new Date().toISOString() : undefined,
          };
        })
      );
    },
    [showToast]
  );

  const handleFetchFullText = useCallback(
    async (article: Article) => {
      if (!isOnline) {
        setFullTextError('当前处于离线状态，无法抓取原网页正文');
        return;
      }
      setIsFetchingFullText(true);
      setFullTextError(null);
      try {
        const res = await fetch(`/api/article-content?url=${encodeURIComponent(article.link)}`);
        const data = (await res.json()) as ArticleContentApiResponse;
        if (!res.ok) {
          throw new Error(data.error || '抓取原文失败');
        }
        setArticles((prev) =>
          prev.map((a) =>
            a.id === article.id
              ? {
                  ...a,
                  contentMarkdown: data.contentMarkdown,
                  readingTimeMinutes: data.readingTimeMinutes || a.readingTimeMinutes,
                  fullTextFetched: true,
                  isOfflineSaved: true,
                  offlineSavedAt: new Date().toISOString(),
                }
              : a
          )
        );
        showToast('已提取完整正文并自动离线归档');
      } catch (err: unknown) {
        setFullTextError(err instanceof Error ? err.message : '抓取原文正文失败');
      } finally {
        setIsFetchingFullText(false);
      }
    },
    [isOnline, showToast]
  );

  const handleMarkAllRead = useCallback(() => {
    const visibleIds = new Set(visibleArticles.map((a) => a.id));
    setArticles((prev) =>
      prev.map((a) => (visibleIds.has(a.id) ? { ...a, isRead: true } : a))
    );
    showToast('已将当前列表全部标为已读');
  }, [visibleArticles, showToast]);

  const handleCacheVisibleOffline = useCallback(() => {
    const visibleIds = new Set(visibleArticles.map((a) => a.id));
    const nowIso = new Date().toISOString();
    let newlyCached = 0;
    setArticles((prev) =>
      prev.map((a) => {
        if (!visibleIds.has(a.id) || a.isOfflineSaved) return a;
        newlyCached += 1;
        return { ...a, isOfflineSaved: true, offlineSavedAt: nowIso };
      })
    );
    showToast(newlyCached > 0 ? `已将 ${newlyCached} 篇文章加入离线阅读` : '当前列表文章均已离线缓存');
  }, [visibleArticles, showToast]);

  // Category CRUD
  const handleCreateCategory = useCallback(
    (name: string) => {
      const exists = categories.some((c) => c.name === name);
      if (exists) {
        showToast(`分类「${name}」已存在`);
        return;
      }
      const newCat: Category = {
        id: createEntityId('cat'),
        name,
        createdAt: new Date().toISOString(),
      };
      setCategories((prev) => [...prev, newCat]);
      showToast(`已创建分类「${name}」`);
    },
    [categories, showToast]
  );

  const handleRenameCategory = useCallback(
    (categoryId: string, name: string) => {
      setCategories((prev) => prev.map((c) => (c.id === categoryId ? { ...c, name } : c)));
      showToast(`分类已重命名为「${name}」`);
    },
    [showToast]
  );

  const handleDeleteCategory = useCallback(
    (categoryId: string) => {
      setCategories((prev) => prev.filter((c) => c.id !== categoryId));
      setFeeds((prev) =>
        prev.map((f) => (f.categoryId === categoryId ? { ...f, categoryId: null } : f))
      );
      if (activeNav.type === 'category' && activeNav.categoryId === categoryId) {
        setActiveNav({ type: 'smart', view: 'all' });
      }
      showToast('已删除分类，原订阅源已移至未分类');
    },
    [activeNav, showToast]
  );

  // Feed management
  const handleUpdateFeed = useCallback(
    (feedId: string, updates: { title: string; categoryId: string | null }) => {
      setFeeds((prev) =>
        prev.map((f) =>
          f.id === feedId ? { ...f, title: updates.title, categoryId: updates.categoryId } : f
        )
      );
      setArticles((prev) =>
        prev.map((a) => (a.feedId === feedId ? { ...a, feedTitle: updates.title } : a))
      );
      showToast('订阅源设置已保存');
    },
    [showToast]
  );

  const handleCacheFeedOffline = useCallback(
    (feedId: string) => {
      const nowIso = new Date().toISOString();
      setArticles((prev) =>
        prev.map((a) =>
          a.feedId === feedId ? { ...a, isOfflineSaved: true, offlineSavedAt: nowIso } : a
        )
      );
      showToast('该订阅源的全部文章已加入离线阅读库');
    },
    [showToast]
  );

  const handleDeleteFeed = useCallback(
    (feedId: string) => {
      setFeeds((prev) => prev.filter((f) => f.id !== feedId));
      setArticles((prev) => prev.filter((a) => a.feedId !== feedId));
      if (activeNav.type === 'feed' && activeNav.feedId === feedId) {
        setActiveNav({ type: 'smart', view: 'all' });
      }
      if (selectedArticle?.feedId === feedId) {
        setSelectedArticleId(null);
      }
      showToast('已退订该订阅源');
    },
    [activeNav, selectedArticle?.feedId, showToast]
  );

  // Keyboard shortcuts for fast minimalist reading
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (addModalOpen || managingFeedId) return;

      if (e.key === 'j' && selectedIndexInVisible < visibleArticles.length - 1) {
        const next = visibleArticles[selectedIndexInVisible + 1];
        if (next) handleSelectArticle(next);
      } else if (e.key === 'k' && selectedIndexInVisible > 0) {
        const prev = visibleArticles[selectedIndexInVisible - 1];
        if (prev) handleSelectArticle(prev);
      } else if (e.key === 's' && selectedArticle) {
        handleToggleStar(selectedArticle.id);
      } else if (e.key === 'o' && selectedArticle) {
        handleToggleOfflineSave(selectedArticle.id);
      } else if (e.key === 'm' && selectedArticle) {
        handleToggleRead(selectedArticle.id);
      } else if (e.key === 'f') {
        setPrefs((p) => ({ ...p, focusMode: !p.focusMode }));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    addModalOpen,
    managingFeedId,
    selectedArticle,
    selectedIndexInVisible,
    visibleArticles,
    handleSelectArticle,
    handleToggleStar,
    handleToggleOfflineSave,
    handleToggleRead,
  ]);

  const managingFeed = useMemo(
    () => feeds.find((f) => f.id === managingFeedId) ?? null,
    [feeds, managingFeedId]
  );

  return (
    <div className="relative flex h-screen w-screen overflow-hidden bg-[#FAF9F6] dark:bg-[#111214] text-[#18181B] dark:text-[#E8E8E4]">
      {/* Desktop Left Sidebar (hidden in Focus Mode) */}
      {!prefs.focusMode && (
        <div className="hidden lg:block w-[248px] shrink-0 h-full">
          <Sidebar
            categories={categories}
            feeds={feeds}
            articles={articles}
            activeNav={activeNav}
            theme={prefs.theme}
            onSelectNav={(nav) => {
              setActiveNav(nav);
              setQuickFilter('all');
            }}
            onToggleTheme={() =>
              setPrefs((p) => ({ ...p, theme: p.theme === 'dark' ? 'light' : 'dark' }))
            }
            onOpenAddModal={() => setAddModalOpen(true)}
            onCreateCategory={handleCreateCategory}
            onRenameCategory={handleRenameCategory}
            onDeleteCategory={handleDeleteCategory}
            onManageFeed={(feed) => setManagingFeedId(feed.id)}
          />
        </div>
      )}

      {/* Mobile / Tablet Slide-over Sidebar Drawer */}
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 z-40 flex lg:hidden bg-black/40 backdrop-blur-[1px]"
          onClick={() => setMobileSidebarOpen(false)}
        >
          <div className="w-[272px] max-w-[82vw] h-full" onClick={(e) => e.stopPropagation()}>
            <Sidebar
              categories={categories}
              feeds={feeds}
              articles={articles}
              activeNav={activeNav}
              theme={prefs.theme}
              onSelectNav={(nav) => {
                setActiveNav(nav);
                setQuickFilter('all');
                setMobileShowReader(false);
              }}
              onToggleTheme={() =>
                setPrefs((p) => ({ ...p, theme: p.theme === 'dark' ? 'light' : 'dark' }))
              }
              onOpenAddModal={() => {
                setMobileSidebarOpen(false);
                setAddModalOpen(true);
              }}
              onCreateCategory={handleCreateCategory}
              onRenameCategory={handleRenameCategory}
              onDeleteCategory={handleDeleteCategory}
              onManageFeed={(feed) => {
                setMobileSidebarOpen(false);
                setManagingFeedId(feed.id);
              }}
              onCloseMobile={() => setMobileSidebarOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Middle Pane: Article Stream */}
      {!prefs.focusMode && (
        <div
          className={`${
            mobileShowReader ? 'hidden md:block' : 'block'
          } w-full md:w-[330px] xl:w-[368px] shrink-0 h-full`}
        >
          <ArticleList
            title={viewTitle}
            subtitle={viewSubtitle}
            articles={visibleArticles}
            selectedArticleId={selectedArticleId}
            searchQuery={searchQuery}
            quickFilter={quickFilter}
            isRefreshing={isRefreshing}
            isOnline={isOnline}
            onSearchChange={setSearchQuery}
            onQuickFilterChange={setQuickFilter}
            onSelectArticle={handleSelectArticle}
            onRefresh={() => void refreshFeedsList(activeScopeFeeds)}
            onMarkAllRead={handleMarkAllRead}
            onCacheVisibleOffline={handleCacheVisibleOffline}
            onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
            onOpenAddModal={() => setAddModalOpen(true)}
          />
        </div>
      )}

      {/* Right Pane: Editorial Reader Canvas */}
      <div className={`${mobileShowReader || prefs.focusMode ? 'flex' : 'hidden md:flex'} flex-1 h-full min-w-0`}>
        <ReaderPane
          article={selectedArticle}
          fontFamily={prefs.fontFamily}
          fontSize={prefs.fontSize}
          focusMode={prefs.focusMode}
          isOnline={isOnline}
          isFetchingFullText={isFetchingFullText}
          fullTextError={fullTextError}
          hasPrev={selectedIndexInVisible > 0}
          hasNext={
            selectedIndexInVisible >= 0 && selectedIndexInVisible < visibleArticles.length - 1
          }
          onBackMobile={() => setMobileShowReader(false)}
          onToggleFocusMode={() => setPrefs((p) => ({ ...p, focusMode: !p.focusMode }))}
          onToggleRead={handleToggleRead}
          onToggleStar={handleToggleStar}
          onToggleOfflineSave={handleToggleOfflineSave}
          onFetchFullText={(art) => void handleFetchFullText(art)}
          onChangeFontFamily={(family: ReaderFontFamily) =>
            setPrefs((p) => ({ ...p, fontFamily: family }))
          }
          onChangeFontSize={(size: ReaderFontSize) => setPrefs((p) => ({ ...p, fontSize: size }))}
          onNavigatePrev={() => {
            if (selectedIndexInVisible > 0) {
              handleSelectArticle(visibleArticles[selectedIndexInVisible - 1]);
            }
          }}
          onNavigateNext={() => {
            if (
              selectedIndexInVisible >= 0 &&
              selectedIndexInVisible < visibleArticles.length - 1
            ) {
              handleSelectArticle(visibleArticles[selectedIndexInVisible + 1]);
            }
          }}
        />
      </div>

      {/* Add RSS Subscription Modal */}
      {addModalOpen && (
        <AddFeedModal
          categories={categories}
          onClose={() => setAddModalOpen(false)}
          onSubscribeUrl={handleSubscribeUrl}
        />
      )}

      {/* Manage Individual Feed Modal */}
      {managingFeed && (
        <ManageFeedModal
          feed={managingFeed}
          categories={categories}
          isRefreshing={isRefreshing}
          onClose={() => setManagingFeedId(null)}
          onUpdateFeed={handleUpdateFeed}
          onRefreshFeed={(feedId) => {
            const f = feeds.find((item) => item.id === feedId);
            if (f) void refreshFeedsList([f]);
          }}
          onCacheFeedOffline={handleCacheFeedOffline}
          onDeleteFeed={handleDeleteFeed}
        />
      )}

      {/* Subtle Transient Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 rounded-lg border border-[#E6E3DC] dark:border-[#2C2E34] bg-[#18181B] dark:bg-[#F4F4F1] px-4 py-2.5 text-[12.5px] font-medium text-[#FAF9F6] dark:text-[#111214] shadow-lg"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
