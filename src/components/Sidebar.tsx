import React, { useState } from 'react';
import {
  BookMarked,
  ChevronDown,
  ChevronRight,
  CloudDownload,
  Folder,
  FolderPlus,
  Inbox,
  Moon,
  Pencil,
  Plus,
  Rss,
  Settings2,
  Star,
  Sun,
  Trash2,
  X,
  Check,
} from 'lucide-react';
import type { ActiveNavigation, Article, Category, Feed, SmartView, ThemeMode } from '../types/rss';

interface SidebarProps {
  categories: Category[];
  feeds: Feed[];
  articles: Article[];
  activeNav: ActiveNavigation;
  theme: ThemeMode;
  onSelectNav: (nav: ActiveNavigation) => void;
  onToggleTheme: () => void;
  onOpenAddModal: () => void;
  onCreateCategory: (name: string) => void;
  onRenameCategory: (categoryId: string, name: string) => void;
  onDeleteCategory: (categoryId: string) => void;
  onManageFeed: (feed: Feed) => void;
  onCloseMobile?: () => void;
}

export function Sidebar({
  categories,
  feeds,
  articles,
  activeNav,
  theme,
  onSelectNav,
  onToggleTheme,
  onOpenAddModal,
  onCreateCategory,
  onRenameCategory,
  onDeleteCategory,
  onManageFeed,
  onCloseMobile,
}: SidebarProps) {
  const [collapsedCategories, setCollapsedCategories] = useState<Record<string, boolean>>({});
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [editingCategoryName, setEditingCategoryName] = useState('');
  const [confirmDeleteCategoryId, setConfirmDeleteCategoryId] = useState<string | null>(null);

  // Compute counts cleanly with tabular numerals
  const unreadTotal = articles.filter((a) => !a.isRead).length;
  const starredTotal = articles.filter((a) => a.isStarred).length;
  const offlineTotal = articles.filter((a) => a.isOfflineSaved).length;

  const feedUnreadMap = new Map<string, number>();
  for (const art of articles) {
    if (!art.isRead) {
      feedUnreadMap.set(art.feedId, (feedUnreadMap.get(art.feedId) ?? 0) + 1);
    }
  }

  const feedsByCategory = new Map<string, Feed[]>();
  const uncategorizedFeeds: Feed[] = [];
  for (const feed of feeds) {
    if (feed.categoryId && categories.some((c) => c.id === feed.categoryId)) {
      const list = feedsByCategory.get(feed.categoryId) || [];
      list.push(feed);
      feedsByCategory.set(feed.categoryId, list);
    } else {
      uncategorizedFeeds.push(feed);
    }
  }

  const uncategorizedUnread = uncategorizedFeeds.reduce(
    (sum, f) => sum + (feedUnreadMap.get(f.id) ?? 0),
    0
  );

  const toggleCategoryCollapse = (catId: string) => {
    setCollapsedCategories((prev) => ({ ...prev, [catId]: !prev[catId] }));
  };

  const handleSubmitNewCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCategoryName.trim();
    if (!trimmed) return;
    onCreateCategory(trimmed);
    setNewCategoryName('');
    setCreatingCategory(false);
  };

  const handleSubmitRename = (e: React.FormEvent, catId: string) => {
    e.preventDefault();
    const trimmed = editingCategoryName.trim();
    if (!trimmed) return;
    onRenameCategory(catId, trimmed);
    setEditingCategoryId(null);
    setEditingCategoryName('');
  };

  const selectAndClose = (nav: ActiveNavigation) => {
    onSelectNav(nav);
    onCloseMobile?.();
  };

  const smartItems: Array<{
    view: SmartView;
    label: string;
    count: number;
    icon: React.ReactNode;
  }> = [
    { view: 'all', label: '全部文章', count: articles.length, icon: <Inbox className="h-4 w-4" /> },
    { view: 'unread', label: '未读', count: unreadTotal, icon: <BookMarked className="h-4 w-4" /> },
    { view: 'starred', label: '星标收藏', count: starredTotal, icon: <Star className="h-4 w-4" /> },
    {
      view: 'offline',
      label: '离线阅读',
      count: offlineTotal,
      icon: <CloudDownload className="h-4 w-4" />,
    },
  ];

  return (
    <aside className="flex h-full w-full flex-col bg-[#F3F1EC] dark:bg-[#16171A] border-r border-[#E6E3DC] dark:border-[#24262B] select-none">
      {/* Brand Header */}
      <div className="flex items-center justify-between px-4 py-3.5 border-b border-[#E6E3DC] dark:border-[#24262B]">
        <span className="font-serif text-[19px] font-semibold tracking-tight text-[#18181B] dark:text-[#F4F4F1] whitespace-nowrap shrink-0">
          墨阅
        </span>
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="关闭侧边栏"
            className="lg:hidden rounded-md p-1.5 text-[#52525B] dark:text-[#A1A1AA] hover:bg-[#E8E5DD] dark:hover:bg-[#23252A] transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Scrollable Navigation Body */}
      <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-6">
        {/* Smart Views */}
        <nav aria-label="视图筛选" className="space-y-0.5">
          {smartItems.map((item) => {
            const isActive = activeNav.type === 'smart' && activeNav.view === item.view;
            return (
              <button
                key={item.view}
                type="button"
                onClick={() => selectAndClose({ type: 'smart', view: item.view })}
                className={`flex w-full items-center justify-between rounded-md px-2.5 py-2 text-[13.5px] transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#E6E2D9] dark:bg-[#23252A] font-medium text-[#18181B] dark:text-[#F4F4F1]'
                    : 'text-[#3F3F46] dark:text-[#B4B4AE] hover:bg-[#EAE7DF] dark:hover:bg-[#1E2025]'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={
                      isActive
                        ? 'text-[#0F4C81] dark:text-[#7AB3E6]'
                        : 'text-[#71717A] dark:text-[#8E8E8A]'
                    }
                  >
                    {item.icon}
                  </span>
                  <span className="truncate whitespace-nowrap">{item.label}</span>
                </span>
                {item.count > 0 && (
                  <span className="ml-2 font-mono text-[11.5px] tabular-nums text-[#71717A] dark:text-[#8E8E8A]">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Categories & Feeds */}
        <div className="space-y-1">
          <div className="flex items-center justify-between px-2.5 pb-1">
            <span className="text-[12px] font-medium text-[#71717A] dark:text-[#8E8E8A]">
              订阅分类
            </span>
            <button
              type="button"
              onClick={() => {
                setCreatingCategory((v) => !v);
                setNewCategoryName('');
              }}
              title="新建分类"
              aria-label="新建分类"
              className="rounded p-1 text-[#71717A] dark:text-[#8E8E8A] hover:bg-[#E6E2D9] dark:hover:bg-[#23252A] hover:text-[#18181B] dark:hover:text-[#F4F4F1] transition-colors cursor-pointer"
            >
              <FolderPlus className="h-3.5 w-3.5" />
            </button>
          </div>

          {creatingCategory && (
            <form onSubmit={handleSubmitNewCategory} className="px-2 pb-2">
              <div className="flex items-center gap-1 rounded-md border border-[#D4D0C7] dark:border-[#32343B] bg-[#FAF9F6] dark:bg-[#111214] px-2 py-1">
                <input
                  type="text"
                  autoFocus
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="输入分类名称"
                  maxLength={24}
                  className="w-full bg-transparent text-[13px] text-[#18181B] dark:text-[#F4F4F1] placeholder:text-[#A1A1AA] focus:outline-none"
                />
                <button
                  type="submit"
                  aria-label="确认创建分类"
                  className="rounded p-1 text-[#0F4C81] dark:text-[#7AB3E6] hover:bg-[#EAE7DF] dark:hover:bg-[#23252A] cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setCreatingCategory(false)}
                  aria-label="取消创建分类"
                  className="rounded p-1 text-[#71717A] hover:bg-[#EAE7DF] dark:hover:bg-[#23252A] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </form>
          )}

          {categories.map((cat) => {
            const catFeeds = feedsByCategory.get(cat.id) || [];
            const catUnread = catFeeds.reduce((sum, f) => sum + (feedUnreadMap.get(f.id) ?? 0), 0);
            const isCollapsed = Boolean(collapsedCategories[cat.id]);
            const isCatActive = activeNav.type === 'category' && activeNav.categoryId === cat.id;
            const isEditing = editingCategoryId === cat.id;
            const isConfirmingDelete = confirmDeleteCategoryId === cat.id;

            return (
              <div key={cat.id} className="space-y-0.5">
                {isEditing ? (
                  <form
                    onSubmit={(e) => handleSubmitRename(e, cat.id)}
                    className="flex items-center gap-1 px-2 py-1"
                  >
                    <input
                      type="text"
                      autoFocus
                      value={editingCategoryName}
                      onChange={(e) => setEditingCategoryName(e.target.value)}
                      maxLength={24}
                      className="w-full rounded border border-[#D4D0C7] dark:border-[#32343B] bg-[#FAF9F6] dark:bg-[#111214] px-2 py-1 text-[13px] text-[#18181B] dark:text-[#F4F4F1] focus:outline-none"
                    />
                    <button
                      type="submit"
                      aria-label="保存分类名称"
                      className="rounded p-1 text-[#0F4C81] dark:text-[#7AB3E6] hover:bg-[#EAE7DF] dark:hover:bg-[#23252A] cursor-pointer"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingCategoryId(null)}
                      aria-label="取消重命名"
                      className="rounded p-1 text-[#71717A] hover:bg-[#EAE7DF] dark:hover:bg-[#23252A] cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </form>
                ) : (
                  <div
                    className={`group flex items-center rounded-md pr-1 transition-colors ${
                      isCatActive
                        ? 'bg-[#E6E2D9] dark:bg-[#23252A] text-[#18181B] dark:text-[#F4F4F1]'
                        : 'text-[#3F3F46] dark:text-[#B4B4AE] hover:bg-[#EAE7DF] dark:hover:bg-[#1E2025]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleCategoryCollapse(cat.id)}
                      aria-label={isCollapsed ? `展开 ${cat.name}` : `折叠 ${cat.name}`}
                      className="p-1.5 pl-2 text-[#71717A] dark:text-[#8E8E8A] hover:text-[#18181B] dark:hover:text-[#F4F4F1] cursor-pointer"
                    >
                      {isCollapsed ? (
                        <ChevronRight className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => selectAndClose({ type: 'category', categoryId: cat.id })}
                      className="flex flex-1 items-center justify-between py-1.5 pr-1 text-left text-[13.5px] min-w-0 cursor-pointer"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <Folder className="h-3.5 w-3.5 shrink-0 text-[#71717A] dark:text-[#8E8E8A]" />
                        <span className={`truncate ${isCatActive ? 'font-medium' : ''}`}>
                          {cat.name}
                        </span>
                      </span>
                      {catUnread > 0 && (
                        <span className="ml-2 font-mono text-[11.5px] tabular-nums text-[#71717A] dark:text-[#8E8E8A] group-hover:hidden">
                          {catUnread}
                        </span>
                      )}
                    </button>

                    {/* Hover actions for category rename / delete */}
                    {isConfirmingDelete ? (
                      <div className="flex items-center gap-1 pr-1">
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteCategory(cat.id);
                            setConfirmDeleteCategoryId(null);
                          }}
                          className="rounded px-1.5 py-0.5 text-[11px] font-medium text-[#DC2626] hover:bg-[#DC2626]/10 whitespace-nowrap cursor-pointer"
                        >
                          删除
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteCategoryId(null)}
                          className="rounded px-1 py-0.5 text-[11px] text-[#71717A] hover:bg-[#DDD9CF] dark:hover:bg-[#2C2E34] whitespace-nowrap cursor-pointer"
                        >
                          取消
                        </button>
                      </div>
                    ) : (
                      <div className="hidden group-hover:flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCategoryId(cat.id);
                            setEditingCategoryName(cat.name);
                          }}
                          title="重命名分类"
                          aria-label={`重命名分类 ${cat.name}`}
                          className="rounded p-1 text-[#71717A] hover:text-[#18181B] dark:hover:text-[#F4F4F1] cursor-pointer"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteCategoryId(cat.id)}
                          title="删除分类"
                          aria-label={`删除分类 ${cat.name}`}
                          className="rounded p-1 text-[#71717A] hover:text-[#DC2626] cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {!isCollapsed && catFeeds.length > 0 && (
                  <div className="pl-5 space-y-0.5">
                    {catFeeds.map((feed) => {
                      const isFeedActive = activeNav.type === 'feed' && activeNav.feedId === feed.id;
                      const feedUnread = feedUnreadMap.get(feed.id) ?? 0;
                      return (
                        <div
                          key={feed.id}
                          className={`group flex items-center rounded-md pr-1 transition-colors ${
                            isFeedActive
                              ? 'bg-[#E6E2D9] dark:bg-[#23252A] text-[#18181B] dark:text-[#F4F4F1]'
                              : 'text-[#52525B] dark:text-[#A1A1AA] hover:bg-[#EAE7DF] dark:hover:bg-[#1E2025]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => selectAndClose({ type: 'feed', feedId: feed.id })}
                            className="flex flex-1 items-center justify-between px-2 py-1.5 text-left text-[13px] min-w-0 cursor-pointer"
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <Rss className="h-3.5 w-3.5 shrink-0 opacity-65" />
                              <span className={`truncate ${isFeedActive ? 'font-medium' : ''}`}>
                                {feed.title}
                              </span>
                            </span>
                            {feedUnread > 0 && (
                              <span className="ml-2 font-mono text-[11px] tabular-nums text-[#71717A] dark:text-[#8E8E8A] group-hover:hidden">
                                {feedUnread}
                              </span>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => onManageFeed(feed)}
                            title="管理订阅源"
                            aria-label={`管理 ${feed.title}`}
                            className="hidden group-hover:inline-flex rounded p-1 text-[#71717A] hover:text-[#18181B] dark:hover:text-[#F4F4F1] cursor-pointer"
                          >
                            <Settings2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          {/* Uncategorized Feeds */}
          {uncategorizedFeeds.length > 0 && (
            <div className="pt-2 space-y-0.5">
              <button
                type="button"
                onClick={() => selectAndClose({ type: 'uncategorized' })}
                className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-[12.5px] transition-colors cursor-pointer ${
                  activeNav.type === 'uncategorized'
                    ? 'bg-[#E6E2D9] dark:bg-[#23252A] font-medium text-[#18181B] dark:text-[#F4F4F1]'
                    : 'text-[#71717A] dark:text-[#8E8E8A] hover:bg-[#EAE7DF] dark:hover:bg-[#1E2025]'
                }`}
              >
                <span>未分类</span>
                {uncategorizedUnread > 0 && (
                  <span className="font-mono text-[11px] tabular-nums">{uncategorizedUnread}</span>
                )}
              </button>
              <div className="pl-2 space-y-0.5">
                {uncategorizedFeeds.map((feed) => {
                  const isFeedActive = activeNav.type === 'feed' && activeNav.feedId === feed.id;
                  const feedUnread = feedUnreadMap.get(feed.id) ?? 0;
                  return (
                    <div
                      key={feed.id}
                      className={`group flex items-center rounded-md pr-1 transition-colors ${
                        isFeedActive
                          ? 'bg-[#E6E2D9] dark:bg-[#23252A] text-[#18181B] dark:text-[#F4F4F1]'
                          : 'text-[#52525B] dark:text-[#A1A1AA] hover:bg-[#EAE7DF] dark:hover:bg-[#1E2025]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => selectAndClose({ type: 'feed', feedId: feed.id })}
                        className="flex flex-1 items-center justify-between px-2 py-1.5 text-left text-[13px] min-w-0 cursor-pointer"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <Rss className="h-3.5 w-3.5 shrink-0 opacity-65" />
                          <span className={`truncate ${isFeedActive ? 'font-medium' : ''}`}>
                            {feed.title}
                          </span>
                        </span>
                        {feedUnread > 0 && (
                          <span className="ml-2 font-mono text-[11px] tabular-nums text-[#71717A] dark:text-[#8E8E8A] group-hover:hidden">
                            {feedUnread}
                          </span>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onManageFeed(feed)}
                        title="管理订阅源"
                        aria-label={`管理 ${feed.title}`}
                        className="hidden group-hover:inline-flex rounded p-1 text-[#71717A] hover:text-[#18181B] dark:hover:text-[#F4F4F1] cursor-pointer"
                      >
                        <Settings2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Primary Action & Theme Toggle */}
      <div className="border-t border-[#E6E3DC] dark:border-[#24262B] p-3 flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenAddModal}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-md bg-[#18181B] dark:bg-[#F4F4F1] px-3.5 py-2 text-[13px] font-medium text-[#FAF9F6] dark:text-[#111214] hover:bg-[#27272A] dark:hover:bg-[#E4E4E0] transition-colors whitespace-nowrap cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>添加订阅</span>
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          title={theme === 'dark' ? '切换浅色模式' : '切换暗黑模式'}
          aria-label={theme === 'dark' ? '切换浅色模式' : '切换暗黑模式'}
          className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#D4D0C7] dark:border-[#2E3036] px-2.5 py-2 text-[12.5px] text-[#52525B] dark:text-[#A1A1AA] hover:bg-[#EAE7DF] dark:hover:bg-[#1E2025] hover:text-[#18181B] dark:hover:text-[#F4F4F1] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {theme === 'dark' ? (
            <>
              <Sun className="h-3.5 w-3.5" />
              <span>浅色</span>
            </>
          ) : (
            <>
              <Moon className="h-3.5 w-3.5" />
              <span>暗黑</span>
            </>
          )}
        </button>
      </div>
    </aside>
  );
}
