import type { RecommendedFeed, StoredStateSnapshot } from '../types/rss';

export const RECOMMENDED_FEEDS: RecommendedFeed[] = [
  {
    title: '阮一峰的网络日志',
    url: 'https://www.ruanyifeng.com/blog/atom.xml',
    description: '每周科技爱好者周刊、前端工程与独立思考文章',
    suggestedCategory: '技术工程',
  },
  {
    title: '少数派',
    url: 'https://sspai.com/feed',
    description: '高效工作、品质生活与数字工具深度评测',
    suggestedCategory: '效率与阅读',
  },
  {
    title: 'Overreacted (Dan Abramov)',
    url: 'https://overreacted.io/rss.xml',
    description: '关于 React 底层心智模型与前端工程的深度长文',
    suggestedCategory: '技术工程',
  },
  {
    title: 'Hacker News 精选',
    url: 'https://hnrss.org/frontpage',
    description: '全球开发者社区最受关注的科技、创业与工程讨论',
    suggestedCategory: '技术工程',
  },
  {
    title: 'CSS-Tricks',
    url: 'https://css-tricks.com/feed/',
    description: '现代 Web 排版、CSS 规范与交互设计实践指南',
    suggestedCategory: '设计思辨',
  },
  {
    title: 'Smashing Magazine',
    url: 'https://www.smashingmagazine.com/feed/',
    description: '面向网页设计师与前端开发者的系统设计文章',
    suggestedCategory: '设计思辨',
  },
];

export function createInitialSeedSnapshot(): StoredStateSnapshot {
  const now = new Date();
  const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000).toISOString();
  const fourHoursAgo = new Date(now.getTime() - 4 * 60 * 60 * 1000).toISOString();
  const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();

  return {
    categories: [
      { id: 'cat_tech', name: '技术工程', createdAt: oneDayAgo },
      { id: 'cat_design', name: '设计思辨', createdAt: oneDayAgo },
      { id: 'cat_reading', name: '效率与阅读', createdAt: oneDayAgo },
    ],
    feeds: [
      {
        id: 'feed_ruanyf',
        url: 'https://www.ruanyifeng.com/blog/atom.xml',
        title: '阮一峰的网络日志',
        description: '科技爱好者周刊与 Web 开发笔记',
        siteUrl: 'https://www.ruanyifeng.com/blog/',
        categoryId: 'cat_tech',
        lastFetchedAt: null,
        createdAt: oneDayAgo,
      },
      {
        id: 'feed_sspai',
        url: 'https://sspai.com/feed',
        title: '少数派',
        description: '高效工作，品质生活',
        siteUrl: 'https://sspai.com',
        categoryId: 'cat_reading',
        lastFetchedAt: null,
        createdAt: oneDayAgo,
      },
      {
        id: 'feed_guide',
        url: 'https://moyue.local/guide.xml',
        title: '墨阅使用指南',
        description: '本地离线阅读示例与 Markdown 排版说明',
        siteUrl: 'https://moyue.local',
        categoryId: 'cat_design',
        lastFetchedAt: oneHourAgo,
        createdAt: oneDayAgo,
      },
    ],
    articles: [
      {
        id: 'art_welcome_md',
        feedId: 'feed_guide',
        feedTitle: '墨阅使用指南',
        guid: 'moyue-guide-markdown-offline',
        title: '回到纯粹的阅读：使用 RSS、Markdown 与离线归档构建你的信息流',
        link: 'https://moyue.local/guide',
        author: '墨阅编辑部',
        publishedAt: oneHourAgo,
        summary:
          '无需被算法推荐裹挟。你可以自由订阅任意 RSS / Atom / JSON Feed，按分类整理来源，并将深度长文一键保存到本地离线库。',
        readingTimeMinutes: 3,
        isRead: false,
        isStarred: true,
        isOfflineSaved: true,
        offlineSavedAt: oneHourAgo,
        fullTextFetched: true,
        contentMarkdown: `在信息过载的时代，**RSS** 依然是最克制、最尊重读者注意力的协议之一。你决定看什么、什么时候看，没有不透明的排序算法，也没有无休止的弹窗干扰。

## 快速上手

1. 点击左侧栏底部的 **「添加订阅」**，粘贴任意 RSS / Atom / JSON Feed 地址或博客主页链接，并选择对应分类。
2. 点击列表右上角刷新按钮，即可自动拉取已订阅来源的最新文章。
3. 点击文章顶部的 **「离线保存」**，正文将完整写入浏览器本地 IndexedDB 存储；即使断网或处于飞行模式，依然可以在 **「离线阅读」** 栏目中随时查阅。

> 好的阅读工具应该像一张素净的纸：当你开始阅读时，界面本身会安静地退居幕后。

## 完整的 Markdown 排版支持

许多技术博客与开发者更新日志直接以 Markdown 撰写。墨阅内置完整的 GitHub Flavored Markdown 渲染引擎，清晰呈现代码片段、表格与任务清单：

\`\`\`typescript
interface OfflineArticle {
  id: string;
  title: string;
  contentMarkdown: string;
  savedAt: string;
}

// 将文章正文持久化至本地 IndexedDB，确保断网可用
export async function cacheForOffline(article: OfflineArticle): Promise<void> {
  console.log(\`已离线归档：\${article.title}\`);
}
\`\`\`

### 常用阅读功能一览

| 功能模块 | 使用方式 | 适用场景 |
| :--- | :--- | :--- |
| **分类整理** | 在左侧新建分类并调整订阅源归属 | 将技术、设计与日常资讯分门别类 |
| **离线阅读** | 单篇收藏或对订阅源执行批量离线缓存 | 通勤、航班或弱网环境下阅读长文 |
| **专注模式** | 点击阅读区右上角展开按钮 | 隐藏侧边栏，仅保留 68 字符舒适栏宽 |
| **深色模式** | 左侧栏底部切换浅色 / 暗黑主题 | 夜间低光环境减轻视觉疲劳 |

### 推荐的订阅整理习惯

- [x] 按主题建立 3–5 个清晰分类，避免订阅源无限堆积
- [x] 点击列表右上角刷新按钮，拉取「阮一峰的网络日志」或「少数派」最新文章
- [ ] 对仅提供摘要的 RSS 文章，使用顶部 **「抓取全文」** 获取完整正文并离线归档`,
      },
      {
        id: 'art_typography_notes',
        feedId: 'feed_guide',
        feedTitle: '墨阅使用指南',
        guid: 'moyue-guide-typography',
        title: '长文阅读的排版尺度：栏宽、行高与暗黑模式的光学补偿',
        link: 'https://moyue.local/typography',
        author: '墨阅编辑部',
        publishedAt: fourHoursAgo,
        summary:
          '为什么有些网页读两段就感到眼睛发涩，而纸质书却能让人连续阅读一小时？关键在于每行字数、行距节奏与深色背景下的字重对比。',
        readingTimeMinutes: 2,
        isRead: false,
        isStarred: false,
        isOfflineSaved: true,
        offlineSavedAt: fourHoursAgo,
        fullTextFetched: true,
        contentMarkdown: `屏幕阅读的疲劳感，往往并不来自屏幕发光本身，而是来自**失衡的版面比例**。

## 1. 舒适的每行字数

古典印刷排版学将最佳单行长度控制在 \`60–75\` 个拉丁字符，或约 \`32–42\` 个中文汉字。如果正文占满 1440px 宽屏，眼球在换行时很容易迷失行首位置；而过窄的栏宽又会迫使视线频繁折返，打断思考节律。

你可以在右上角的 **「排版设置」** 中自由切换：

- **衬线体（Serif）**：适合随笔、深度报道与长篇技术思考，字脚的横向引导让连续阅读更从容。
- **无衬线体（Sans）**：笔画利落均匀，适合快速浏览资讯摘要与接口文档。
- **三档字号**：小 / 中 / 大灵活适配桌面显示器与笔记本屏幕。

## 2. 暗黑模式不只是“反转黑白”

在纯黑背景 \`#000000\` 上放置纯白文字 \`#FFFFFF\` 会产生强烈的光晕效应（Halation）。墨阅的暗黑主题采用低饱和墨灰画布 \`#111214\` 搭配柔白正文字色 \`#E5E5E0\`，并微微放宽字距与行高，让深夜阅读同样柔和清晰。

---

*提示：点击左上角刷新按钮，即可自动拉取已配置的在线 RSS 订阅源最新内容。*`,
      },
    ],
  };
}
