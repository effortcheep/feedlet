import React, { useState } from 'react';
import { CloudDownload, RefreshCw, Trash2, X } from 'lucide-react';
import type { Category, Feed } from '../types/rss';

interface ManageFeedModalProps {
  feed: Feed;
  categories: Category[];
  isRefreshing: boolean;
  onClose: () => void;
  onUpdateFeed: (feedId: string, updates: { title: string; categoryId: string | null }) => void;
  onRefreshFeed: (feedId: string) => void;
  onCacheFeedOffline: (feedId: string) => void;
  onDeleteFeed: (feedId: string) => void;
}

export function ManageFeedModal({
  feed,
  categories,
  isRefreshing,
  onClose,
  onUpdateFeed,
  onRefreshFeed,
  onCacheFeedOffline,
  onDeleteFeed,
}: ManageFeedModalProps) {
  const [title, setTitle] = useState(feed.title);
  const [categoryId, setCategoryId] = useState<string>(feed.categoryId ?? '');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    onUpdateFeed(feed.id, {
      title: trimmed,
      categoryId: categoryId || null,
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="管理订阅源"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl border border-[#E6E3DC] dark:border-[#2C2E34] bg-[#FAF9F6] dark:bg-[#16171A] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E6E3DC] dark:border-[#24262B]">
          <h2 className="text-[15px] font-semibold text-[#18181B] dark:text-[#F4F4F1]">
            管理订阅源
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="rounded-md p-1.5 text-[#71717A] hover:bg-[#EFECE5] dark:hover:bg-[#23252A] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="edit-feed-title"
              className="block text-[12.5px] font-medium text-[#3F3F46] dark:text-[#C4C4BE]"
            >
              订阅名称
            </label>
            <input
              id="edit-feed-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-md border border-[#D4D0C7] dark:border-[#32343B] bg-[#FFFFFF] dark:bg-[#111214] px-3 py-2 text-[13.5px] text-[#18181B] dark:text-[#F4F4F1] focus:border-[#0F4C81] dark:focus:border-[#7AB3E6] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="edit-feed-category"
              className="block text-[12.5px] font-medium text-[#3F3F46] dark:text-[#C4C4BE]"
            >
              所属分类
            </label>
            <select
              id="edit-feed-category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full rounded-md border border-[#D4D0C7] dark:border-[#32343B] bg-[#FFFFFF] dark:bg-[#111214] px-3 py-2 text-[13.5px] text-[#18181B] dark:text-[#F4F4F1] focus:border-[#0F4C81] dark:focus:border-[#7AB3E6] focus:outline-none"
            >
              <option value="">未分类</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <span className="block text-[12px] text-[#71717A] dark:text-[#8E8E8A]">订阅源地址</span>
            <p className="rounded-md bg-[#F3F1EC] dark:bg-[#111214] px-3 py-2 font-mono text-[11.5px] text-[#52525B] dark:text-[#A1A1AA] break-all">
              {feed.url}
            </p>
            {feed.lastError && (
              <p className="text-[12px] text-[#DC2626] dark:text-[#F87171]">
                上次更新失败：{feed.lastError}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            {!feed.url.startsWith('https://moyue.local/') && (
              <button
                type="button"
                disabled={isRefreshing}
                onClick={() => onRefreshFeed(feed.id)}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#D4D0C7] dark:border-[#32343B] px-3 py-1.5 text-[12.5px] text-[#3F3F46] dark:text-[#C4C4BE] hover:bg-[#EFECE5] dark:hover:bg-[#23252A] disabled:opacity-45 cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                <span>立即更新</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onCacheFeedOffline(feed.id);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#D4D0C7] dark:border-[#32343B] px-3 py-1.5 text-[12.5px] text-[#3F3F46] dark:text-[#C4C4BE] hover:bg-[#EFECE5] dark:hover:bg-[#23252A] cursor-pointer whitespace-nowrap"
            >
              <CloudDownload className="h-3.5 w-3.5" />
              <span>该源全部离线缓存</span>
            </button>
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-[#E6E3DC] dark:border-[#24262B]">
            {confirmDelete ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onDeleteFeed(feed.id);
                    onClose();
                  }}
                  className="rounded-md bg-[#DC2626] px-3 py-1.5 text-[12.5px] font-medium text-white hover:bg-[#B91C1C] cursor-pointer whitespace-nowrap"
                >
                  确认退订
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="rounded-md px-2.5 py-1.5 text-[12.5px] text-[#71717A] hover:bg-[#EFECE5] dark:hover:bg-[#23252A] cursor-pointer whitespace-nowrap"
                >
                  取消
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[12.5px] text-[#DC2626] hover:bg-[#DC2626]/10 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>退订该源</span>
              </button>
            )}

            <button
              type="submit"
              className="rounded-md bg-[#18181B] dark:bg-[#F4F4F1] px-4 py-1.5 text-[13px] font-medium text-[#FAF9F6] dark:text-[#111214] hover:bg-[#27272A] dark:hover:bg-[#E4E4E0] transition-colors cursor-pointer whitespace-nowrap"
            >
              保存更改
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
