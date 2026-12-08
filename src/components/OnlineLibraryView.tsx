import React, { useEffect, useState } from 'react';
import { Search, Download, Globe, Loader2, BookOpen, Check, Link2, ExternalLink } from 'lucide-react';
import { Language } from '../types';

interface GutendexBook {
  id: number;
  title: string;
  authors: Array<{ name: string }>;
  formats: Record<string, string>;
  download_count: number;
  languages: string[];
}

interface OnlineLibraryViewProps {
  lang: Language;
  onDownloadBook: (url: string, title: string, ext: string) => Promise<boolean>;
  onOpenOpdsSettings: () => void;
}

export const OnlineLibraryView: React.FC<OnlineLibraryViewProps> = ({
  lang,
  onDownloadBook,
  onOpenOpdsSettings,
}) => {
  const [subTab, setSubTab] = useState<'gutenberg' | 'webcollect'>('gutenberg');
  const [query, setQuery] = useState('');
  const [books, setBooks] = useState<GutendexBook[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const [downloadedIds, setDownloadedIds] = useState<Set<number>>(new Set());

  // Web Collect / Custom Search URL & Direct Link Import
  const [customSearchTemplate, setCustomSearchTemplate] = useState(
    () => localStorage.getItem('reeden_custom_search_url') || 'https://standardebooks.org/ebooks?query={q}'
  );
  const [customQuery, setCustomQuery] = useState('');
  const [directUrl, setDirectUrl] = useState('');
  const [directTitle, setDirectTitle] = useState('');
  const [directBusy, setDirectBusy] = useState(false);

  const searchBooks = async (q: string) => {
    setLoading(true);
    setError('');
    try {
      const endpoint = q.trim()
        ? `https://gutendex.com/books/?search=${encodeURIComponent(q.trim())}`
        : `https://gutendex.com/books/?sort=popular`;
      const res = await fetch(endpoint);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setBooks(data.results || []);
    } catch (err: any) {
      setError(err?.message || (lang === 'zh' ? '网络请求失败，请检查网络连接' : 'Network request failed'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    searchBooks('');
  }, []);

  const handleDownload = async (book: GutendexBook) => {
    const epubUrl =
      book.formats['application/epub+zip'] ||
      book.formats['application/epub+zip; charset=utf-8'] ||
      Object.entries(book.formats).find(([k]) => k.includes('epub'))?.[1];
    const txtUrl =
      book.formats['text/plain; charset=utf-8'] ||
      book.formats['text/plain; charset=us-ascii'] ||
      Object.entries(book.formats).find(([k]) => k.includes('text/plain'))?.[1];

    const targetUrl = epubUrl || txtUrl;
    const ext = epubUrl ? 'epub' : 'txt';
    if (!targetUrl) {
      setError(lang === 'zh' ? '该书籍暂无可下载的 EPUB/TXT 格式' : 'No downloadable EPUB/TXT format available');
      return;
    }

    setDownloadingId(book.id);
    const ok = await onDownloadBook(targetUrl, book.title, ext);
    setDownloadingId(null);
    if (ok) {
      setDownloadedIds((prev) => new Set(prev).add(book.id));
    }
  };

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <header className="px-4 md:px-7 pt-3 md:pt-5 pb-3.5 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div>
          <h1 className="font-editorial text-2xl font-semibold">
            {lang === 'zh' ? '在线书库' : 'Online Library'}
          </h1>
          <p className="text-xs text-[var(--muted)] mt-0.5">
            {lang === 'zh'
              ? '在线搜索 Project Gutenberg 公版开放书库，一键直接下载到 Reeden 书架（亦支持自定义 OPDS 书源）'
              : 'Search Project Gutenberg open-access books and download directly to Reeden, or connect custom OPDS catalogs.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-full bg-[var(--surface)] border border-[var(--border)] p-0.5 text-xs">
            <button
              onClick={() => setSubTab('gutenberg')}
              className={`px-3 py-1 rounded-full cursor-pointer ${
                subTab === 'gutenberg' ? 'bg-[var(--active-pill)] text-[var(--active-pill-fg)] font-semibold' : 'text-[var(--muted)]'
              }`}
            >
              {lang === 'zh' ? '开放书库搜索' : 'Open Library'}
            </button>
            <button
              onClick={() => setSubTab('webcollect')}
              className={`px-3 py-1 rounded-full cursor-pointer ${
                subTab === 'webcollect' ? 'bg-[var(--active-pill)] text-[var(--active-pill-fg)] font-semibold' : 'text-[var(--muted)]'
              }`}
            >
              {lang === 'zh' ? '网页收集 / 直链' : 'Web Collect'}
            </button>
          </div>
          <button
            onClick={onOpenOpdsSettings}
            className="px-3 py-1.5 rounded-full text-xs font-medium bg-[var(--surface)] border border-[var(--border)] hover:bg-[var(--secondary)] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Globe size={13} />
            OPDS
          </button>
        </div>
      </header>

      {subTab === 'webcollect' ? (
        <div className="flex-1 overflow-y-auto px-4 md:px-7 py-5 space-y-5 max-w-2xl">
          <div className="p-5 rounded-2xl bg-[var(--surface)] border border-[var(--border)] space-y-3">
            <div className="font-semibold text-sm flex items-center gap-2">
              <ExternalLink size={15} className="text-[var(--brand)]" />
              {lang === 'zh' ? '自定义在线书库搜索跳转' : 'Custom Web Search Shortcut'}
            </div>
            <p className="text-xs text-[var(--muted)]">
              {lang === 'zh'
                ? '配置你自己的合法书库/Calibre Web 搜索模板（用 {q} 表示搜索词），输入书名一键跳转浏览，下载后通过「用其他应用打开」直接导入 Reeden。'
                : 'Configure your own library / Calibre Web search URL template using {q} for the query.'}
            </p>
            <input
              value={customSearchTemplate}
              onChange={(e) => {
                setCustomSearchTemplate(e.target.value);
                localStorage.setItem('reeden_custom_search_url', e.target.value);
              }}
              placeholder="https://standardebooks.org/ebooks?query={q}"
              className="w-full px-3 py-2 text-xs rounded-xl bg-[var(--bg)] border border-[var(--border)] outline-none"
            />
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!customQuery.trim()) return;
                const url = customSearchTemplate.includes('{q}')
                  ? customSearchTemplate.replace('{q}', encodeURIComponent(customQuery.trim()))
                  : `${customSearchTemplate}${encodeURIComponent(customQuery.trim())}`;
                window.open(url, '_blank');
              }}
              className="flex gap-2"
            >
              <input
                value={customQuery}
                onChange={(e) => setCustomQuery(e.target.value)}
                placeholder={lang === 'zh' ? '输入书名或作者...' : 'Enter book title or author...'}
                className="flex-1 px-3 py-2 text-xs rounded-xl bg-[var(--bg)] border border-[var(--border)] outline-none"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--active-pill)] text-[var(--active-pill-fg)] cursor-pointer shrink-0"
              >
                {lang === 'zh' ? '打开搜索' : 'Open Search'}
              </button>
            </form>
          </div>

          <div className="p-5 rounded-2xl bg-[var(--surface)] border border-[var(--border)] space-y-3">
            <div className="font-semibold text-sm flex items-center gap-2">
              <Link2 size={15} className="text-[var(--brand)]" />
              {lang === 'zh' ? '电子书直链一键下载到书架' : 'Direct E-Book URL Download'}
            </div>
            <p className="text-xs text-[var(--muted)]">
              {lang === 'zh'
                ? '粘贴任意 .epub / .pdf / .txt / .mobi / .cbz 直链地址，直接下载并加入 Reeden 书架。'
                : 'Paste any direct .epub, .pdf, .txt, .mobi, or .cbz link to download straight into Reeden.'}
            </p>
            <input
              value={directUrl}
              onChange={(e) => setDirectUrl(e.target.value)}
              placeholder="https://example.com/book.epub"
              className="w-full px-3 py-2 text-xs rounded-xl bg-[var(--bg)] border border-[var(--border)] outline-none"
            />
            <div className="flex gap-2">
              <input
                value={directTitle}
                onChange={(e) => setDirectTitle(e.target.value)}
                placeholder={lang === 'zh' ? '书名（可选）' : 'Book title (optional)'}
                className="flex-1 px-3 py-2 text-xs rounded-xl bg-[var(--bg)] border border-[var(--border)] outline-none"
              />
              <button
                disabled={directBusy || !directUrl.trim()}
                onClick={async () => {
                  setDirectBusy(true);
                  const clean = directUrl.trim();
                  const guessExt = clean.split('?')[0].split('.').pop()?.toLowerCase();
                  const validExts = ['epub', 'pdf', 'txt', 'mobi', 'azw', 'azw3', 'md', 'docx', 'html', 'rtf', 'cbz', 'cbr'];
                  const ext = guessExt && validExts.includes(guessExt) ? guessExt : 'epub';
                  const ok = await onDownloadBook(clean, directTitle.trim() || 'Downloaded Book', ext);
                  setDirectBusy(false);
                  if (ok) {
                    setDirectUrl('');
                    setDirectTitle('');
                  }
                }}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--brand)] text-white cursor-pointer shrink-0 disabled:opacity-50"
              >
                {directBusy ? (lang === 'zh' ? '下载中...' : 'Downloading...') : lang === 'zh' ? '下载到书架' : 'Download'}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <>

      {/* Search Bar */}
      <div className="px-4 md:px-7 py-3 border-b border-[var(--border)]/60 bg-[var(--surface)]/60 shrink-0">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            searchBooks(query);
          }}
          className="flex gap-2 max-w-2xl"
        >
          <div className="relative flex-1">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={lang === 'zh' ? '搜索书名或作者（如：Shakespeare, Austen, 三国, Sherlock）...' : 'Search title or author...'}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-full bg-[var(--bg)] border border-[var(--border)] outline-none focus:border-[var(--brand)]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-5 py-2 rounded-full text-xs font-semibold bg-[var(--active-pill)] text-[var(--active-pill-fg)] hover:opacity-90 cursor-pointer shrink-0"
          >
            {loading ? (lang === 'zh' ? '搜索中...' : 'Searching...') : lang === 'zh' ? '搜索' : 'Search'}
          </button>
        </form>
      </div>

      {/* Results Grid */}
      <div className="flex-1 overflow-y-auto px-4 md:px-7 py-5">
        {error && (
          <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/25 text-xs text-red-600">{error}</div>
        )}

        {loading && books.length === 0 ? (
          <div className="h-56 flex items-center justify-center gap-2 text-xs text-[var(--muted)]">
            <Loader2 size={16} className="animate-spin" />
            {lang === 'zh' ? '正在加载在线书库...' : 'Loading online library...'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {books.map((b) => {
              const cover = b.formats['image/jpeg'];
              const author = b.authors?.[0]?.name || 'Unknown';
              const isDownloading = downloadingId === b.id;
              const isDone = downloadedIds.has(b.id);
              return (
                <div
                  key={b.id}
                  className="p-4 rounded-2xl bg-[var(--surface)] border border-[var(--border)] flex gap-3.5 items-start"
                >
                  {cover ? (
                    <img src={cover} alt={b.title} className="w-16 h-24 rounded-lg object-cover shadow-xs shrink-0" />
                  ) : (
                    <div className="w-16 h-24 rounded-lg bg-[var(--secondary)] flex items-center justify-center shrink-0 text-[var(--muted)]">
                      <BookOpen size={20} />
                    </div>
                  )}
                  <div className="flex-1 min-w-0 flex flex-col justify-between min-h-24">
                    <div>
                      <h3 className="font-editorial text-sm font-semibold line-clamp-2 leading-snug">{b.title}</h3>
                      <p className="text-xs text-[var(--muted)] truncate mt-0.5">{author}</p>
                      <div className="flex items-center gap-2 mt-1 text-[10px] text-[var(--muted)]">
                        <span className="uppercase px-1.5 py-0.5 rounded bg-[var(--secondary)]">
                          {b.languages?.[0] || 'en'}
                        </span>
                        <span>{b.download_count.toLocaleString()} {lang === 'zh' ? '次下载' : 'downloads'}</span>
                      </div>
                    </div>

                    <div className="pt-2">
                      <button
                        disabled={isDownloading}
                        onClick={() => handleDownload(b)}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition ${
                          isDone
                            ? 'bg-[#4E8A5E]/15 text-[#4E8A5E]'
                            : 'bg-[var(--brand)] text-white hover:opacity-90'
                        }`}
                      >
                        {isDownloading ? (
                          <>
                            <Loader2 size={12} className="animate-spin" />
                            {lang === 'zh' ? '下载中...' : 'Downloading...'}
                          </>
                        ) : isDone ? (
                          <>
                            <Check size={12} />
                            {lang === 'zh' ? '已加入书架' : 'In Bookshelf'}
                          </>
                        ) : (
                          <>
                            <Download size={12} />
                            {lang === 'zh' ? '下载到书架' : 'Download'}
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
        </>
      )}
    </div>
  );
};
