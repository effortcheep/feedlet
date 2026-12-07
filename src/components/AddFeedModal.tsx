import React, { useState } from 'react';
import { Loader2, Plus, X } from 'lucide-react';
import type { Category } from '../types/rss';

interface AddFeedModalProps {
  categories: Category[];
  onClose: () => void;
  onSubscribeUrl: (url: string, categoryId: string | null) => Promise<void>;
}

export function AddFeedModal({
  categories,
  onClose,
  onSubscribeUrl,
}: AddFeedModalProps) {
  const [urlInput, setUrlInput] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(categories[0]?.id ?? '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubscribeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = urlInput.trim();
    if (!trimmed) {
      setErrorMessage('请输入 RSS、Atom 或博客主页链接');
      return;
    }
    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      await onSubscribeUrl(trimmed, selectedCategoryId || null);
      onClose();
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : '订阅失败，请确认链接有效');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="添加 RSS 订阅"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl border border-[#E6E3DC] dark:border-[#2C2E34] bg-[#FAF9F6] dark:bg-[#16171A] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E6E3DC] dark:border-[#24262B]">
          <h2 className="text-[15px] font-semibold text-[#18181B] dark:text-[#F4F4F1]">
            添加 RSS 订阅
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭窗口"
            className="rounded-md p-1.5 text-[#71717A] hover:bg-[#EFECE5] dark:hover:bg-[#23252A] hover:text-[#18181B] dark:hover:text-[#F4F4F1] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubscribeSubmit} className="p-5 space-y-4">
          {errorMessage && (
            <div className="rounded-md border border-[#DC2626]/30 bg-[#DC2626]/5 px-3.5 py-2.5 text-[12.5px] text-[#DC2626] dark:text-[#F87171]">
              {errorMessage}
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="rss-url-input"
              className="block text-[12.5px] font-medium text-[#3F3F46] dark:text-[#C4C4BE]"
            >
              RSS 订阅链接
            </label>
            <input
              id="rss-url-input"
              type="url"
              required
              autoFocus
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://example.com/feed.xml"
              className="w-full rounded-md border border-[#D4D0C7] dark:border-[#32343B] bg-[#FFFFFF] dark:bg-[#111214] px-3 py-2 text-[13.5px] text-[#18181B] dark:text-[#F4F4F1] placeholder:text-[#A1A1AA] focus:border-[#0F4C81] dark:focus:border-[#7AB3E6] focus:outline-none"
            />
            <p className="text-[11.5px] text-[#71717A] dark:text-[#8E8E8A]">
              支持 RSS 2.0、Atom、JSON Feed，或直接粘贴博客主页地址自动探测。
            </p>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="rss-category-select"
              className="block text-[12.5px] font-medium text-[#3F3F46] dark:text-[#C4C4BE]"
            >
              归入分类
            </label>
            <select
              id="rss-category-select"
              value={selectedCategoryId}
              onChange={(e) => setSelectedCategoryId(e.target.value)}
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

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md px-3.5 py-2 text-[13px] text-[#52525B] dark:text-[#A1A1AA] hover:bg-[#EFECE5] dark:hover:bg-[#23252A] transition-colors whitespace-nowrap cursor-pointer"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#18181B] dark:bg-[#F4F4F1] px-4 py-2 text-[13px] font-medium text-[#FAF9F6] dark:text-[#111214] hover:bg-[#27272A] dark:hover:bg-[#E4E4E0] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>正在解析…</span>
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  <span>添加订阅</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
