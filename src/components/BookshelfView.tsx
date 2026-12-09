import React, { useMemo, useState } from 'react';
import {
  Search,
  Upload,
  FolderSearch,
  LayoutGrid,
  List,
  Grid3X3,
  SquareStack,
  Columns3,
  MoreHorizontal,
  Trash2,
  Lock,
  Unlock,
  CheckCircle2,
  BookOpen,
  Sparkles,
  Edit3,
  X,
  Pin,
  PinOff,
  Share,
  Info,
  Folder,
  Hash,
  Check,
} from 'lucide-react';
import { BookItem, BookshelfViewMode, BookStatus, Language } from '../types';
import { generateBookCoverSvg } from '../utils/coverGenerator';
import { readBookBinaryIdb } from '../utils/mobileStorage';
import { t } from '../utils/i18n';

interface BookshelfViewProps {
  title: string;
  books: BookItem[];
  allCategories: string[];
  allTags: string[];
  viewMode: BookshelfViewMode;
  onChangeViewMode: (mode: BookshelfViewMode) => void;
  lang: Language;
  isPrivateView: boolean;
  privateUnlocked: boolean;
  privatePin: string;
  onUnlockPrivate: () => void;
  onOpenBook: (book: BookItem) => void;
  onUpdateBook: (bookId: string, patch: Partial<BookItem>) => void;
  onDeleteBooks: (bookIds: string[]) => void;
  onImportBooks: () => void;
  onScanFolder: () => void;
  onOpenCategoryManager: () => void;
}

export const BookshelfView: React.FC<BookshelfViewProps> = ({
  title,
  books,
  allCategories,
  allTags,
  viewMode,
  onChangeViewMode,
  lang,
  isPrivateView,
  privateUnlocked,
  privatePin,
  onUnlockPrivate,
  onOpenBook,
  onUpdateBook,
  onDeleteBooks,
  onImportBooks,
  onScanFolder,
  onOpenCategoryManager,
}) => {
  const zh = lang === 'zh';
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('__all__');
  const [sortBy, setSortBy] = useState<'added' | 'recent' | 'title' | 'progress'>('added');

  // Active book modals / menus
  const [menuBook, setMenuBook] = useState<BookItem | null>(null);
  const [infoBook, setInfoBook] = useState<BookItem | null>(null);
  const [editingBook, setEditingBook] = useState<BookItem | null>(null);
  const [categoryPickerBook, setCategoryPickerBook] = useState<BookItem | null>(null);
  const [tagPickerBook, setTagPickerBook] = useState<BookItem | null>(null);

  const [batchMode, setBatchMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return books
      .filter((b) => {
        if (categoryFilter === '__uncategorized__') return !b.category;
        if (categoryFilter !== '__all__') return b.category === categoryFilter;
        return true;
      })
      .filter(
        (b) =>
          !q ||
          b.title.toLowerCase().includes(q) ||
          b.author.toLowerCase().includes(q) ||
          (b.category || '').toLowerCase().includes(q) ||
          b.tags.some((tg) => tg.toLowerCase().includes(q))
      )
      .sort((a, b) => {
        // Pinned books always stay at the top!
        const pinDiff = (b.isPinned ? 1 : 0) - (a.isPinned ? 1 : 0);
        if (pinDiff !== 0) return pinDiff;
        if (sortBy === 'title') return a.title.localeCompare(b.title);
        if (sortBy === 'progress') return b.progress - a.progress;
        if (sortBy === 'recent') return (b.lastReadAt || 0) - (a.lastReadAt || 0);
        return b.addedAt - a.addedAt;
      });
  }, [books, query, categoryFilter, sortBy]);

  const handleExportBookFile = async (book: BookItem) => {
    try {
      const fileName = `${book.title.replace(/[\\/:*?"<>|]/g, '_')}.${book.format}`;
      if (book.isSample && book.inlineChapters) {
        const txt = book.inlineChapters.map((c) => `${c.title}\n\n${c.plainText}`).join('\n\n');
        if (window.reedenAPI) {
          await window.reedenAPI.saveExportFile(`${book.title}.txt`, txt, false);
        } else {
          const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
          const file = new File([blob], `${book.title}.txt`, { type: 'text/plain' });
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({ title: book.title, files: [file] });
          } else {
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${book.title}.txt`;
            a.click();
            URL.revokeObjectURL(url);
          }
        }
        return;
      }

      const bytes = window.reedenAPI
        ? await window.reedenAPI.readBookFile(book.id, book.format)
        : await readBookBinaryIdb(book.id);
      if (!bytes) {
        alert(zh ? '未找到该书籍的本地原文件。' : 'Original book file not found.');
        return;
      }

      if (window.reedenAPI) {
        await window.reedenAPI.saveExportFile(fileName, bytes, true);
      } else {
        const blob = new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], {
          type: 'application/octet-stream',
        });
        const file = new File([blob], fileName, { type: 'application/octet-stream' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({ title: book.title, files: [file] });
        } else {
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = fileName;
          a.click();
          window.setTimeout(() => URL.revokeObjectURL(url), 4000);
        }
      }
    } catch {
      // user cancelled share
    }
  };

  if (isPrivateView && !privateUnlocked) {
    return (
      <div className="h-full flex items-center justify-center p-8">
        <div className="w-full max-w-sm p-7 rounded-2xl bg-[var(--surface)] border border-[var(--border)] shadow-sm text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[var(--brand)]/15 text-[var(--brand)] flex items-center justify-center mx-auto">
            <Lock size={22} />
          </div>
          <h2 className="font-editorial text-xl font-semibold">
            {zh ? '私密书架已锁定' : 'Private Bookshelf Locked'}
          </h2>
          <p className="text-xs text-[var(--muted)]">
            {zh ? '请输入私密书架密码解锁' : 'Enter your PIN to unlock'}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (pinInput === privatePin) {
                setPinError(false);
                onUnlockPrivate();
              } else {
                setPinError(true);
              }
            }}
            className="space-y-3"
          >
            <input
              type="password"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder={zh ? '输入密码' : 'PIN'}
              className="w-full px-3.5 py-2 text-center tracking-widest rounded-xl border border-[var(--border)] bg-[var(--bg)] outline-none focus:border-[var(--brand)]"
            />
            {pinError && <p className="text-xs text-red-500">{zh ? '密码错误' : 'Incorrect PIN'}</p>}
            <button
              type="submit"
              className="w-full py-2 rounded-xl text-xs font-semibold bg-[var(--active-pill)] text-[var(--active-pill-fg)] cursor-pointer"
            >
              {zh ? '解锁私密书架' : 'Unlock'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const deduplicateBooks = () => {
    const seen = new Set<string>();
    const dupIds: string[] = [];
    for (const b of books) {
      const key = `${b.title.trim().toLowerCase()}::${b.author.trim().toLowerCase()}`;
      if (seen.has(key)) dupIds.push(b.id);
      else seen.add(key);
    }
    if (dupIds.length === 0) {
      alert(zh ? '未发现重复书籍！' : 'No duplicate books found!');
    } else {
      onDeleteBooks(dupIds);
      alert(zh ? `已清理 ${dupIds.length} 本重复书籍。` : `Removed ${dupIds.length} duplicate books.`);
    }
  };

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Top Toolbar */}
      <header className="px-4 md:px-7 pt-3 md:pt-5 pb-3 flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--border)]/70 shrink-0">
        <div className="flex items-center gap-2.5">
          <h1 className="font-editorial text-2xl font-semibold tracking-tight">{title}</h1>
          <span className="text-xs text-[var(--muted)] px-2 py-0.5 rounded-full bg-[var(--secondary)]">
            {filtered.length}
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Search Input */}
          <div className="relative">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={zh ? `搜索 ${books.length} 本书籍` : `Search ${books.length} books`}
              className="pl-8 pr-3 py-1.5 w-40 sm:w-48 text-xs rounded-full bg-[var(--surface)] border border-[var(--border)] outline-none focus:border-[var(--brand)]"
            />
          </div>

          {/* Fixed Category Dropdown Filter */}
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded-lg bg-[var(--surface)] border border-[var(--border)] outline-none cursor-pointer"
          >
            <option value="__all__">{zh ? '全部分类' : 'All Categories'}</option>
            {allCategories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
            <option value="__uncategorized__">{zh ? '未分类' : 'Uncategorized'}</option>
          </select>

          {/* Sort */}
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="px-2.5 py-1.5 text-xs rounded-lg bg-[var(--surface)] border border-[var(--border)] outline-none cursor-pointer"
          >
            <option value="added">{zh ? '添加时间' : 'Added'}</option>
            <option value="recent">{zh ? '最近阅读' : 'Recent'}</option>
            <option value="title">{zh ? '书名排序' : 'Title'}</option>
            <option value="progress">{zh ? '阅读进度' : 'Progress'}</option>
          </select>

          {/* View Switcher */}
          <div className="flex items-center rounded-lg bg-[var(--surface)] border border-[var(--border)] p-0.5">
            {(
              [
                { id: 'grid', icon: LayoutGrid, tip: zh ? '网格视图' : 'Grid' },
                { id: 'compact', icon: Grid3X3, tip: zh ? '紧凑网格' : 'Compact' },
                { id: 'list', icon: List, tip: zh ? '列表视图' : 'List' },
                { id: 'card', icon: SquareStack, tip: zh ? '卡片视图' : 'Card' },
                { id: 'spine', icon: Columns3, tip: zh ? '书脊视图' : 'Spine' },
              ] as const
            ).map((v) => {
              const Icon = v.icon;
              return (
                <button
                  key={v.id}
                  onClick={() => onChangeViewMode(v.id)}
                  title={v.tip}
                  className={`p-1.5 rounded-md cursor-pointer transition-colors ${
                    viewMode === v.id
                      ? 'bg-[var(--active-pill)] text-[var(--active-pill-fg)]'
                      : 'text-[var(--muted)] hover:text-[var(--fg)]'
                  }`}
                >
                  <Icon size={13} />
                </button>
              );
            })}
          </div>

          {/* Batch Cleanup */}
          <button
            onClick={() => {
              setBatchMode(!batchMode);
              setSelectedIds([]);
            }}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border cursor-pointer transition-colors ${
              batchMode
                ? 'bg-[var(--brand)] text-white border-[var(--brand)]'
                : 'bg-[var(--surface)] border-[var(--border)] hover:bg-[var(--secondary)]'
            }`}
          >
            <span className="inline-flex items-center gap-1">
              <Sparkles size={12} />
              {t('batchClean', lang)}
            </span>
          </button>

          {/* Scan Folder (Desktop only) */}
          <button
            onClick={onScanFolder}
            title={t('scanFolder', lang)}
            className="hidden md:inline-flex p-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] hover:bg-[var(--secondary)] cursor-pointer"
          >
            <FolderSearch size={14} />
          </button>

          {/* Import Books */}
          <button
            onClick={onImportBooks}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[var(--active-pill)] text-[var(--active-pill-fg)] hover:opacity-90 cursor-pointer"
          >
            <Upload size={13} />
            {t('importBooks', lang)}
          </button>
        </div>
      </header>

      {/* Batch Action Bar */}
      {batchMode && (
        <div className="px-4 md:px-7 py-2.5 bg-[var(--surface)] border-b border-[var(--border)] flex items-center justify-between text-xs shrink-0">
          <div className="flex items-center gap-3">
            <span className="font-semibold">{zh ? `已选 ${selectedIds.length} 本` : `${selectedIds.length} selected`}</span>
            <button
              onClick={() => setSelectedIds(filtered.map((b) => b.id))}
              className="underline text-[var(--muted)] hover:text-[var(--fg)] cursor-pointer"
            >
              {zh ? '全选' : 'Select All'}
            </button>
            <button
              onClick={deduplicateBooks}
              className="px-2.5 py-1 rounded bg-[var(--secondary)] hover:opacity-90 cursor-pointer"
            >
              {zh ? '一键去重' : 'Deduplicate'}
            </button>
          </div>
          <div className="flex items-center gap-2">
            {selectedIds.length > 0 && (
              <>
                <button
                  onClick={() => {
                    selectedIds.forEach((id) => onUpdateBook(id, { status: 'finished', progress: 100 }));
                    setSelectedIds([]);
                  }}
                  className="px-2.5 py-1 rounded bg-[#4E8A5E]/15 text-[#4E8A5E] font-medium cursor-pointer"
                >
                  {zh ? '标记已读完' : 'Mark Finished'}
                </button>
                <button
                  onClick={() => {
                    onDeleteBooks(selectedIds);
                    setSelectedIds([]);
                  }}
                  className="px-2.5 py-1 rounded bg-red-500/15 text-red-600 font-medium cursor-pointer"
                >
                  {zh ? '批量移除' : 'Delete Selected'}
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Bookshelf Content */}
      <div className="flex-1 overflow-y-auto px-4 md:px-7 py-4 md:py-6">
        {filtered.length === 0 ? (
          <div className="h-64 flex flex-col items-center justify-center text-[var(--muted)] space-y-3">
            <BookOpen size={36} className="opacity-35" />
            <p className="text-sm">{zh ? '暂无匹配书籍，点击右上角导入书籍' : 'No matching books found.'}</p>
          </div>
        ) : viewMode === 'list' ? (
          <div className="space-y-1.5">
            {filtered.map((book) => {
              const cover = book.coverDataUrl || generateBookCoverSvg(book.title, book.author, book.coverSeed, book.coverStyle);
              return (
                <div
                  key={book.id}
                  onClick={() => (batchMode ? toggleSelect(book.id) : onOpenBook(book))}
                  className={`flex items-center gap-3.5 p-2.5 rounded-xl border transition-colors cursor-pointer ${
                    selectedIds.includes(book.id)
                      ? 'border-[var(--brand)] bg-[var(--brand)]/8'
                      : 'border-[var(--border)]/60 bg-[var(--surface)] hover:border-[var(--brand)]/40'
                  }`}
                >
                  <img src={cover} alt={book.title} className="w-9 h-13 rounded object-cover shadow-xs shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate flex items-center gap-1.5">
                      {book.isPinned && <Pin size={12} className="text-[var(--brand)] shrink-0" />}
                      <span className="truncate">{book.title}</span>
                    </div>
                    <div className="text-xs text-[var(--muted)] truncate">
                      {book.author} {book.category ? `· ${book.category}` : ''}
                    </div>
                  </div>
                  <div className="text-xs text-[var(--muted)] shrink-0">
                    {book.progress > 0 ? `${book.progress}%` : t('notRead', lang)}
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setMenuBook(book);
                    }}
                    className="p-1.5 rounded-lg text-[var(--muted)] hover:bg-[var(--secondary)] cursor-pointer"
                  >
                    <MoreHorizontal size={16} />
                  </button>
                </div>
              );
            })}
          </div>
        ) : viewMode === 'spine' ? (
          <div className="flex flex-wrap items-end gap-2.5 pt-4 pb-8 border-b-8 border-[var(--border)]">
            {filtered.map((book) => {
              const hues = ['#2C4332', '#8B3E2B', '#2A4352', '#3E2723', '#2F2640', '#7A2323', '#5D4037', '#24344D'];
              const bg = hues[Math.abs(book.coverSeed) % hues.length];
              return (
                <div
                  key={book.id}
                  onClick={() => onOpenBook(book)}
                  style={{ backgroundColor: bg }}
                  className="w-12 h-64 rounded-t-md shadow-md hover:-translate-y-2 transition-transform cursor-pointer flex flex-col items-center justify-between py-4 px-1.5 text-[#F3EDE0] select-none"
                >
                  <span className="text-[9px] uppercase tracking-widest opacity-70">{book.format}</span>
                  <span className="font-editorial text-xs font-semibold truncate max-h-40" style={{ writingMode: 'vertical-rl' }}>
                    {book.title}
                  </span>
                  <span className="text-[9px] opacity-75">{book.progress}%</span>
                </div>
              );
            })}
          </div>
        ) : viewMode === 'card' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((book) => {
              const cover = book.coverDataUrl || generateBookCoverSvg(book.title, book.author, book.coverSeed, book.coverStyle);
              return (
                <div
                  key={book.id}
                  onClick={() => (batchMode ? toggleSelect(book.id) : onOpenBook(book))}
                  className="p-4 rounded-2xl bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--brand)]/50 transition flex gap-4 cursor-pointer relative"
                >
                  <img src={cover} alt={book.title} className="w-20 h-28 rounded-lg object-cover shadow-sm shrink-0" />
                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-1">
                        <h3 className="font-editorial font-semibold text-sm truncate">{book.title}</h3>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setMenuBook(book);
                          }}
                          className="p-1 rounded text-[var(--muted)] hover:bg-[var(--secondary)] cursor-pointer shrink-0"
                        >
                          <MoreHorizontal size={14} />
                        </button>
                      </div>
                      <p className="text-xs text-[var(--muted)] truncate">{book.author}</p>
                      <p className="text-[11px] text-[var(--muted)] line-clamp-2 mt-1.5">
                        {book.description || `${book.format.toUpperCase()} · ${book.category || (zh ? '未分类' : 'Uncategorized')}`}
                      </p>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[var(--muted)]">
                      <span>{book.progress > 0 ? `${book.progress}%` : t('notRead', lang)}</span>
                      <span className="uppercase font-semibold">{book.format}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div
            className={
              viewMode === 'compact'
                ? 'grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-8 gap-4'
                : 'grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 gap-x-4 sm:gap-x-5 gap-y-5'
            }
          >
            {filtered.map((book) => {
              const cover = book.coverDataUrl || generateBookCoverSvg(book.title, book.author, book.coverSeed, book.coverStyle);
              const isSelected = selectedIds.includes(book.id);
              return (
                <div key={book.id} className="group relative">
                  <div
                    onClick={() => (batchMode ? toggleSelect(book.id) : onOpenBook(book))}
                    className={`aspect-[240/340] rounded-lg overflow-hidden shadow-sm border transition-all cursor-pointer relative ${
                      isSelected
                        ? 'ring-2 ring-[var(--brand)] border-[var(--brand)]'
                        : 'border-[var(--border)]/70 group-hover:shadow-md group-hover:-translate-y-0.5'
                    }`}
                  >
                    <img src={cover} alt={book.title} className="w-full h-full object-cover" />
                    {book.isPinned && (
                      <span className="absolute top-1.5 left-1.5 p-1 rounded-md bg-[var(--brand)] text-white shadow-xs">
                        <Pin size={10} />
                      </span>
                    )}
                    {book.progress > 0 && (
                      <div className="absolute bottom-0 left-0 right-0 h-1 bg-black/25">
                        <div className="h-full bg-[var(--brand)]" style={{ width: `${book.progress}%` }} />
                      </div>
                    )}
                    {book.format !== 'epub' && (
                      <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-black/65 text-white backdrop-blur-xs">
                        {book.format}
                      </span>
                    )}
                  </div>

                  {/* Book Title, Status & "..." Trigger */}
                  <div className="mt-2 flex items-start justify-between gap-1">
                    <div onClick={() => onOpenBook(book)} className="min-w-0 flex-1 cursor-pointer">
                      <div className="text-[12px] font-medium leading-snug line-clamp-2 text-[var(--fg)]">
                        {book.title}
                      </div>
                      <div className="text-[11px] text-[var(--muted)] mt-0.5 truncate">
                        {book.progress > 0 ? `${book.progress}%` : zh ? '未读过' : 'Not Read'}
                        {book.category ? ` · ${book.category}` : ''}
                      </div>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setMenuBook(book);
                      }}
                      className="p-1 rounded text-[var(--muted)] hover:text-[var(--fg)] hover:bg-[var(--secondary)] cursor-pointer shrink-0"
                    >
                      <MoreHorizontal size={15} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Official Reeden-Style Rich Book Action Sheet / Popover Modal */}
      {menuBook && (
        <div
          onClick={() => setMenuBook(null)}
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-3 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs rounded-2xl bg-[var(--surface)] border border-[var(--border)] shadow-2xl overflow-hidden text-[13px]"
            style={{ marginBottom: 'env(safe-area-inset-bottom)' }}
          >
            <div className="px-4 py-3 border-b border-[var(--border)] flex items-center justify-between gap-2 bg-[var(--sidebar)]">
              <span className="font-semibold truncate text-xs">{menuBook.title}</span>
              <button onClick={() => setMenuBook(null)} className="p-1 rounded hover:bg-[var(--secondary)] cursor-pointer">
                <X size={14} />
              </button>
            </div>

            <div className="py-1.5 divide-y divide-[var(--border)]/60">
              <div className="py-1">
                <button
                  onClick={() => {
                    setInfoBook(menuBook);
                    setMenuBook(null);
                  }}
                  className="w-full px-4 py-2.5 text-left hover:bg-[var(--secondary)] flex items-center gap-3 cursor-pointer"
                >
                  <Info size={16} /> {zh ? '信息' : 'Book Info'}
                </button>
                <button
                  onClick={() => {
                    setEditingBook({ ...menuBook });
                    setMenuBook(null);
                  }}
                  className="w-full px-4 py-2.5 text-left hover:bg-[var(--secondary)] flex items-center gap-3 cursor-pointer"
                >
                  <Edit3 size={16} /> {zh ? '编辑信息' : 'Edit Metadata'}
                </button>
                <button
                  onClick={() => {
                    onUpdateBook(menuBook.id, { isPinned: !menuBook.isPinned });
                    setMenuBook(null);
                  }}
                  className="w-full px-4 py-2.5 text-left hover:bg-[var(--secondary)] flex items-center gap-3 cursor-pointer"
                >
                  {menuBook.isPinned ? <PinOff size={16} /> : <Pin size={16} />}
                  {menuBook.isPinned ? (zh ? '取消置顶' : 'Unpin') : zh ? '置顶' : 'Pin to Top'}
                </button>
                <button
                  onClick={() => {
                    const target = menuBook;
                    setMenuBook(null);
                    handleExportBookFile(target);
                  }}
                  className="w-full px-4 py-2.5 text-left hover:bg-[var(--secondary)] flex items-center gap-3 cursor-pointer"
                >
                  <Share size={16} /> {zh ? '导出' : 'Export File'}
                </button>
              </div>

              <div className="py-1">
                <button
                  onClick={() => {
                    setCategoryPickerBook(menuBook);
                    setMenuBook(null);
                  }}
                  className="w-full px-4 py-2.5 text-left hover:bg-[var(--secondary)] flex items-center justify-between cursor-pointer"
                >
                  <span className="flex items-center gap-3">
                    <Folder size={16} /> {zh ? '分类' : 'Category'}
                  </span>
                  <span className="text-xs text-[var(--muted)] truncate max-w-[110px]">
                    {menuBook.category || (zh ? '未分类' : 'None')}
                  </span>
                </button>
                <button
                  onClick={() => {
                    setTagPickerBook(menuBook);
                    setMenuBook(null);
                  }}
                  className="w-full px-4 py-2.5 text-left hover:bg-[var(--secondary)] flex items-center justify-between cursor-pointer"
                >
                  <span className="flex items-center gap-3">
                    <Hash size={16} /> {zh ? '标签' : 'Tags'}
                  </span>
                  <span className="text-xs text-[var(--muted)]">{menuBook.tags.length}</span>
                </button>
                <button
                  onClick={() => {
                    const isDone = menuBook.status === 'finished';
                    onUpdateBook(menuBook.id, {
                      status: isDone ? 'unread' : 'finished',
                      progress: isDone ? 0 : 100,
                    });
                    setMenuBook(null);
                  }}
                  className="w-full px-4 py-2.5 text-left hover:bg-[var(--secondary)] flex items-center gap-3 cursor-pointer"
                >
                  <CheckCircle2 size={16} />
                  {menuBook.status === 'finished'
                    ? zh
                      ? '标记为未读'
                      : 'Mark Unread'
                    : zh
                    ? '标记为已读完'
                    : 'Mark Finished'}
                </button>
                <button
                  onClick={() => {
                    onUpdateBook(menuBook.id, { isPrivate: !menuBook.isPrivate });
                    setMenuBook(null);
                  }}
                  className="w-full px-4 py-2.5 text-left hover:bg-[var(--secondary)] flex items-center gap-3 cursor-pointer"
                >
                  {menuBook.isPrivate ? <Unlock size={16} /> : <Lock size={16} />}
                  {menuBook.isPrivate
                    ? zh
                      ? '移出私密书架'
                      : 'Move to Public'
                    : zh
                    ? '移入私密书架'
                    : 'Move to Private'}
                </button>
              </div>

              <div className="py-1">
                <button
                  onClick={() => {
                    onDeleteBooks([menuBook.id]);
                    setMenuBook(null);
                  }}
                  className="w-full px-4 py-2.5 text-left text-red-600 hover:bg-red-500/10 flex items-center gap-3 cursor-pointer font-medium"
                >
                  <Trash2 size={16} /> {zh ? '移除' : 'Remove'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Book Info Modal */}
      {infoBook && (
        <div
          onClick={() => setInfoBook(null)}
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-[var(--surface)] border border-[var(--border)] shadow-2xl p-5 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-editorial text-base font-semibold">{zh ? '书籍详情信息' : 'Book Details'}</h3>
              <button onClick={() => setInfoBook(null)} className="p-1 rounded hover:bg-[var(--secondary)] cursor-pointer">
                <X size={15} />
              </button>
            </div>
            <div className="space-y-2 leading-relaxed">
              <div><span className="text-[var(--muted)]">{zh ? '书名：' : 'Title: '}</span>{infoBook.title}</div>
              <div><span className="text-[var(--muted)]">{zh ? '作者：' : 'Author: '}</span>{infoBook.author}</div>
              <div><span className="text-[var(--muted)]">{zh ? '格式：' : 'Format: '}</span>{infoBook.format.toUpperCase()}</div>
              <div>
                <span className="text-[var(--muted)]">{zh ? '文件大小：' : 'Size: '}</span>
                {(infoBook.fileSize / 1048576).toFixed(2)} MB
              </div>
              <div>
                <span className="text-[var(--muted)]">{zh ? '分类：' : 'Category: '}</span>
                {infoBook.category || (zh ? '未分类' : 'Uncategorized')}
              </div>
              <div><span className="text-[var(--muted)]">{zh ? '阅读进度：' : 'Progress: '}</span>{infoBook.progress}%</div>
              <div>
                <span className="text-[var(--muted)]">{zh ? '导入时间：' : 'Added: '}</span>
                {new Date(infoBook.addedAt).toLocaleString()}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Fixed Category Selection Modal */}
      {categoryPickerBook && (
        <div
          onClick={() => setCategoryPickerBook(null)}
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs rounded-2xl bg-[var(--surface)] border border-[var(--border)] shadow-2xl p-5 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-editorial text-base font-semibold">{zh ? '选择书籍分类' : 'Select Category'}</h3>
              <button onClick={() => setCategoryPickerBook(null)} className="p-1 rounded hover:bg-[var(--secondary)] cursor-pointer">
                <X size={15} />
              </button>
            </div>

            <div className="space-y-1.5 max-h-64 overflow-y-auto">
              {allCategories.map((cat) => {
                const active = categoryPickerBook.category === cat;
                return (
                  <button
                    key={cat}
                    onClick={() => {
                      onUpdateBook(categoryPickerBook.id, { category: cat });
                      setCategoryPickerBook(null);
                    }}
                    className={`w-full px-3.5 py-2.5 rounded-xl border flex items-center justify-between cursor-pointer ${
                      active ? 'border-[var(--brand)] bg-[var(--brand)]/10 text-[var(--brand)] font-semibold' : 'border-[var(--border)] bg-[var(--bg)]'
                    }`}
                  >
                    <span>{cat}</span>
                    {active && <Check size={14} />}
                  </button>
                );
              })}
              <button
                onClick={() => {
                  onUpdateBook(categoryPickerBook.id, { category: '' });
                  setCategoryPickerBook(null);
                }}
                className="w-full px-3.5 py-2 rounded-xl border border-dashed border-[var(--border)] text-[var(--muted)] cursor-pointer"
              >
                {zh ? '设为未分类' : 'Clear Category'}
              </button>
            </div>

            <button
              onClick={() => {
                setCategoryPickerBook(null);
                onOpenCategoryManager();
              }}
              className="w-full py-2 rounded-xl bg-[var(--secondary)] font-medium cursor-pointer"
            >
              {zh ? '前往「分类管理」增删分类 →' : 'Manage Categories →'}
            </button>
          </div>
        </div>
      )}

      {/* Tag Picker Modal */}
      {tagPickerBook && (
        <div
          onClick={() => setTagPickerBook(null)}
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs rounded-2xl bg-[var(--surface)] border border-[var(--border)] shadow-2xl p-5 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-editorial text-base font-semibold">{zh ? '选择书籍标签' : 'Manage Tags'}</h3>
              <button onClick={() => setTagPickerBook(null)} className="p-1 rounded hover:bg-[var(--secondary)] cursor-pointer">
                <X size={15} />
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {allTags.map((tg) => {
                const active = tagPickerBook.tags.includes(tg);
                return (
                  <button
                    key={tg}
                    onClick={() => {
                      const nextTags = active
                        ? tagPickerBook.tags.filter((x) => x !== tg)
                        : [...tagPickerBook.tags, tg];
                      setTagPickerBook({ ...tagPickerBook, tags: nextTags });
                      onUpdateBook(tagPickerBook.id, { tags: nextTags });
                    }}
                    className={`px-3 py-1.5 rounded-full border cursor-pointer ${
                      active
                        ? 'bg-[var(--active-pill)] text-[var(--active-pill-fg)] border-transparent'
                        : 'border-[var(--border)] text-[var(--muted)]'
                    }`}
                  >
                    # {tg}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Edit Metadata Modal (Title, Author, Description, Fixed Category Dropdown, Status) */}
      {editingBook && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[var(--surface)] border border-[var(--border)] shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-editorial text-lg font-semibold">
                {zh ? '编辑书籍信息' : 'Edit Book Metadata'}
              </h3>
              <button onClick={() => setEditingBook(null)} className="p-1 rounded hover:bg-[var(--secondary)] cursor-pointer">
                <X size={16} />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[var(--muted)] mb-1">{zh ? '书名' : 'Title'}</label>
                <input
                  value={editingBook.title}
                  onChange={(e) => setEditingBook({ ...editingBook, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] outline-none"
                />
              </div>
              <div>
                <label className="block text-[var(--muted)] mb-1">{zh ? '作者' : 'Author'}</label>
                <input
                  value={editingBook.author}
                  onChange={(e) => setEditingBook({ ...editingBook, author: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] outline-none"
                />
              </div>
              <div>
                <label className="block text-[var(--muted)] mb-1">{zh ? '简介' : 'Description'}</label>
                <textarea
                  rows={2}
                  value={editingBook.description || ''}
                  onChange={(e) => setEditingBook({ ...editingBook, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] outline-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[var(--muted)] mb-1">{zh ? '所属分类（固定选择）' : 'Category'}</label>
                  <select
                    value={editingBook.category}
                    onChange={(e) => setEditingBook({ ...editingBook, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] outline-none"
                  >
                    <option value="">{zh ? '未分类' : 'Uncategorized'}</option>
                    {allCategories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[var(--muted)] mb-1">{zh ? '阅读状态' : 'Status'}</label>
                  <select
                    value={editingBook.status}
                    onChange={(e) => setEditingBook({ ...editingBook, status: e.target.value as BookStatus })}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] outline-none"
                  >
                    <option value="unread">{zh ? '未读' : 'Unread'}</option>
                    <option value="reading">{zh ? '在读' : 'Reading'}</option>
                    <option value="to_read">{zh ? '想读' : 'To Read'}</option>
                    <option value="finished">{zh ? '已读完' : 'Finished'}</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setEditingBook(null)}
                className="px-4 py-2 rounded-xl text-xs border border-[var(--border)] cursor-pointer"
              >
                {zh ? '取消' : 'Cancel'}
              </button>
              <button
                onClick={() => {
                  onUpdateBook(editingBook.id, {
                    title: editingBook.title,
                    author: editingBook.author,
                    description: editingBook.description,
                    category: editingBook.category,
                    status: editingBook.status,
                  });
                  setEditingBook(null);
                }}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--active-pill)] text-[var(--active-pill-fg)] cursor-pointer"
              >
                {zh ? '保存' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
