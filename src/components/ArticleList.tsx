import React from 'react';
import {
  CheckCheck,
  CloudDownload,
  Menu,
  Plus,
  RefreshCw,
  Search,
  Star,
  WifiOff,
  X,
} from 'lucide-react';
import { formatRelativeTime } from '../lib/date';
import type { Article } from '../types/rss';

export type ListQuickFilter = 'all' | 'unread' | 'offline';

interface ArticleListProps {
  title: string;
  subtitle?: string;
  articles: Article[];
  selectedArticleId: string | null;
  searchQuery: string;
  quickFilter: ListQuickFilter;
  isRefreshing: boolean;
  isOnline: boolean;
  onSearchChange: (q: string) => void;
  onQuickFilterChange: (filter: ListQuickFilter) => void;
  onSelectArticle: (article: Article) => void;
  onRefresh: () => void;
  onMarkAllRead: () => void;
  onCacheVisibleOffline: () => void;
  onOpenMobileSidebar: () => void;
  onOpenAddModal: () => void;
}

export function ArticleList({
  title,
  subtitle,
  articles,
  selectedArticleId,
  searchQuery,
  quickFilter,
  isRefreshing,
  isOnline,
  onSearchChange,
  onQuickFilterChange,
  onSelectArticle,
  onRefresh,
  onMarkAllRead,
  onCacheVisibleOffline,
  onOpenMobileSidebar,
  onOpenAddModal,
}: ArticleListProps) {
  const hasUnread = articles.some((a) => !a.isRead);
  const hasUncached = articles.some((a) => !a.isOfflineSaved);

  return (
    <section
      aria-label="文章列表"
      className="flex h-full w-full flex-col bg-[#FAF9F6] dark:bg-[#111214] border-r border-[#E6E3DC] dark:border-[#24262B]"
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2 px-4 py-3.5 border-b border-[#E6E3DC] dark:border-[#24262B]">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="打开导航菜单"
            className="lg:hidden rounded-md p-1.5 text-[#52525B] dark:text-[#A1A1AA] hover:bg-[#EFECE5] dark:hover:bg-[#1E2025] cursor-pointer"
          >
            <Menu className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <h1 className="text-[15px] font-semibold text-[#18181B] dark:text-[#F4F4F1] truncate">
              {title}
            </h1>
            {subtitle && (
              <p className="text-[11.5px] text-[#71717A] dark:text-[#8E8E8A] truncate">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {articles.length > 0 && hasUncached && (
            <button
              type="button"
              onClick={onCacheVisibleOffline}
              title="将当前列表全部加入离线阅读"
              aria-label="将当前列表全部加入离线阅读"
              className="rounded-md p-1.5 text-[#52525B] dark:text-[#A1A1AA] hover:bg-[#EFECE5] dark:hover:bg-[#1E2025] hover:text-[#18181B] dark:hover:text-[#F4F4F1] transition-colors cursor-pointer"
            >
              <CloudDownload className="h-4 w-4" />
            </button>
          )}
          {hasUnread && (
            <button
              type="button"
              onClick={onMarkAllRead}
              title="全部标为已读"
              aria-label="全部标为已读"
              className="rounded-md p-1.5 text-[#52525B] dark:text-[#A1A1AA] hover:bg-[#EFECE5] dark:hover:bg-[#1E2025] hover:text-[#18181B] dark:hover:text-[#F4F4F1] transition-colors cursor-pointer"
            >
              <CheckCheck className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing || !isOnline}
            title={isOnline ? '刷新订阅源' : '离线状态下无法拉取新文章'}
            aria-label="刷新订阅源"
            className="rounded-md p-1.5 text-[#52525B] dark:text-[#A1A1AA] hover:bg-[#EFECE5] dark:hover:bg-[#1E2025] hover:text-[#18181B] dark:hover:text-[#F4F4F1] disabled:opacity-40 transition-colors cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Offline Network Notice (only rendered when actually offline) */}
      {!isOnline && (
        <div className="flex items-center gap-2 border-b border-[#E6E3DC] dark:border-[#24262B] bg-[#F3F1EC] dark:bg-[#18191C] px-4 py-2 text-[12px] text-[#B45309] dark:text-[#F59E0B]">
          <WifiOff className="h-3.5 w-3.5 shrink-0" />
          <span>当前处于离线状态，已缓存文章仍可正常阅读</span>
        </div>
      )}

      {/* Search & Quick Filter Bar */}
      <div className="px-3.5 py-2.5 space-y-2 border-b border-[#E6E3DC] dark:border-[#24262B]">
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#8E8E8A]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="搜索标题、正文或来源…"
            aria-label="搜索文章"
            className="w-full rounded-md border border-[#E6E3DC] dark:border-[#27282C] bg-[#F3F1EC]/70 dark:bg-[#16171A] py-1.5 pl-8 pr-7 text-[13px] text-[#18181B] dark:text-[#F4F4F1] placeholder:text-[#8E8E8A] focus:border-[#0F4C81] dark:focus:border-[#7AB3E6] focus:outline-none transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="清除搜索"
              className="absolute right-2 rounded p-0.5 text-[#8E8E8A] hover:text-[#18181B] dark:hover:text-[#F4F4F1] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div
          role="tablist"
          aria-label="列表筛选"
          className="grid grid-cols-3 gap-1 rounded-md bg-[#F0EDE6] dark:bg-[#18191C] p-0.5"
        >
          {(
            [
              { id: 'all', label: '全部' },
              { id: 'unread', label: '仅未读' },
              { id: 'offline', label: '已离线' },
            ] as const
          ).map((tab) => {
            const active = quickFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onQuickFilterChange(tab.id)}
                className={`rounded py-1 text-[12px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#FAF9F6] dark:bg-[#24262B] text-[#18181B] dark:text-[#F4F4F1] shadow-xs'
                    : 'text-[#71717A] dark:text-[#8E8E8A] hover:text-[#18181B] dark:hover:text-[#E8E8E4]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Article Stream */}
      <div className="flex-1 overflow-y-auto divide-y divide-[#ECEAE4] dark:divide-[#1F2126]">
        {isRefreshing && articles.length === 0 ? (
          <div className="p-4 space-y-5">
            {[1, 2, 3, 4].map((idx) => (
              <div key={idx} className="space-y-2 animate-pulse">
                <div className="h-4 w-4/5 rounded bg-[#EAE7DF] dark:bg-[#222429]" />
                <div className="h-3 w-full rounded bg-[#F0EDE6] dark:bg-[#1A1C20]" />
                <div className="h-3 w-2/5 rounded bg-[#F0EDE6] dark:bg-[#1A1C20]" />
              </div>
            ))}
          </div>
        ) : articles.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center px-6 py-16 text-center">
            <p className="text-[14px] font-medium text-[#3F3F46] dark:text-[#C4C4BE]">
              {searchQuery
                ? '没有找到匹配的文章'
                : quickFilter === 'offline'
                ? '暂无离线保存的文章'
                : quickFilter === 'unread'
                ? '所有文章均已读完'
                : '当前列表还没有文章'}
            </p>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#71717A] dark:text-[#8E8E8A]">
              {searchQuery
                ? '尝试换一个关键词，或清空搜索条件。'
                : quickFilter === 'offline'
                ? '在阅读文章时点击「离线保存」，即可在无网络时随时阅读。'
                : '可以点击右上角刷新拉取最新文章，或添加新的 RSS 订阅链接。'}
            </p>
            {!searchQuery && quickFilter === 'all' && (
              <div className="mt-5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={onRefresh}
                  disabled={isRefreshing || !isOnline}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#D4D0C7] dark:border-[#32343B] px-3.5 py-1.5 text-[12.5px] font-medium text-[#18181B] dark:text-[#F4F4F1] hover:bg-[#EFECE5] dark:hover:bg-[#1E2025] disabled:opacity-40 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                  <span>刷新订阅</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenAddModal}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#18181B] dark:bg-[#F4F4F1] px-3.5 py-1.5 text-[12.5px] font-medium text-[#FAF9F6] dark:text-[#111214] hover:bg-[#27272A] dark:hover:bg-[#E4E4E0] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>添加订阅</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          articles.map((article) => {
            const isSelected = article.id === selectedArticleId;
            return (
              <button
                key={article.id}
                type="button"
                onClick={() => onSelectArticle(article)}
                className={`block w-full px-4 py-3.5 text-left transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#EFECE5] dark:bg-[#1C1E22]'
                    : 'hover:bg-[#F4F2EC] dark:hover:bg-[#16171B]'
                }`}
              >
                {/* Unboxed metadata row: Source · Relative Time · Offline / Star */}
                <div className="flex items-center justify-between gap-2 text-[11.5px] text-[#71717A] dark:text-[#8E8E8A]">
                  <span className="truncate">{article.feedTitle}</span>
                  <div className="flex items-center gap-1.5 shrink-0 font-mono tabular-nums">
                    {article.isOfflineSaved && (
                      <span
                        title="已离线缓存"
                        className="text-[#0F4C81] dark:text-[#7AB3E6] font-sans"
                      >
                        离线
                      </span>
                    )}
                    {article.isOfflineSaved && <span aria-hidden="true">·</span>}
                    {article.isStarred && (
                      <Star className="h-3 w-3 fill-[#D97706] text-[#D97706]" aria-label="已星标" />
                    )}
                    <span>{formatRelativeTime(article.publishedAt)}</span>
                  </div>
                </div>

                {/* Title */}
                <h2
                  className={`mt-1.5 text-[14.5px] leading-[1.45] line-clamp-2 ${
                    article.isRead
                      ? 'font-normal text-[#52525B] dark:text-[#9A9A95]'
                      : 'font-semibold text-[#18181B] dark:text-[#F4F4F1]'
                  }`}
                >
                  {article.title}
                </h2>

                {/* Summary snippet */}
                {article.summary && (
                  <p className="mt-1.5 text-[12.5px] leading-[1.55] text-[#71717A] dark:text-[#8E8E8A] line-clamp-2">
                    {article.summary}
                  </p>
                )}
              </button>
            );
          })
        )}
      </div>
    </section>
  );
}
