import dns from 'node:dns/promises';
import net from 'node:net';
import { XMLParser } from 'fast-xml-parser';
import TurndownService from 'turndown';

export interface ParsedFeedArticle {
  guid: string;
  title: string;
  link: string;
  author: string;
  publishedAt: string;
  summary: string;
  contentMarkdown: string;
  coverImage?: string;
  readingTimeMinutes: number;
}

export interface ParsedFeedResponse {
  feed: {
    title: string;
    description: string;
    siteUrl: string;
    feedUrl: string;
  };
  articles: ParsedFeedArticle[];
}

const MAX_REDIRECTS = 4;
const MAX_BODY_BYTES = 5 * 1024 * 1024; // 5 MB
const FETCH_TIMEOUT_MS = 12_000;
const USER_AGENT = 'MoyueRSSReader/1.0 (+https://moyue.local)';

function isBlockedIPv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a >= 224) return true; // Multicast & reserved
  return false;
}

function isBlockedIPv6(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (normalized === '::1' || normalized === '::') return true;
  if (normalized.startsWith('fe80:') || normalized.startsWith('fe9') || normalized.startsWith('fea') || normalized.startsWith('feb')) {
    return true; // fe80::/10 link-local
  }
  if (normalized.startsWith('fc') || normalized.startsWith('fd')) {
    return true; // fc00::/7 unique local
  }
  if (normalized.startsWith('ff')) {
    return true; // multicast
  }
  // IPv4-mapped IPv6 addresses like ::ffff:127.0.0.1
  const v4Mapped = normalized.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (v4Mapped) {
    return isBlockedIPv4(v4Mapped[1]);
  }
  return false;
}

function isBlockedIp(address: string): boolean {
  const ipType = net.isIP(address);
  if (ipType === 4) return isBlockedIPv4(address);
  if (ipType === 6) return isBlockedIPv6(address);
  return true;
}

export async function validatePublicUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('链接格式无效，请输入完整的 http:// 或 https:// 地址');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('仅支持 http 或 https 协议的订阅地址');
  }

  if (parsed.username || parsed.password) {
    throw new Error('不支持包含认证信息的链接');
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === 'metadata.google.internal'
  ) {
    throw new Error('不允许访问本地或内网地址');
  }

  if (net.isIP(host)) {
    if (isBlockedIp(host)) {
      throw new Error('不允许访问受限或内网 IP 地址');
    }
    return parsed;
  }

  let records: Array<{ address: string; family: number }>;
  try {
    records = await dns.lookup(host, { all: true });
  } catch {
    throw new Error(`无法解析域名：${host}`);
  }

  if (!records || records.length === 0) {
    throw new Error(`域名未返回有效地址：${host}`);
  }

  for (const record of records) {
    if (isBlockedIp(record.address)) {
      throw new Error('目标地址解析到了受限或内网 IP，已阻止请求');
    }
  }

  return parsed;
}

async function readLimitedText(response: Response): Promise<string> {
  const contentLength = response.headers.get('content-length');
  if (contentLength && Number(contentLength) > MAX_BODY_BYTES) {
    throw new Error('返回内容超过 5MB 大小限制');
  }

  const reader = response.body?.getReader();
  if (!reader) {
    return await response.text();
  }

  const chunks: Uint8Array[] = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      total += value.byteLength;
      if (total > MAX_BODY_BYTES) {
        reader.cancel().catch(() => {});
        throw new Error('返回内容超过 5MB 大小限制');
      }
      chunks.push(value);
    }
  }

  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return new TextDecoder('utf-8', { fatal: false }).decode(merged);
}

async function safeFetchText(
  rawUrl: string,
  accept: string
): Promise<{ text: string; finalUrl: string; contentType: string }> {
  let currentUrl = await validatePublicUrl(rawUrl);

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    let response: Response;
    try {
      response = await fetch(currentUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': USER_AGENT,
          Accept: accept,
          'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        },
      });
    } catch (err: unknown) {
      clearTimeout(timer);
      if (err instanceof Error && err.name === 'AbortError') {
        throw new Error('请求超时，请检查订阅源链接是否可访问');
      }
      throw new Error('网络请求失败，无法连接到该订阅源');
    } finally {
      clearTimeout(timer);
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) {
        throw new Error('订阅源返回了无效的重定向');
      }
      if (hop === MAX_REDIRECTS) {
        throw new Error('重定向次数过多');
      }
      const nextUrl = new URL(location, currentUrl).toString();
      currentUrl = await validatePublicUrl(nextUrl);
      continue;
    }

    if (!response.ok) {
      throw new Error(`订阅源返回错误状态 (${response.status})`);
    }

    const text = await readLimitedText(response);
    return {
      text,
      finalUrl: currentUrl.toString(),
      contentType: response.headers.get('content-type') || '',
    };
  }

  throw new Error('请求失败');
}

function sanitizeHref(raw: string | undefined, baseUrl: string): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const resolved = new URL(trimmed, baseUrl);
    if (resolved.protocol === 'http:' || resolved.protocol === 'https:' || resolved.protocol === 'mailto:') {
      return resolved.toString();
    }
    return '';
  } catch {
    return '';
  }
}

function stripDangerousHtml(html: string): string {
  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
    .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
    .replace(/<object\b[^<]*(?:(?!<\/object>)<[^<]*)*<\/object>/gi, '')
    .replace(/<svg\b[^<]*(?:(?!<\/svg>)<[^<]*)*<\/svg>/gi, '')
    .replace(/<embed\b[^>]*>/gi, '')
    .replace(/<noscript\b[^<]*(?:(?!<\/noscript>)<[^<]*)*<\/noscript>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
}

function looksLikeHtml(text: string): boolean {
  return /<(?:p|div|br|h[1-6]|ul|ol|li|a|img|blockquote|pre|code|table|section|article|strong|em|b|i)\b[^>]*>/i.test(
    text
  );
}

function createTurndown(baseUrl: string): TurndownService {
  const td = new TurndownService({
    headingStyle: 'atx',
    codeBlockStyle: 'fenced',
    bulletListMarker: '-',
    emDelimiter: '*',
    hr: '---',
  });

  td.remove(['script', 'style', 'iframe', 'object', 'embed', 'form', 'button', 'input']);

  td.addRule('safeLinks', {
    filter: 'a',
    replacement(content, node) {
      const el = node as unknown as { getAttribute?: (name: string) => string | null };
      const href = sanitizeHref(el.getAttribute?.('href') ?? undefined, baseUrl);
      const label = content.trim();
      if (!label) return '';
      if (!href) return label;
      return `[${label}](${href})`;
    },
  });

  td.addRule('safeImages', {
    filter: 'img',
    replacement(_content, node) {
      const el = node as unknown as { getAttribute?: (name: string) => string | null };
      const src = sanitizeHref(
        el.getAttribute?.('src') ?? el.getAttribute?.('data-src') ?? undefined,
        baseUrl
      );
      if (!src) return '';
      const alt = (el.getAttribute?.('alt') ?? '').replace(/[\r\n]+/g, ' ').trim();
      return `\n\n![${alt}](${src})\n\n`;
    },
  });

  td.addRule('preCodeBlock', {
    filter(node) {
      return (
        node.nodeName === 'PRE' &&
        node.firstChild !== null &&
        node.firstChild.nodeName === 'CODE'
      );
    },
    replacement(_content, node) {
      const codeNode = node.firstChild as unknown as {
        textContent?: string;
        getAttribute?: (name: string) => string | null;
      };
      const cls = codeNode.getAttribute?.('class') ?? '';
      const langMatch = cls.match(/language-([a-z0-9_+-]+)/i);
      const lang = langMatch ? langMatch[1] : '';
      const code = (codeNode.textContent ?? '').replace(/\n$/, '');
      return `\n\n\`\`\`${lang}\n${code}\n\`\`\`\n\n`;
    },
  });

  return td;
}

function htmlOrMarkdownToMarkdown(raw: string, baseUrl: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';

  if (!looksLikeHtml(trimmed)) {
    // Already plain text or Markdown; decode common XML entities if present
    return trimmed
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'");
  }

  const cleaned = stripDangerousHtml(trimmed);
  const td = createTurndown(baseUrl);
  return td
    .turndown(cleaned)
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function extractPlainSummary(markdown: string, maxLength = 150): string {
  const plain = markdown
    .replace(/!\[[^\]]*\]\([^)]+\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^>\s?/gm, '')
    .replace(/[*_~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (plain.length <= maxLength) return plain;
  return `${plain.slice(0, maxLength).trim()}…`;
}

function estimateReadingMinutes(markdown: string): number {
  const plain = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]+\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
  const cjkChars = (plain.match(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/g) || []).length;
  const latinWords = (plain.replace(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/g, ' ').match(/[a-zA-Z0-9]+/g) || []).length;
  const minutes = Math.ceil(cjkChars / 320 + latinWords / 220);
  return Math.max(1, minutes);
}

function extractFirstImage(rawHtmlOrMd: string, baseUrl: string): string | undefined {
  const imgTag = rawHtmlOrMd.match(/<img[^>]+(?:src|data-src)=["']([^"']+)["']/i);
  if (imgTag?.[1]) {
    const safe = sanitizeHref(imgTag[1], baseUrl);
    if (safe) return safe;
  }
  const mdImg = rawHtmlOrMd.match(/!\[[^\]]*\]\(([^)\s]+)\)/);
  if (mdImg?.[1]) {
    const safe = sanitizeHref(mdImg[1], baseUrl);
    if (safe) return safe;
  }
  return undefined;
}

function extractText(val: unknown): string {
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'number') return String(val);
  if (val && typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    if (typeof obj['#text'] === 'string') return obj['#text'].trim();
    if (typeof obj['__cdata'] === 'string') return obj['__cdata'].trim();
  }
  return '';
}

function toArray<T>(val: T | T[] | undefined | null): T[] {
  if (!val) return [];
  return Array.isArray(val) ? val : [val];
}

function extractAtomLink(links: unknown, baseUrl: string): string {
  const arr = toArray(links as Record<string, unknown> | Array<Record<string, unknown>>);
  for (const item of arr) {
    if (typeof item === 'string') {
      const safe = sanitizeHref(item, baseUrl);
      if (safe) return safe;
    } else if (item && typeof item === 'object') {
      const rel = String(item['@_rel'] || 'alternate');
      const href = String(item['@_href'] || '');
      if (rel === 'alternate' && href) {
        const safe = sanitizeHref(href, baseUrl);
        if (safe) return safe;
      }
    }
  }
  for (const item of arr) {
    if (item && typeof item === 'object' && item['@_href']) {
      const safe = sanitizeHref(String(item['@_href']), baseUrl);
      if (safe) return safe;
    }
  }
  return '';
}

function normalizeDate(raw: string): string {
  if (!raw) return new Date().toISOString();
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    return new Date().toISOString();
  }
  return parsed.toISOString();
}

function discoverFeedUrlFromHtml(html: string, baseUrl: string): string | null {
  const linkRegex = /<link\b[^>]*>/gi;
  let match: RegExpExecArray | null;
  while ((match = linkRegex.exec(html)) !== null) {
    const tag = match[0];
    const relMatch = tag.match(/\brel=["']([^"']+)["']/i);
    const typeMatch = tag.match(/\btype=["']([^"']+)["']/i);
    const hrefMatch = tag.match(/\bhref=["']([^"']+)["']/i);

    if (!relMatch || !typeMatch || !hrefMatch) continue;
    const rel = relMatch[1].toLowerCase();
    const type = typeMatch[1].toLowerCase();
    if (
      rel.includes('alternate') &&
      (type.includes('rss') || type.includes('atom') || type.includes('feed+json') || type.includes('xml'))
    ) {
      const safe = sanitizeHref(hrefMatch[1], baseUrl);
      if (safe) return safe;
    }
  }
  return null;
}

function parseJsonFeed(rawText: string, feedUrl: string): ParsedFeedResponse | null {
  try {
    const data = JSON.parse(rawText) as Record<string, unknown>;
    if (!data || !Array.isArray(data.items)) return null;

    const siteUrl = sanitizeHref(String(data.home_page_url || ''), feedUrl) || feedUrl;
    const title = String(data.title || new URL(feedUrl).hostname).trim();
    const description = String(data.description || '').trim();

    const articles: ParsedFeedArticle[] = (data.items as Array<Record<string, unknown>>)
      .slice(0, 60)
      .map((item, idx) => {
        const link = sanitizeHref(String(item.url || item.external_url || ''), siteUrl) || siteUrl;
        const rawBody =
          String(item.content_markdown || '') ||
          String(item.content_html || '') ||
          String(item.content_text || '') ||
          String(item.summary || '');
        const contentMarkdown = item.content_markdown
          ? String(item.content_markdown).trim()
          : htmlOrMarkdownToMarkdown(rawBody, link);
        const authorObj = Array.isArray(item.authors) ? (item.authors[0] as Record<string, unknown>) : undefined;
        const author = String(
          authorObj?.name ||
            (item.author as Record<string, unknown> | undefined)?.name ||
            ''
        ).trim();
        const coverImage =
          sanitizeHref(String(item.image || item.banner_image || ''), link) ||
          extractFirstImage(rawBody, link);

        return {
          guid: String(item.id || link || `${feedUrl}#${idx}`),
          title: String(item.title || '无标题文章').trim(),
          link,
          author,
          publishedAt: normalizeDate(String(item.date_published || item.date_modified || '')),
          summary: extractPlainSummary(String(item.summary || contentMarkdown)),
          contentMarkdown: contentMarkdown || String(item.summary || ''),
          coverImage: coverImage || undefined,
          readingTimeMinutes: estimateReadingMinutes(contentMarkdown || String(item.summary || '')),
        };
      });

    return {
      feed: { title, description, siteUrl, feedUrl },
      articles,
    };
  } catch {
    return null;
  }
}

function parseXmlFeed(xmlText: string, feedUrl: string): ParsedFeedResponse | null {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
    trimValues: true,
    parseTagValue: false,
    cdataPropName: '__cdata',
  });

  let doc: Record<string, unknown>;
  try {
    doc = parser.parse(xmlText) as Record<string, unknown>;
  } catch {
    return null;
  }

  // RSS 2.0 or RDF/RSS 1.0
  const rss = doc.rss as Record<string, unknown> | undefined;
  const rdf = doc['rdf:RDF'] as Record<string, unknown> | undefined;
  const channel = (rss?.channel || rdf?.channel) as Record<string, unknown> | undefined;

  if (channel) {
    const siteUrl = sanitizeHref(extractText(channel.link), feedUrl) || feedUrl;
    const title = extractText(channel.title) || new URL(feedUrl).hostname;
    const description = extractText(channel.description);
    const rawItems = toArray(
      (channel.item || rdf?.item) as Record<string, unknown> | Array<Record<string, unknown>>
    );

    const articles: ParsedFeedArticle[] = rawItems.slice(0, 60).map((item, idx) => {
      const link = sanitizeHref(extractText(item.link), siteUrl) || siteUrl;
      const rawContent =
        extractText(item['content:encoded']) ||
        extractText(item.content) ||
        extractText(item.description) ||
        extractText(item.summary);
      const contentMarkdown = htmlOrMarkdownToMarkdown(rawContent, link);
      const rawDesc = extractText(item.description);
      const summarySource = rawDesc ? htmlOrMarkdownToMarkdown(rawDesc, link) : contentMarkdown;
      const author =
        extractText(item['dc:creator']) ||
        extractText(item.author) ||
        extractText((item.author as Record<string, unknown> | undefined)?.name);

      const enclosure = item.enclosure as Record<string, unknown> | undefined;
      const mediaContent = item['media:content'] as Record<string, unknown> | undefined;
      const enclosureUrl =
        enclosure && String(enclosure['@_type'] || '').startsWith('image/')
          ? sanitizeHref(String(enclosure['@_url'] || ''), link)
          : '';
      const mediaUrl =
        mediaContent && String(mediaContent['@_url'] || '')
          ? sanitizeHref(String(mediaContent['@_url'] || ''), link)
          : '';

      const coverImage = enclosureUrl || mediaUrl || extractFirstImage(rawContent, link);

      return {
        guid: extractText(item.guid) || link || `${feedUrl}#${idx}`,
        title: extractText(item.title) || '无标题文章',
        link,
        author,
        publishedAt: normalizeDate(
          extractText(item.pubDate) || extractText(item['dc:date']) || extractText(item.published)
        ),
        summary: extractPlainSummary(summarySource),
        contentMarkdown: contentMarkdown || summarySource,
        coverImage: coverImage || undefined,
        readingTimeMinutes: estimateReadingMinutes(contentMarkdown || summarySource),
      };
    });

    return {
      feed: { title, description, siteUrl, feedUrl },
      articles,
    };
  }

  // Atom 1.0
  const atomFeed = doc.feed as Record<string, unknown> | undefined;
  if (atomFeed) {
    const siteUrl = extractAtomLink(atomFeed.link, feedUrl) || feedUrl;
    const title = extractText(atomFeed.title) || new URL(feedUrl).hostname;
    const description = extractText(atomFeed.subtitle) || extractText(atomFeed.tagline);
    const entries = toArray(
      atomFeed.entry as Record<string, unknown> | Array<Record<string, unknown>>
    );

    const articles: ParsedFeedArticle[] = entries.slice(0, 60).map((entry, idx) => {
      const link = extractAtomLink(entry.link, siteUrl) || siteUrl;
      const rawContent = extractText(entry.content) || extractText(entry.summary);
      const contentMarkdown = htmlOrMarkdownToMarkdown(rawContent, link);
      const rawSummary = extractText(entry.summary);
      const summarySource = rawSummary ? htmlOrMarkdownToMarkdown(rawSummary, link) : contentMarkdown;
      const authorField = entry.author as Record<string, unknown> | Array<Record<string, unknown>> | undefined;
      const firstAuthor = Array.isArray(authorField) ? authorField[0] : authorField;
      const author = extractText(firstAuthor?.name) || extractText(firstAuthor);
      const coverImage = extractFirstImage(rawContent, link);

      return {
        guid: extractText(entry.id) || link || `${feedUrl}#${idx}`,
        title: extractText(entry.title) || '无标题文章',
        link,
        author,
        publishedAt: normalizeDate(
          extractText(entry.published) || extractText(entry.updated)
        ),
        summary: extractPlainSummary(summarySource),
        contentMarkdown: contentMarkdown || summarySource,
        coverImage: coverImage || undefined,
        readingTimeMinutes: estimateReadingMinutes(contentMarkdown || summarySource),
      };
    });

    return {
      feed: { title, description, siteUrl, feedUrl },
      articles,
    };
  }

  return null;
}

export async function fetchAndParseFeed(rawUrl: string): Promise<ParsedFeedResponse> {
  const accept =
    'application/rss+xml, application/atom+xml, application/feed+json, application/xml, text/xml, text/html;q=0.8';
  const { text, finalUrl, contentType } = await safeFetchText(rawUrl, accept);

  const trimmed = text.trim();
  if (contentType.includes('json') || trimmed.startsWith('{')) {
    const parsedJson = parseJsonFeed(trimmed, finalUrl);
    if (parsedJson) return parsedJson;
  }

  const parsedXml = parseXmlFeed(trimmed, finalUrl);
  if (parsedXml) return parsedXml;

  // If HTML page, attempt RSS/Atom link autodiscovery
  if (/<html[\s>]/i.test(trimmed) || /<head[\s>]/i.test(trimmed)) {
    const discoveredUrl = discoverFeedUrlFromHtml(trimmed, finalUrl);
    if (discoveredUrl && discoveredUrl !== finalUrl) {
      const discovered = await safeFetchText(discoveredUrl, accept);
      const dTrimmed = discovered.text.trim();
      if (discovered.contentType.includes('json') || dTrimmed.startsWith('{')) {
        const parsedJson = parseJsonFeed(dTrimmed, discovered.finalUrl);
        if (parsedJson) return parsedJson;
      }
      const parsedDiscoveredXml = parseXmlFeed(dTrimmed, discovered.finalUrl);
      if (parsedDiscoveredXml) return parsedDiscoveredXml;
    }
    throw new Error('该网页未发现有效的 RSS / Atom 订阅链接，请直接输入 XML 订阅地址');
  }

  throw new Error('无法解析该链接的内容，请确认这是一个有效的 RSS、Atom 或 JSON Feed');
}

export async function fetchReadableArticle(rawUrl: string): Promise<{
  title: string;
  contentMarkdown: string;
  readingTimeMinutes: number;
}> {
  const { text, finalUrl } = await safeFetchText(rawUrl, 'text/html, text/markdown, text/plain;q=0.8');

  // If raw Markdown file
  if (!looksLikeHtml(text)) {
    const md = text.trim();
    const firstHeading = md.match(/^#\s+(.+)$/m)?.[1]?.trim() || '';
    return {
      title: firstHeading,
      contentMarkdown: md,
      readingTimeMinutes: estimateReadingMinutes(md),
    };
  }

  const titleMatch = text.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim() : '';

  const cleaned = stripDangerousHtml(text)
    .replace(/<header\b[\s\S]*?<\/header>/gi, '')
    .replace(/<footer\b[\s\S]*?<\/footer>/gi, '')
    .replace(/<nav\b[\s\S]*?<\/nav>/gi, '')
    .replace(/<aside\b[\s\S]*?<\/aside>/gi, '');

  const articleMatch =
    cleaned.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i) ||
    cleaned.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i) ||
    cleaned.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);

  const mainHtml = articleMatch ? articleMatch[1] : cleaned;
  const contentMarkdown = htmlOrMarkdownToMarkdown(mainHtml, finalUrl);

  if (!contentMarkdown || contentMarkdown.length < 40) {
    throw new Error('未能从原网页提取出足够的文章正文');
  }

  return {
    title,
    contentMarkdown,
    readingTimeMinutes: estimateReadingMinutes(contentMarkdown),
  };
}
