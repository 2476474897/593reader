import React, { useEffect, useState } from 'react';
import {
  Search,
  Download,
  Loader2,
  BookOpen,
  Check,
  Plus,
  Trash2,
  Edit3,
  Wifi,
  Settings2,
  Link2,
  ExternalLink,
  X,
} from 'lucide-react';
import { Language } from '../types';

export type BookSourceType = 'gutendex' | 'openlibrary' | 'opds' | 'web';

export interface OnlineBookSource {
  id: string;
  name: string;
  type: BookSourceType;
  url: string;
  enabled: boolean;
}

interface OnlineBookResult {
  id: string;
  title: string;
  author: string;
  cover?: string;
  sourceName: string;
  formats: Array<{ ext: string; url: string }>;
}

const SOURCES_STORAGE_KEY = 'reeden_online_book_sources_v2';

const DEFAULT_SOURCES: OnlineBookSource[] = [
  {
    id: 'src_openlibrary',
    name: 'Open Library (互联网档案馆 · 推荐)',
    type: 'openlibrary',
    url: 'https://openlibrary.org/search.json',
    enabled: true,
  },
  {
    id: 'src_standard_ebooks',
    name: 'Standard Ebooks (OPDS 精品排版)',
    type: 'opds',
    url: 'https://standardebooks.org/feeds/opds/all',
    enabled: true,
  },
  {
    id: 'src_gutenberg',
    name: 'Project Gutenberg (公版书库)',
    type: 'gutendex',
    url: 'https://gutendex.com/books/',
    enabled: true,
  },
];

function loadSources(): OnlineBookSource[] {
  try {
    const raw = localStorage.getItem(SOURCES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // fallback
  }
  return DEFAULT_SOURCES;
}

async function safeFetchText(url: string): Promise<{ ok: boolean; status: number; text: string; error?: string }> {
  try {
    if (window.reedenAPI) {
      const res = await window.reedenAPI.opdsFetch(url);
      if (res.ok && res.xml !== undefined) return { ok: true, status: 200, text: res.xml };
      return { ok: false, status: 0, text: '', error: res.error || 'Fetch failed' };
    }
    const res = await fetch(url);
    const text = await res.text();
    return { ok: res.ok, status: res.status, text, error: res.ok ? undefined : `HTTP ${res.status}` };
  } catch (err: any) {
    return { ok: false, status: 0, text: '', error: err?.message || 'Network error' };
  }
}

interface OnlineLibraryViewProps {
  lang: Language;
  onDownloadBook: (url: string, title: string, ext: string) => Promise<boolean>;
  onOpenOpdsSettings: () => void;
}

export const OnlineLibraryView: React.FC<OnlineLibraryViewProps> = ({
  lang,
  onDownloadBook,
}) => {
  const [subTab, setSubTab] = useState<'search' | 'sources' | 'direct'>('search');
  const [sources, setSources] = useState<OnlineBookSource[]>(() => loadSources());
  const [selectedSourceId, setSelectedSourceId] = useState<string>('src_openlibrary');
  const [formatFilter, setFormatFilter] = useState<'all' | 'epub' | 'txt' | 'pdf' | 'mobi'>('all');

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<OnlineBookResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [downloadedKeys, setDownloadedKeys] = useState<Set<string>>(new Set());

  // Custom source editor & connectivity test states
  const [editingSource, setEditingSource] = useState<OnlineBookSource | null>(null);
  const [pingStatus, setPingStatus] = useState<Record<string, { state: 'testing' | 'ok' | 'fail'; msg: string }>>({});

  // Direct link import
  const [directUrl, setDirectUrl] = useState('');
  const [directTitle, setDirectTitle] = useState('');
  const [directBusy, setDirectBusy] = useState(false);

  const persistSources = (next: OnlineBookSource[]) => {
    setSources(next);
    try {
      localStorage.setItem(SOURCES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const activeSource = sources.find((s) => s.id === selectedSourceId) || sources[0];

  const runSearch = async (q: string, src: OnlineBookSource = activeSource) => {
    if (!src) return;
    if (src.type === 'web') {
      const target = src.url.includes('{q}')
        ? src.url.replace('{q}', encodeURIComponent(q.trim()))
        : `${src.url}${encodeURIComponent(q.trim())}`;
      window.open(target, '_blank');
      return;
    }

    setLoading(true);
    setError('');
    try {
      if (src.type === 'gutendex') {
        const base = src.url.replace(/\/+$/, '');
        const endpoint = q.trim()
          ? `${base}/?search=${encodeURIComponent(q.trim())}`
          : `${base}/?sort=popular`;
        const res = await safeFetchText(endpoint);
        if (!res.ok) throw new Error(res.error || `HTTP ${res.status}`);
        const data = JSON.parse(res.text);
        const mapped: OnlineBookResult[] = (data.results || []).map((b: any) => {
          const fmts: Array<{ ext: string; url: string }> = [];
          const epub = b.formats?.['application/epub+zip'] || Object.entries(b.formats || {}).find(([k]) => k.includes('epub'))?.[1];
          const txt = b.formats?.['text/plain; charset=utf-8'] || Object.entries(b.formats || {}).find(([k]) => k.includes('text/plain'))?.[1];
          const mobi = Object.entries(b.formats || {}).find(([k]) => k.includes('mobipocket'))?.[1];
          if (epub) fmts.push({ ext: 'epub', url: String(epub) });
          if (txt) fmts.push({ ext: 'txt', url: String(txt) });
          if (mobi) fmts.push({ ext: 'mobi', url: String(mobi) });
          return {
            id: `gut_${b.id}`,
            title: b.title || 'Untitled',
            author: b.authors?.[0]?.name || 'Unknown',
            cover: b.formats?.['image/jpeg'],
            sourceName: src.name,
            formats: fmts,
          };
        });
        setResults(mapped);
      } else if (src.type === 'openlibrary') {
        const searchTerm = q.trim() || 'classic';
        const endpoint = `${src.url}?q=${encodeURIComponent(searchTerm)}&has_fulltext=true&limit=24`;
        const res = await safeFetchText(endpoint);
        if (!res.ok) throw new Error(res.error || `HTTP ${res.status}`);
        const data = JSON.parse(res.text);
        const mapped: OnlineBookResult[] = (data.docs || [])
          .filter((d: any) => Array.isArray(d.ia) && d.ia.length > 0)
          .map((d: any, idx: number) => {
            const iaId = d.ia[0];
            return {
              id: `ol_${iaId}_${idx}`,
              title: d.title || 'Untitled',
              author: d.author_name?.[0] || 'Unknown',
              cover: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg` : undefined,
              sourceName: src.name,
              formats: [
                { ext: 'epub', url: `https://archive.org/download/${iaId}/${iaId}.epub` },
                { ext: 'pdf', url: `https://archive.org/download/${iaId}/${iaId}.pdf` },
                { ext: 'txt', url: `https://archive.org/download/${iaId}/${iaId}_djvu.txt` },
              ],
            };
          });
        setResults(mapped);
      } else if (src.type === 'opds') {
        const endpoint = src.url.includes('{q}')
          ? src.url.replace('{q}', encodeURIComponent(q.trim()))
          : src.url;
        const res = await safeFetchText(endpoint);
        if (!res.ok) throw new Error(res.error || `HTTP ${res.status}`);
        const doc = new DOMParser().parseFromString(res.text, 'application/xml');
        const entries = Array.from(doc.getElementsByTagName('*')).filter((e) => e.localName === 'entry');
        const qLower = q.trim().toLowerCase();
        const mapped: OnlineBookResult[] = entries
          .map((el, idx) => {
            const title =
              Array.from(el.getElementsByTagName('*')).find((c) => c.localName === 'title')?.textContent?.trim() ||
              'Untitled';
            const author =
              Array.from(el.getElementsByTagName('*')).find((c) => c.localName === 'name')?.textContent?.trim() ||
              'Unknown';
            const links = Array.from(el.getElementsByTagName('*')).filter((c) => c.localName === 'link');
            const fmts: Array<{ ext: string; url: string }> = [];
            let cover: string | undefined;
            for (const l of links) {
              const type = (l.getAttribute('type') || '').toLowerCase();
              const rel = (l.getAttribute('rel') || '').toLowerCase();
              const href = l.getAttribute('href') || '';
              if (!href) continue;
              let absUrl = href;
              try {
                absUrl = new URL(href, endpoint).toString();
              } catch {
                // keep raw
              }
              if (rel.includes('image') || rel.includes('thumbnail')) {
                if (!cover) cover = absUrl;
              } else if (type.includes('epub')) {
                fmts.push({ ext: 'epub', url: absUrl });
              } else if (type.includes('pdf')) {
                fmts.push({ ext: 'pdf', url: absUrl });
              } else if (type.includes('text/plain')) {
                fmts.push({ ext: 'txt', url: absUrl });
              } else if (type.includes('mobipocket')) {
                fmts.push({ ext: 'mobi', url: absUrl });
              }
            }
            return { id: `opds_${idx}_${title}`, title, author, cover, sourceName: src.name, formats: fmts };
          })
          .filter((b) => b.formats.length > 0 && (!qLower || b.title.toLowerCase().includes(qLower) || b.author.toLowerCase().includes(qLower)))
          .slice(0, 40);
        setResults(mapped);
      }
    } catch (err: any) {
      setError(
        `${lang === 'zh' ? '搜索失败' : 'Search failed'}: ${err?.message || 'Network error'}${
          lang === 'zh' ? '（可在「自定义书源」中测试连通性或切换其他公开书库）' : ''
        }`
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (subTab === 'search' && activeSource && activeSource.type !== 'web') {
      runSearch(query, activeSource);
    }
  }, [selectedSourceId]);

  const testSourceConnectivity = async (src: OnlineBookSource) => {
    setPingStatus((prev) => ({ ...prev, [src.id]: { state: 'testing', msg: lang === 'zh' ? '测试中...' : 'Testing...' } }));
    const start = Date.now();
    const testUrl = src.url.replace('{q}', 'test');
    const res = await safeFetchText(testUrl);
    const ms = Date.now() - start;
    if (res.ok) {
      setPingStatus((prev) => ({
        ...prev,
        [src.id]: { state: 'ok', msg: lang === 'zh' ? `连通正常 (${ms}ms)` : `Connected (${ms}ms)` },
      }));
    } else {
      setPingStatus((prev) => ({
        ...prev,
        [src.id]: { state: 'fail', msg: `${lang === 'zh' ? '连接失败' : 'Failed'}: ${res.error || res.status}` },
      }));
    }
  };

  const filteredResults = results.filter(
    (b) => formatFilter === 'all' || b.formats.some((f) => f.ext === formatFilter)
  );

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <header className="px-4 md:px-7 pt-3 md:pt-5 pb-3 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
        <div>
          <h1 className="font-editorial text-2xl font-semibold">
            {lang === 'zh' ? '在线书库' : 'Online Library'}
          </h1>
        </div>

        <div className="flex rounded-full bg-[var(--surface)] border border-[var(--border)] p-0.5 text-xs">
          <button
            onClick={() => setSubTab('search')}
            className={`px-3 py-1 rounded-full cursor-pointer ${
              subTab === 'search' ? 'bg-[var(--active-pill)] text-[var(--active-pill-fg)] font-semibold' : 'text-[var(--muted)]'
            }`}
          >
            {lang === 'zh' ? '搜索书籍' : 'Search'}
          </button>
          <button
            onClick={() => setSubTab('sources')}
            className={`px-3 py-1 rounded-full cursor-pointer inline-flex items-center gap-1 ${
              subTab === 'sources' ? 'bg-[var(--active-pill)] text-[var(--active-pill-fg)] font-semibold' : 'text-[var(--muted)]'
            }`}
          >
            <Settings2 size={12} />
            {lang === 'zh' ? '自定义书源' : 'Sources'}
          </button>
          <button
            onClick={() => setSubTab('direct')}
            className={`px-3 py-1 rounded-full cursor-pointer ${
              subTab === 'direct' ? 'bg-[var(--active-pill)] text-[var(--active-pill-fg)] font-semibold' : 'text-[var(--muted)]'
            }`}
          >
            {lang === 'zh' ? '直链下载' : 'Direct URL'}
          </button>
        </div>
      </header>

      {subTab === 'search' && (
        <>
          {/* Source selector + Search input + Format filter */}
          <div className="px-4 md:px-7 py-3 border-b border-[var(--border)]/60 bg-[var(--surface)]/60 space-y-2.5 shrink-0">
            <div className="flex flex-wrap gap-2 items-center">
              <select
                value={selectedSourceId}
                onChange={(e) => setSelectedSourceId(e.target.value)}
                className="px-3 py-2 text-xs rounded-xl bg-[var(--bg)] border border-[var(--border)] outline-none cursor-pointer"
              >
                {sources
                  .filter((s) => s.enabled)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
              </select>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runSearch(query, activeSource);
                }}
                className="flex gap-2 flex-1 min-w-[220px]"
              >
                <div className="relative flex-1">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={lang === 'zh' ? '输入书名或作者搜索...' : 'Search title or author...'}
                    className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-[var(--bg)] border border-[var(--border)] outline-none focus:border-[var(--brand)]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--active-pill)] text-[var(--active-pill-fg)] cursor-pointer shrink-0"
                >
                  {loading ? (lang === 'zh' ? '搜索中...' : '...') : activeSource?.type === 'web' ? (lang === 'zh' ? '打开' : 'Open') : lang === 'zh' ? '搜索' : 'Search'}
                </button>
              </form>
            </div>

            {/* Format filter pills */}
            <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
              <span className="text-[var(--muted)] mr-1">{lang === 'zh' ? '格式筛选：' : 'Format:'}</span>
              {(['all', 'epub', 'txt', 'pdf', 'mobi'] as const).map((fmt) => (
                <button
                  key={fmt}
                  onClick={() => setFormatFilter(fmt)}
                  className={`px-2.5 py-0.5 rounded-full border uppercase cursor-pointer ${
                    formatFilter === fmt
                      ? 'bg-[var(--brand)] text-white border-[var(--brand)] font-semibold'
                      : 'border-[var(--border)] bg-[var(--bg)] text-[var(--muted)]'
                  }`}
                >
                  {fmt === 'all' ? (lang === 'zh' ? '全部' : 'All') : fmt}
                </button>
              ))}
            </div>
          </div>

          {/* Search Results */}
          <div className="flex-1 overflow-y-auto px-4 md:px-7 py-4">
            {error && (
              <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/25 text-xs text-red-600">{error}</div>
            )}

            {loading && results.length === 0 ? (
              <div className="h-48 flex items-center justify-center gap-2 text-xs text-[var(--muted)]">
                <Loader2 size={16} className="animate-spin" />
                {lang === 'zh' ? '正在搜索在线书库...' : 'Searching online library...'}
              </div>
            ) : filteredResults.length === 0 ? (
              <div className="h-48 flex flex-col items-center justify-center text-xs text-[var(--muted)] gap-2">
                <BookOpen size={28} className="opacity-35" />
                <span>{lang === 'zh' ? '暂无匹配该格式的书籍，请切换格式或关键词重试' : 'No matching books found.'}</span>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {filteredResults.map((b) => {
                  const visibleFormats =
                    formatFilter === 'all' ? b.formats : b.formats.filter((f) => f.ext === formatFilter);
                  return (
                    <div
                      key={b.id}
                      className="p-3.5 rounded-2xl bg-[var(--surface)] border border-[var(--border)] flex gap-3 items-start"
                    >
                      {b.cover ? (
                        <img src={b.cover} alt={b.title} className="w-14 h-20 rounded-lg object-cover shadow-xs shrink-0" />
                      ) : (
                        <div className="w-14 h-20 rounded-lg bg-[var(--secondary)] flex items-center justify-center shrink-0 text-[var(--muted)]">
                          <BookOpen size={18} />
                        </div>
                      )}
                      <div className="flex-1 min-w-0 flex flex-col justify-between min-h-20">
                        <div>
                          <h3 className="font-editorial text-sm font-semibold line-clamp-2 leading-snug">{b.title}</h3>
                          <p className="text-xs text-[var(--muted)] truncate mt-0.5">{b.author}</p>
                        </div>

                        <div className="flex flex-wrap gap-1.5 pt-2">
                          {visibleFormats.map((fmt) => {
                            const dlKey = `${b.id}_${fmt.ext}`;
                            const isBusy = downloadingKey === dlKey;
                            const isDone = downloadedKeys.has(dlKey);
                            return (
                              <button
                                key={fmt.ext}
                                disabled={isBusy}
                                onClick={async () => {
                                  setDownloadingKey(dlKey);
                                  const ok = await onDownloadBook(fmt.url, b.title, fmt.ext);
                                  setDownloadingKey(null);
                                  if (ok) setDownloadedKeys((prev) => new Set(prev).add(dlKey));
                                }}
                                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold uppercase inline-flex items-center gap-1 cursor-pointer ${
                                  isDone
                                    ? 'bg-[#4E8A5E]/15 text-[#4E8A5E]'
                                    : 'bg-[var(--brand)] text-white hover:opacity-90'
                                }`}
                              >
                                {isBusy ? (
                                  <Loader2 size={11} className="animate-spin" />
                                ) : isDone ? (
                                  <Check size={11} />
                                ) : (
                                  <Download size={11} />
                                )}
                                {fmt.ext}
                              </button>
                            );
                          })}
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

      {/* Custom Book Sources CRUD + Connectivity Test */}
      {subTab === 'sources' && (
        <div className="flex-1 overflow-y-auto px-4 md:px-7 py-5 space-y-4 max-w-3xl">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-sm">{lang === 'zh' ? '自定义书源管理' : 'Manage Book Sources'}</h2>
              <p className="text-xs text-[var(--muted)]">
                {lang === 'zh'
                  ? '支持添加、编辑、删除公开书库（OPDS / Gutendex / Open Library / 网页搜索），并支持一键测试连通性。'
                  : 'Add, edit, delete, and test connectivity for public OPDS, API, or web book sources.'}
              </p>
            </div>
            <button
              onClick={() =>
                setEditingSource({
                  id: `src_${Date.now()}`,
                  name: '',
                  type: 'opds',
                  url: '',
                  enabled: true,
                })
              }
              className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[var(--active-pill)] text-[var(--active-pill-fg)] inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Plus size={13} />
              {lang === 'zh' ? '添加书源' : 'Add Source'}
            </button>
          </div>

          <div className="space-y-2.5">
            {sources.map((src) => {
              const ping = pingStatus[src.id];
              return (
                <div
                  key={src.id}
                  className="p-4 rounded-2xl bg-[var(--surface)] border border-[var(--border)] space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm truncate">{src.name}</span>
                        <span className="text-[10px] uppercase px-2 py-0.5 rounded-full bg-[var(--secondary)] text-[var(--muted)]">
                          {src.type}
                        </span>
                      </div>
                      <div className="text-xs text-[var(--muted)] truncate font-mono mt-0.5">{src.url}</div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => testSourceConnectivity(src)}
                        className="px-2.5 py-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] text-xs inline-flex items-center gap-1 cursor-pointer hover:border-[var(--brand)]"
                      >
                        <Wifi size={12} />
                        {lang === 'zh' ? '测速' : 'Test'}
                      </button>
                      <button
                        onClick={() => setEditingSource(src)}
                        className="p-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--secondary)] cursor-pointer"
                      >
                        <Edit3 size={13} />
                      </button>
                      <button
                        onClick={() => {
                          const next = sources.filter((x) => x.id !== src.id);
                          persistSources(next.length ? next : DEFAULT_SOURCES);
                        }}
                        className="p-1.5 rounded-lg border border-[var(--border)] hover:text-red-500 cursor-pointer"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>

                  {ping && (
                    <div
                      className={`text-xs px-2.5 py-1 rounded-lg inline-block ${
                        ping.state === 'ok'
                          ? 'bg-[#4E8A5E]/15 text-[#4E8A5E]'
                          : ping.state === 'fail'
                          ? 'bg-red-500/12 text-red-600'
                          : 'bg-[var(--secondary)] text-[var(--muted)]'
                      }`}
                    >
                      {ping.msg}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Direct URL Downloader */}
      {subTab === 'direct' && (
        <div className="flex-1 overflow-y-auto px-4 md:px-7 py-5 max-w-2xl">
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
      )}

      {/* Add / Edit Book Source Modal */}
      {editingSource && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-editorial text-base font-semibold">
                {lang === 'zh' ? '配置书源' : 'Configure Book Source'}
              </h3>
              <button onClick={() => setEditingSource(null)} className="p-1 rounded hover:bg-[var(--secondary)] cursor-pointer">
                <X size={16} />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[var(--muted)] mb-1">{lang === 'zh' ? '书源名称' : 'Source Name'}</label>
                <input
                  value={editingSource.name}
                  onChange={(e) => setEditingSource({ ...editingSource, name: e.target.value })}
                  placeholder="如：我的 Calibre OPDS"
                  className="w-full px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] outline-none"
                />
              </div>
              <div>
                <label className="block text-[var(--muted)] mb-1">{lang === 'zh' ? '书源类型' : 'Type'}</label>
                <select
                  value={editingSource.type}
                  onChange={(e) => setEditingSource({ ...editingSource, type: e.target.value as BookSourceType })}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] outline-none"
                >
                  <option value="opds">OPDS 书库 (XML Atom)</option>
                  <option value="gutendex">Gutendex API</option>
                  <option value="openlibrary">Open Library API</option>
                  <option value="web">网页搜索跳转（支持 {'{q}'} 占位符）</option>
                </select>
              </div>
              <div>
                <label className="block text-[var(--muted)] mb-1">{lang === 'zh' ? '接口 / 网址 URL' : 'Endpoint URL'}</label>
                <input
                  value={editingSource.url}
                  onChange={(e) => setEditingSource({ ...editingSource, url: e.target.value })}
                  placeholder="https://example.com/opds 或 https://example.com/search?q={q}"
                  className="w-full px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                onClick={() => setEditingSource(null)}
                className="px-4 py-1.5 rounded-lg text-xs border border-[var(--border)] cursor-pointer"
              >
                {lang === 'zh' ? '取消' : 'Cancel'}
              </button>
              <button
                onClick={() => {
                  if (!editingSource.name.trim() || !editingSource.url.trim()) return;
                  const exists = sources.some((s) => s.id === editingSource.id);
                  const next = exists
                    ? sources.map((s) => (s.id === editingSource.id ? editingSource : s))
                    : [...sources, editingSource];
                  persistSources(next);
                  setEditingSource(null);
                }}
                className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-[var(--active-pill)] text-[var(--active-pill-fg)] cursor-pointer"
              >
                {lang === 'zh' ? '保存' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
