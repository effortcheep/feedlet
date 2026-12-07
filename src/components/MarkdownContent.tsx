import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Check, Copy, ImageOff } from 'lucide-react';
import type { ReaderFontFamily, ReaderFontSize } from '../types/rss';

interface MarkdownContentProps {
  content: string;
  fontFamily: ReaderFontFamily;
  fontSize: ReaderFontSize;
}

function isSafeUrl(raw: string | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('#')) return trimmed;
  try {
    const parsed = new URL(trimmed, 'https://example.invalid');
    if (
      parsed.protocol === 'http:' ||
      parsed.protocol === 'https:' ||
      parsed.protocol === 'mailto:'
    ) {
      return trimmed;
    }
    return null;
  } catch {
    return null;
  }
}

function ResilientImage({ src, alt }: { src?: string; alt?: string }) {
  const [failed, setFailed] = useState(false);
  const safeSrc = isSafeUrl(src);

  if (!safeSrc || failed) {
    return (
      <figure className="my-6 flex items-center gap-3 rounded-lg border border-[#E6E3DC] dark:border-[#27282C] bg-[#F3F1EC] dark:bg-[#18191C] px-4 py-3 text-xs text-[#71717A] dark:text-[#8E8E8A]">
        <ImageOff className="h-4 w-4 shrink-0 opacity-70" />
        <span className="truncate">{alt ? `图片暂无法显示（离线或来源受限）：${alt}` : '图片暂无法显示（离线或来源受限）'}</span>
      </figure>
    );
  }

  return (
    <figure className="my-6">
      <img
        src={safeSrc}
        alt={alt || '文章插图'}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full max-h-[540px] object-contain rounded-md border border-[#E6E3DC] dark:border-[#27282C] bg-[#F3F1EC]/50 dark:bg-[#18191C]/50"
      />
      {alt && (
        <figcaption className="mt-2 text-center text-xs text-[#71717A] dark:text-[#8E8E8A]">
          {alt}
        </figcaption>
      )}
    </figure>
  );
}

function CodeBlock({ children }: { children?: React.ReactNode }) {
  const [copied, setCopied] = useState(false);

  const extractCodeText = (node: React.ReactNode): string => {
    if (typeof node === 'string') return node;
    if (typeof node === 'number') return String(node);
    if (Array.isArray(node)) return node.map(extractCodeText).join('');
    if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
      return extractCodeText(node.props.children);
    }
    return '';
  };

  const handleCopy = async () => {
    const text = extractCodeText(children).trimEnd();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable in restricted frames
    }
  };

  return (
    <div className="relative group my-6">
      <button
        type="button"
        onClick={handleCopy}
        aria-label="复制代码"
        className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-md border border-[#E6E3DC] dark:border-[#2E3036] bg-[#FAF9F6] dark:bg-[#1E2025] px-2 py-1 text-[11px] font-sans text-[#52525B] dark:text-[#A1A1AA] opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
      >
        {copied ? (
          <>
            <Check className="h-3 w-3 text-[#16A34A]" />
            <span>已复制</span>
          </>
        ) : (
          <>
            <Copy className="h-3 w-3" />
            <span>复制</span>
          </>
        )}
      </button>
      <pre className="!my-0">{children}</pre>
    </div>
  );
}

const FONT_SIZE_CLASS: Record<ReaderFontSize, string> = {
  sm: 'text-[15px]',
  base: 'text-[16.5px]',
  lg: 'text-[18.5px]',
};

export function MarkdownContent({
  content,
  fontFamily,
  fontSize,
}: MarkdownContentProps) {
  return (
    <div
      className={`reader-prose ${
        fontFamily === 'serif' ? 'font-serif' : 'font-sans'
      } ${FONT_SIZE_CLASS[fontSize]} text-[#27272A] dark:text-[#DCDBD6]`}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children }) => {
            const safeHref = isSafeUrl(href);
            if (!safeHref) {
              return <span>{children}</span>;
            }
            const isExternal = safeHref.startsWith('http://') || safeHref.startsWith('https://');
            return (
              <a
                href={safeHref}
                target={isExternal ? '_blank' : undefined}
                rel={isExternal ? 'noopener noreferrer' : undefined}
              >
                {children}
              </a>
            );
          },
          img: ({ src, alt }) => <ResilientImage src={src} alt={alt} />,
          pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
          table: ({ children }) => (
            <div className="my-6 overflow-x-auto rounded-md border border-[#E6E3DC] dark:border-[#27282C]">
              <table className="!my-0">{children}</table>
            </div>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
