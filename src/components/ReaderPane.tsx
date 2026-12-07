import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Circle,
  CircleCheck,
  CloudDownload,
  CloudOff,
  ExternalLink,
  FileText,
  Loader2,
  Maximize2,
  Minimize2,
  Star,
  Type,
} from 'lucide-react';
import { formatFullDate } from '../lib/date';
import type { Article, ReaderFontFamily, ReaderFontSize } from '../types/rss';
import { MarkdownContent } from './MarkdownContent';

interface ReaderPaneProps {
  article: Article | null;
  fontFamily: ReaderFontFamily;
  fontSize: ReaderFontSize;
  focusMode: boolean;
  isOnline: boolean;
  isFetchingFullText: boolean;
  fullTextError: string | null;
  hasPrev: boolean;
  hasNext: boolean;
  onBackMobile: () => void;
  onToggleFocusMode: () => void;
  onToggleRead: (articleId: string) => void;
  onToggleStar: (articleId: string) => void;
  onToggleOfflineSave: (articleId: string) => void;
  onFetchFullText: (article: Article) => void;
  onChangeFontFamily: (family: ReaderFontFamily) => void;
  onChangeFontSize: (size: ReaderFontSize) => void;
  onNavigatePrev: () => void;
  onNavigateNext: () => void;
}

function getSafeExternalLink(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      parsed.hostname !== 'moyue.local'
    ) {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function ReaderPane({
  article,
  fontFamily,
  fontSize,
  focusMode,
  isOnline,
  isFetchingFullText,
  fullTextError,
  hasPrev,
  hasNext,
  onBackMobile,
  onToggleFocusMode,
  onToggleRead,
  onToggleStar,
  onToggleOfflineSave,
  onFetchFullText,
  onChangeFontFamily,
  onChangeFontSize,
  onNavigatePrev,
  onNavigateNext,
}: ReaderPaneProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [readProgress, setReadProgress] = useState(0);
  const [showTypographyMenu, setShowTypographyMenu] = useState(false);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (el) {
      el.scrollTop = 0;
    }
    setReadProgress(0);
    setShowTypographyMenu(false);
  }, [article?.id]);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const maxScroll = el.scrollHeight - el.clientHeight;
    if (maxScroll <= 10) {
      setReadProgress(0);
      return;
    }
    const ratio = Math.min(100, Math.max(0, (el.scrollTop / maxScroll) * 100));
    setReadProgress(ratio);
  };

  if (!article) {
    return (
      <main className="flex h-full flex-1 flex-col items-center justify-center bg-[#FAF9F6] dark:bg-[#111214] px-8 text-center">
        <BookOpen className="h-9 w-9 text-[#D4D0C7] dark:text-[#2E3036]" strokeWidth={1.5} />
        <p className="mt-4 font-serif text-[18px] font-medium text-[#3F3F46] dark:text-[#C4C4BE]">
          选择一篇文章开始阅读
        </p>
        <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-[#71717A] dark:text-[#8E8E8A]">
          点击左侧列表中的任意文章，即可在无干扰的排版画布中阅读 Markdown 与 RSS 正文。
        </p>
      </main>
    );
  }

  const externalUrl = getSafeExternalLink(article.link);

  return (
    <main className="relative flex h-full flex-1 flex-col bg-[#FAF9F6] dark:bg-[#111214] min-w-0">
      {/* Subtle 2px reading depth bar */}
      <div className="h-[2px] w-full bg-transparent shrink-0">
        <div
          className="h-full bg-[#0F4C81] dark:bg-[#7AB3E6] transition-transform duration-150 origin-left"
          style={{ transform: `scaleX(${readProgress / 100})` }}
        />
      </div>

      {/* Reader Action Toolbar */}
      <header className="flex items-center justify-between gap-3 px-4 sm:px-6 py-2.5 border-b border-[#E6E3DC] dark:border-[#24262B] shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={onBackMobile}
            aria-label="返回文章列表"
            className="md:hidden inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-[13px] text-[#52525B] dark:text-[#A1A1AA] hover:bg-[#EFECE5] dark:hover:bg-[#1E2025] cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>列表</span>
          </button>

          <button
            type="button"
            onClick={onToggleFocusMode}
            title={focusMode ? '退出专注模式' : '专注阅读模式'}
            aria-label={focusMode ? '退出专注模式' : '进入专注阅读模式'}
            className="hidden md:inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[12.5px] text-[#52525B] dark:text-[#A1A1AA] hover:bg-[#EFECE5] dark:hover:bg-[#1E2025] hover:text-[#18181B] dark:hover:text-[#F4F4F1] transition-colors whitespace-nowrap cursor-pointer"
          >
            {focusMode ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            <span>{focusMode ? '显示侧栏' : '专注'}</span>
          </button>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {/* Mark Read / Unread */}
          <button
            type="button"
            onClick={() => onToggleRead(article.id)}
            title={article.isRead ? '标为未读' : '标为已读'}
            aria-label={article.isRead ? '标为未读' : '标为已读'}
            className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[12.5px] text-[#52525B] dark:text-[#A1A1AA] hover:bg-[#EFECE5] dark:hover:bg-[#1E2025] hover:text-[#18181B] dark:hover:text-[#F4F4F1] transition-colors whitespace-nowrap cursor-pointer"
          >
            {article.isRead ? (
              <CircleCheck className="h-4 w-4 text-[#0F4C81] dark:text-[#7AB3E6]" />
            ) : (
              <Circle className="h-4 w-4" />
            )}
            <span className="hidden sm:inline">{article.isRead ? '已读' : '未读'}</span>
          </button>

          {/* Star */}
          <button
            type="button"
            onClick={() => onToggleStar(article.id)}
            title={article.isStarred ? '取消星标' : '加入星标'}
            aria-label={article.isStarred ? '取消星标' : '加入星标'}
            className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[12.5px] text-[#52525B] dark:text-[#A1A1AA] hover:bg-[#EFECE5] dark:hover:bg-[#1E2025] hover:text-[#18181B] dark:hover:text-[#F4F4F1] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Star
              className={`h-4 w-4 ${
                article.isStarred ? 'fill-[#D97706] text-[#D97706]' : ''
              }`}
            />
            <span className="hidden sm:inline">{article.isStarred ? '已星标' : '星标'}</span>
          </button>

          {/* Offline Save Toggle */}
          <button
            type="button"
            onClick={() => onToggleOfflineSave(article.id)}
            title={article.isOfflineSaved ? '移出离线阅读库' : '保存到本地离线阅读'}
            aria-label={article.isOfflineSaved ? '移出离线阅读库' : '保存到本地离线阅读'}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[12.5px] transition-colors whitespace-nowrap cursor-pointer ${
              article.isOfflineSaved
                ? 'bg-[#0F4C81]/10 dark:bg-[#7AB3E6]/15 text-[#0F4C81] dark:text-[#7AB3E6] font-medium'
                : 'text-[#52525B] dark:text-[#A1A1AA] hover:bg-[#EFECE5] dark:hover:bg-[#1E2025] hover:text-[#18181B] dark:hover:text-[#F4F4F1]'
            }`}
          >
            {article.isOfflineSaved ? (
              <Check className="h-4 w-4" />
            ) : (
              <CloudDownload className="h-4 w-4" />
            )}
            <span>{article.isOfflineSaved ? '已离线保存' : '离线保存'}</span>
          </button>

          {/* Fetch Full Readable Text */}
          {externalUrl && (
            <button
              type="button"
              onClick={() => onFetchFullText(article)}
              disabled={isFetchingFullText || !isOnline}
              title={
                !isOnline
                  ? '离线状态下无法抓取原文'
                  : '从原网页提取完整 Markdown 正文并自动离线保存'
              }
              className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[12.5px] text-[#52525B] dark:text-[#A1A1AA] hover:bg-[#EFECE5] dark:hover:bg-[#1E2025] hover:text-[#18181B] dark:hover:text-[#F4F4F1] disabled:opacity-40 transition-colors whitespace-nowrap cursor-pointer"
            >
              {isFetchingFullText ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FileText className="h-4 w-4" />
              )}
              <span className="hidden lg:inline">
                {article.fullTextFetched ? '更新全文' : '抓取全文'}
              </span>
            </button>
          )}

          {/* Typography Controls Popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowTypographyMenu((v) => !v)}
              title="排版设置"
              aria-label="排版设置"
              aria-expanded={showTypographyMenu}
              className={`rounded-md p-1.5 transition-colors cursor-pointer ${
                showTypographyMenu
                  ? 'bg-[#EFECE5] dark:bg-[#1E2025] text-[#18181B] dark:text-[#F4F4F1]'
                  : 'text-[#52525B] dark:text-[#A1A1AA] hover:bg-[#EFECE5] dark:hover:bg-[#1E2025] hover:text-[#18181B] dark:hover:text-[#F4F4F1]'
              }`}
            >
              <Type className="h-4 w-4" />
            </button>

            {showTypographyMenu && (
              <div className="absolute right-0 top-10 z-30 w-56 rounded-lg border border-[#E6E3DC] dark:border-[#2C2E34] bg-[#FAF9F6] dark:bg-[#18191C] p-3.5 shadow-lg space-y-3.5">
                <div className="space-y-1.5">
                  <span className="block text-[11.5px] font-medium text-[#71717A] dark:text-[#8E8E8A]">
                    正文字体
                  </span>
                  <div className="grid grid-cols-2 gap-1 rounded-md bg-[#F0EDE6] dark:bg-[#111214] p-0.5">
                    <button
                      type="button"
                      onClick={() => onChangeFontFamily('serif')}
                      className={`rounded py-1.5 font-serif text-[12.5px] transition-colors cursor-pointer ${
                        fontFamily === 'serif'
                          ? 'bg-[#FAF9F6] dark:bg-[#24262B] font-medium text-[#18181B] dark:text-[#F4F4F1] shadow-xs'
                          : 'text-[#71717A] dark:text-[#8E8E8A]'
                      }`}
                    >
                      衬线体
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeFontFamily('sans')}
                      className={`rounded py-1.5 font-sans text-[12.5px] transition-colors cursor-pointer ${
                        fontFamily === 'sans'
                          ? 'bg-[#FAF9F6] dark:bg-[#24262B] font-medium text-[#18181B] dark:text-[#F4F4F1] shadow-xs'
                          : 'text-[#71717A] dark:text-[#8E8E8A]'
                      }`}
                    >
                      无衬线
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="block text-[11.5px] font-medium text-[#71717A] dark:text-[#8E8E8A]">
                    字号大小
                  </span>
                  <div className="grid grid-cols-3 gap-1 rounded-md bg-[#F0EDE6] dark:bg-[#111214] p-0.5">
                    {(
                      [
                        { id: 'sm', label: '小' },
                        { id: 'base', label: '标准' },
                        { id: 'lg', label: '大' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onChangeFontSize(opt.id)}
                        className={`rounded py-1 text-[12.5px] transition-colors cursor-pointer ${
                          fontSize === opt.id
                            ? 'bg-[#FAF9F6] dark:bg-[#24262B] font-medium text-[#18181B] dark:text-[#F4F4F1] shadow-xs'
                            : 'text-[#71717A] dark:text-[#8E8E8A]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Open Original External Link */}
          {externalUrl && (
            <a
              href={externalUrl}
              target="_blank"
              rel="noopener noreferrer"
              title="访问原文网页"
              aria-label="访问原文网页"
              className="rounded-md p-1.5 text-[#52525B] dark:text-[#A1A1AA] hover:bg-[#EFECE5] dark:hover:bg-[#1E2025] hover:text-[#18181B] dark:hover:text-[#F4F4F1] transition-colors"
            >
              <ExternalLink className="h-4 w-4" />
            </a>
          )}
        </div>
      </header>

      {/* Scrollable Article Canvas */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        onClick={() => {
          if (showTypographyMenu) setShowTypographyMenu(false);
        }}
        className="flex-1 overflow-y-auto px-5 sm:px-10 py-8 sm:py-12"
      >
        <article className="mx-auto max-w-[68ch]">
          {/* Unboxed Editorial Metadata Header */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-[#71717A] dark:text-[#8E8E8A]">
            <span className="font-medium text-[#3F3F46] dark:text-[#C4C4BE]">
              {article.feedTitle}
            </span>
            {article.author && (
              <>
                <span aria-hidden="true">·</span>
                <span>{article.author}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <time dateTime={article.publishedAt} className="font-mono text-[12px] tabular-nums">
              {formatFullDate(article.publishedAt)}
            </time>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">约 {article.readingTimeMinutes} 分钟阅读</span>
            {article.isOfflineSaved && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#0F4C81] dark:text-[#7AB3E6]">已本地离线归档</span>
              </>
            )}
          </div>

          {/* Editorial Headline */}
          <h1
            className={`mt-3 text-[26px] sm:text-[32px] font-semibold leading-[1.3] tracking-[-0.015em] text-[#18181B] dark:text-[#F4F4F1] [text-wrap:balance] ${
              fontFamily === 'serif' ? 'font-serif' : 'font-sans'
            }`}
          >
            {article.title}
          </h1>

          {/* Error Notice if full-text fetch failed */}
          {fullTextError && (
            <div className="mt-4 flex items-center gap-2 rounded-md border border-[#DC2626]/30 bg-[#DC2626]/5 px-3.5 py-2.5 text-[12.5px] text-[#DC2626] dark:text-[#F87171]">
              <CloudOff className="h-4 w-4 shrink-0" />
              <span>{fullTextError}</span>
            </div>
          )}

          {/* Hairline Divider */}
          <hr className="my-7 border-0 border-t border-[#E6E3DC] dark:border-[#24262B]" />

          {/* Markdown Body */}
          {article.contentMarkdown ? (
            <MarkdownContent
              content={article.contentMarkdown}
              fontFamily={fontFamily}
              fontSize={fontSize}
            />
          ) : (
            <p className="text-[15px] leading-relaxed text-[#71717A] dark:text-[#8E8E8A]">
              该订阅源未提供文章正文。{externalUrl ? '你可以点击上方「抓取全文」或访问原文链接查看完整内容。' : ''}
            </p>
          )}

          {/* Clean Article Footer & Prev/Next Controls */}
          <footer className="mt-14 pt-6 border-t border-[#E6E3DC] dark:border-[#24262B] flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onNavigatePrev}
                disabled={!hasPrev}
                className="inline-flex items-center gap-1 rounded-md border border-[#E6E3DC] dark:border-[#27282C] px-3 py-1.5 text-[12.5px] text-[#3F3F46] dark:text-[#C4C4BE] hover:bg-[#EFECE5] dark:hover:bg-[#1E2025] disabled:opacity-35 transition-colors whitespace-nowrap cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>上一篇</span>
              </button>
              <button
                type="button"
                onClick={onNavigateNext}
                disabled={!hasNext}
                className="inline-flex items-center gap-1 rounded-md border border-[#E6E3DC] dark:border-[#27282C] px-3 py-1.5 text-[12.5px] text-[#3F3F46] dark:text-[#C4C4BE] hover:bg-[#EFECE5] dark:hover:bg-[#1E2025] disabled:opacity-35 transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>下一篇</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {externalUrl && (
              <a
                href={externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[12.5px] text-[#0F4C81] dark:text-[#7AB3E6] hover:underline whitespace-nowrap"
              >
                <span>在原站阅读完整页面</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </footer>
        </article>
      </div>
    </main>
  );
}
