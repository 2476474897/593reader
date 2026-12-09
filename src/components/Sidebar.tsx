import React, { useState } from 'react';
import {
  Home,
  BarChart3,
  User,
  Library,
  BookMarked,
  BookOpen,
  Clock,
  CheckCircle2,
  Bookmark,
  Lock,
  ChevronDown,
  ChevronRight,
  Plus,
  Tag,
  Folder,
  Settings,
  Sun,
  Moon,
  Sparkles,
} from 'lucide-react';
import { BookItem, Language } from '../types';
import { t } from '../utils/i18n';
import { ReedenLogo } from './ReedenLogo';

export type MeSubPage =
  | 'hub'
  | 'sync'
  | 'notes'
  | 'categories'
  | 'tags'
  | 'vocab'
  | 'private'
  | 'ai'
  | 'ai_doc'
  | 'tts'
  | 'tts_doc'
  | 'goals'
  | 'mcp'
  | 'appearance'
  | 'themes'
  | 'fonts';

export type NavDestination =
  | { type: 'home' }
  | { type: 'statistics' }
  | { type: 'me'; subPage?: MeSubPage }
  | { type: 'library'; filter: 'all' | 'shelved' | 'unread' | 'reading' | 'to_read' | 'finished' | 'private' }
  | { type: 'tag'; tag: string }
  | { type: 'category'; category: string };

interface SidebarProps {
  nav: NavDestination;
  onSelectNav: (nav: NavDestination) => void;
  books: BookItem[];
  tags: string[];
  categories: string[];
  lang: Language;
  isDark: boolean;
  onToggleDark: () => void;
  onAddTag: (tag: string) => void;
  onAddCategory: (cat: string) => void;
  onOpenSettings: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  nav,
  onSelectNav,
  books,
  tags,
  categories,
  lang,
  isDark,
  onToggleDark,
  onAddTag,
  onAddCategory,
  onOpenSettings,
}) => {
  const [tagsOpen, setTagsOpen] = useState(true);
  const [catsOpen, setCatsOpen] = useState(true);
  const [creatingTag, setCreatingTag] = useState(false);
  const [creatingCat, setCreatingCat] = useState(false);
  const [inputVal, setInputVal] = useState('');

  const publicBooks = books.filter((b) => !b.isPrivate);
  const counts = {
    all: publicBooks.length,
    shelved: publicBooks.filter((b) => b.shelved).length,
    unread: publicBooks.filter((b) => b.status === 'unread').length,
    reading: publicBooks.filter((b) => b.status === 'reading').length,
    to_read: publicBooks.filter((b) => b.status === 'to_read').length,
    finished: publicBooks.filter((b) => b.status === 'finished').length,
    private: books.filter((b) => b.isPrivate).length,
  };

  const isNavActive = (check: NavDestination) => JSON.stringify(nav) === JSON.stringify(check);

  const itemClass = (active: boolean) =>
    `w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
      active
        ? 'bg-[var(--active-pill)] text-[var(--active-pill-fg)] shadow-xs'
        : 'text-[var(--fg)]/80 hover:bg-[var(--secondary)]/70'
    }`;

  return (
    <aside className="hidden md:flex w-[228px] shrink-0 h-full flex-col border-r border-[var(--border)] bg-[var(--sidebar)] select-none">
      {/* macOS Traffic Lights Drag Area */}
      <div className="h-11 titlebar-drag flex items-center justify-end px-3 shrink-0">
        <button
          onClick={onToggleDark}
          title={isDark ? 'Switch to Light' : 'Switch to Dark'}
          className="titlebar-no-drag p-1.5 rounded-md text-[var(--muted)] hover:text-[var(--fg)] hover:bg-[var(--secondary)] transition-colors cursor-pointer"
        >
          {isDark ? <Sun size={14} /> : <Moon size={14} />}
        </button>
      </div>

      {/* Main Scrollable Navigation */}
      <div className="flex-1 overflow-y-auto px-2.5 pb-4 space-y-4">
        {/* Top Workspace Items */}
        <div className="space-y-0.5">
          <button onClick={() => onSelectNav({ type: 'home' })} className={itemClass(isNavActive({ type: 'home' }))}>
            <span className="flex items-center gap-2.5">
              <Home size={15} />
              {t('home', lang)}
            </span>
          </button>
          <button
            onClick={() => onSelectNav({ type: 'statistics' })}
            className={itemClass(isNavActive({ type: 'statistics' }))}
          >
            <span className="flex items-center gap-2.5">
              <BarChart3 size={15} />
              {t('statistics', lang)}
            </span>
          </button>
          <button
            onClick={() => onSelectNav({ type: 'me', subPage: 'hub' })}
            className={itemClass(nav.type === 'me')}
          >
            <span className="flex items-center gap-2.5">
              <User size={15} />
              {lang === 'zh' ? '我的与设置' : 'Me & Settings'}
            </span>
          </button>
        </div>

        {/* Library Section */}
        <div>
          <div className="px-2.5 mb-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
            {t('library', lang)}
          </div>
          <div className="space-y-0.5">
            {(
              [
                { key: 'all', label: t('allBooks', lang), icon: Library, count: counts.all },
                { key: 'shelved', label: t('shelved', lang), icon: BookMarked, count: counts.shelved },
                { key: 'unread', label: t('unread', lang), icon: Bookmark, count: counts.unread },
                { key: 'reading', label: t('reading', lang), icon: BookOpen, count: counts.reading },
                { key: 'to_read', label: t('toRead', lang), icon: Clock, count: counts.to_read },
                { key: 'finished', label: t('finished', lang), icon: CheckCircle2, count: counts.finished },
                { key: 'private', label: t('privateBooks', lang), icon: Lock, count: counts.private },
              ] as const
            ).map((entry) => {
              const Icon = entry.icon;
              const active = isNavActive({ type: 'library', filter: entry.key });
              return (
                <button
                  key={entry.key}
                  onClick={() => onSelectNav({ type: 'library', filter: entry.key })}
                  className={itemClass(active)}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon size={14} />
                    <span className="truncate">{entry.label}</span>
                  </span>
                  {entry.count > 0 && (
                    <span
                      className={`text-[11px] tabular-nums ${
                        active ? 'text-[var(--active-pill-fg)]/80' : 'text-[var(--muted)]'
                      }`}
                    >
                      {entry.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Tags Section (Unlimited Pro) */}
        <div>
          <button
            onClick={() => setTagsOpen(!tagsOpen)}
            className="w-full flex items-center justify-between px-2.5 mb-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)] hover:text-[var(--fg)] cursor-pointer"
          >
            <span>{t('tags', lang)}</span>
            {tagsOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
          </button>
          {tagsOpen && (
            <div className="space-y-0.5">
              {tags.map((tag) => {
                const count = publicBooks.filter((b) => b.tags.includes(tag)).length;
                const active = isNavActive({ type: 'tag', tag });
                return (
                  <button
                    key={tag}
                    onClick={() => onSelectNav({ type: 'tag', tag })}
                    className={itemClass(active)}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <Tag size={13} className="opacity-70" />
                      <span className="truncate">{tag}</span>
                    </span>
                    {count > 0 && <span className="text-[11px] opacity-60">{count}</span>}
                  </button>
                );
              })}
              {creatingTag ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (inputVal.trim()) onAddTag(inputVal.trim());
                    setInputVal('');
                    setCreatingTag(false);
                  }}
                  className="px-2 py-1"
                >
                  <input
                    autoFocus
                    value={inputVal}
                    onChange={(e) => setInputVal(e.target.value)}
                    onBlur={() => {
                      setCreatingTag(false);
                      setInputVal('');
                    }}
                    placeholder={lang === 'zh' ? '输入标签名...' : 'Tag name...'}
                    className="w-full px-2 py-1 text-xs rounded border border-[var(--border)] bg-[var(--surface)] outline-none"
                  />
                </form>
              ) : (
                <button
                  onClick={() => {
                    setCreatingTag(true);
                    setCreatingCat(false);
                    setInputVal('');
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 text-[12px] text-[var(--muted)] hover:text-[var(--fg)] cursor-pointer"
                >
                  <Plus size={13} />
                  {t('newTag', lang).replace('+ ', '')}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Categories Section (Unlimited Pro) */}
        <div>
          <button
            onClick={() => setCatsOpen(!catsOpen)}
            className="w-full flex items-center justify-between px-2.5 mb-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)] hover:text-[var(--fg)] cursor-pointer"
          >
            <span>{t('category', lang)}</span>
            {catsOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
          </button>
          {catsOpen && (
            <div className="space-y-0.5">
              {categories.map((category) => {
                const count = publicBooks.filter((b) => b.category === category).length;
                const active = isNavActive({ type: 'category', category });
                return (
                  <button
                    key={category}
                    onClick={() => onSelectNav({ type: 'category', category })}
                    className={itemClass(active)}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <Folder size={13} className="opacity-70" />
                      <span className="truncate">{category}</span>
                    </span>
                    {count > 0 && <span className="text-[11px] opacity-60">{count}</span>}
                  </button>
                );
              })}
              {creatingCat ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (inputVal.trim()) onAddCategory(inputVal.trim());
                    setInputVal('');
                    setCreatingCat(false);
                  }}
                  className="px-2 py-1"
                >
                  <input
                    autoFocus
                    value={inputVal}
                    onChange={(e) => setInputVal(e.target.value)}
                    onBlur={() => {
                      setCreatingCat(false);
                      setInputVal('');
                    }}
                    placeholder={lang === 'zh' ? '输入分类名...' : 'Category name...'}
                    className="w-full px-2 py-1 text-xs rounded border border-[var(--border)] bg-[var(--surface)] outline-none"
                  />
                </form>
              ) : (
                <button
                  onClick={() => {
                    setCreatingCat(true);
                    setCreatingTag(false);
                    setInputVal('');
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 text-[12px] text-[var(--muted)] hover:text-[var(--fg)] cursor-pointer"
                >
                  <Plus size={13} />
                  {t('createCategory', lang).replace('+ ', '')}
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Reeden Profile & Settings Trigger */}
      <div className="p-2.5 border-t border-[var(--border)]">
        <button
          onClick={onOpenSettings}
          className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg hover:bg-[var(--secondary)]/80 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <ReedenLogo size={24} />
            <div className="text-left min-w-0">
              <div className="text-[13px] font-semibold leading-tight flex items-center gap-1.5">
                Reeden
                <span className="inline-flex items-center gap-0.5 text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[var(--brand)]/15 text-[var(--brand)]">
                  <Sparkles size={8} />
                  PRO
                </span>
              </div>
              <div className="text-[10px] text-[var(--muted)] truncate">{t('proUnlocked', lang)}</div>
            </div>
          </div>
          <Settings size={14} className="text-[var(--muted)] shrink-0" />
        </button>
      </div>
    </aside>
  );
};
