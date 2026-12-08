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
  Globe,
} from 'lucide-react';
import { BookItem, BookshelfViewMode, BookStatus, Language } from '../types';
import { generateBookCoverSvg } from '../utils/coverGenerator';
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
  onOpenOpds: () => void;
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
  onOpenOpds,
}) => {
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<'added' | 'recent' | 'title' | 'progress'>('added');
  const [menuBookId, setMenuBookId] = useState<string | null>(null);
  const [editingBook, setEditingBook] = useState<BookItem | null>(null);
  const [batchMode, setBatchMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return books
      .filter((b) => !q || b.title.toLowerCase().includes(q) || b.author.toLowerCase().includes(q) || b.tags.some((tg) => tg.toLowerCase().includes(q)))
      .sort((a, b) => {
        if (sortBy === 'title') return a.title.localeCompare(b.title);
        if (sortBy === 'progress') return b.progress - a.progress;
        if (sortBy === 'recent') return (b.lastReadAt || 0) - (a.lastReadAt || 0);
        return b.addedAt - a.addedAt;
      });
  }, [books, query, sortBy]);

  if (isPrivateView && !privateUnlocked) {
    return (
      <div className="h-full flex items-center justify-center p-8">
        <div className="w-full max-w-sm p-7 rounded-2xl bg-[var(--surface)] border border-[var(--border)] shadow-sm text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[var(--brand)]/15 text-[var(--brand)] flex items-center justify-center mx-auto">
            <Lock size={22} />
          </div>
          <h2 className="font-editorial text-xl font-semibold">
            {lang === 'zh' ? '私密书架已锁定' : 'Private Bookshelf Locked'}
          </h2>
          <p className="text-xs text-[var(--muted)]">
            {lang === 'zh' ? `请输入私密密码解锁（默认 ${privatePin}）` : `Enter your PIN to unlock (default ${privatePin})`}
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
              placeholder="PIN"
              className="w-full px-3.5 py-2 text-center tracking-widest rounded-xl border border-[var(--border)] bg-[var(--bg)] outline-none focus:border-[var(--brand)]"
            />
            {pinError && <p className="text-xs text-red-500">{lang === 'zh' ? '密码错误' : 'Incorrect PIN'}</p>}
            <button
              type="submit"
              className="w-full py-2 rounded-xl text-xs font-semibold bg-[var(--active-pill)] text-[var(--active-pill-fg)] cursor-pointer"
            >
              {lang === 'zh' ? '解锁私密书架' : 'Unlock'}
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
      alert(lang === 'zh' ? '未发现重复书籍！' : 'No duplicate books found!');
    } else {
      onDeleteBooks(dupIds);
      alert(lang === 'zh' ? `已清理 ${dupIds.length} 本重复书籍。` : `Removed ${dupIds.length} duplicate books.`);
    }
  };

  return (
    <div className="h-full flex flex-col overflow-hidden" onClick={() => setMenuBookId(null)}>
      {/* Top Toolbar */}
      <header className="px-4 md:px-7 pt-3 md:pt-5 pb-3 flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--border)]/70 shrink-0">
        <div className="flex items-center gap-3">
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
              placeholder={
                lang === 'zh' ? `搜索 ${books.length} 本书籍` : `Search ${books.length} books`
              }
              className="pl-8 pr-3 py-1.5 w-48 text-xs rounded-full bg-[var(--surface)] border border-[var(--border)] outline-none focus:border-[var(--brand)]"
            />
          </div>

          {/* Sort */}
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="px-2.5 py-1.5 text-xs rounded-lg bg-[var(--surface)] border border-[var(--border)] outline-none cursor-pointer"
          >
            <option value="added">{lang === 'zh' ? '添加时间' : 'Added'}</option>
            <option value="recent">{lang === 'zh' ? '最近阅读' : 'Recent'}</option>
            <option value="title">{lang === 'zh' ? '书名' : 'Title'}</option>
            <option value="progress">{lang === 'zh' ? '进度' : 'Progress'}</option>
          </select>

          {/* View Switcher (5 Reeden Views) */}
          <div className="flex items-center rounded-lg bg-[var(--surface)] border border-[var(--border)] p-0.5">
            {(
              [
                { id: 'grid', icon: LayoutGrid, tip: 'Grid' },
                { id: 'compact', icon: Grid3X3, tip: 'Compact' },
                { id: 'list', icon: List, tip: 'List' },
                { id: 'card', icon: SquareStack, tip: 'Card' },
                { id: 'spine', icon: Columns3, tip: 'Spine' },
              ] as const
            ).map((v) => {
              const Icon = v.icon;
              return (
                <button
                  key={v.id}
                  onClick={() => onChangeViewMode(v.id)}
                  title={v.tip}
                  className={`p-1.5 rounded-md cursor-pointer transition-colors ${
                    viewMode === v.id ? 'bg-[var(--active-pill)] text-[var(--active-pill-fg)]' : 'text-[var(--muted)] hover:text-[var(--fg)]'
                  }`}
                >
                  <Icon size={13} />
                </button>
              );
            })}
          </div>

          {/* Batch Cleanup Pro */}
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

          {/* OPDS */}
          <button
            onClick={onOpenOpds}
            className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--surface)] border border-[var(--border)] hover:bg-[var(--secondary)] cursor-pointer inline-flex items-center gap-1"
          >
            <Globe size={12} />
            OPDS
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
        <div className="px-7 py-2.5 bg-[var(--surface)] border-b border-[var(--border)] flex items-center justify-between text-xs shrink-0">
          <div className="flex items-center gap-3">
            <span className="font-semibold">
              {lang === 'zh' ? `已选 ${selectedIds.length} 本` : `${selectedIds.length} selected`}
            </span>
            <button
              onClick={() => setSelectedIds(filtered.map((b) => b.id))}
              className="underline text-[var(--muted)] hover:text-[var(--fg)] cursor-pointer"
            >
              {lang === 'zh' ? '全选' : 'Select All'}
            </button>
            <button
              onClick={deduplicateBooks}
              className="px-2.5 py-1 rounded bg-[var(--secondary)] hover:opacity-90 cursor-pointer"
            >
              {lang === 'zh' ? '一键去重' : 'Deduplicate'}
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
                  {lang === 'zh' ? '标记已读完' : 'Mark Finished'}
                </button>
                <button
                  onClick={() => {
                    onDeleteBooks(selectedIds);
                    setSelectedIds([]);
                  }}
                  className="px-2.5 py-1 rounded bg-red-500/15 text-red-600 font-medium cursor-pointer"
                >
                  {lang === 'zh' ? '批量删除' : 'Delete Selected'}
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
            <p className="text-sm">{lang === 'zh' ? '暂无书籍，点击右上角导入 EPUB / PDF / TXT / MOBI / CBZ' : 'No books yet. Import EPUB, PDF, TXT, MOBI, or CBZ files.'}</p>
          </div>
        ) : viewMode === 'list' ? (
          <div className="space-y-1.5">
            {filtered.map((book) => {
              const cover = book.coverDataUrl || generateBookCoverSvg(book.title, book.author, book.coverSeed, book.coverStyle);
              return (
                <div
                  key={book.id}
                  onClick={() => (batchMode ? toggleSelect(book.id) : onOpenBook(book))}
                  className={`flex items-center gap-4 p-2.5 rounded-xl border transition-colors cursor-pointer ${
                    selectedIds.includes(book.id)
                      ? 'border-[var(--brand)] bg-[var(--brand)]/8'
                      : 'border-[var(--border)]/60 bg-[var(--surface)] hover:border-[var(--brand)]/40'
                  }`}
                >
                  <img src={cover} alt={book.title} className="w-9 h-13 rounded object-cover shadow-xs" />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{book.title}</div>
                    <div className="text-xs text-[var(--muted)] truncate">{book.author}</div>
                  </div>
                  <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-[var(--secondary)] text-[var(--muted)]">
                    {book.format}
                  </span>
                  <div className="w-24 text-right text-xs text-[var(--muted)]">
                    {book.progress > 0 ? `${book.progress}%` : t('notRead', lang)}
                  </div>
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
                  <span
                    className="font-editorial text-xs font-semibold truncate max-h-40"
                    style={{ writingMode: 'vertical-rl' }}
                  >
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
                  className="p-4 rounded-2xl bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--brand)]/50 transition flex gap-4 cursor-pointer"
                >
                  <img src={cover} alt={book.title} className="w-20 h-28 rounded-lg object-cover shadow-sm shrink-0" />
                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <h3 className="font-editorial font-semibold text-sm truncate">{book.title}</h3>
                      <p className="text-xs text-[var(--muted)] truncate">{book.author}</p>
                      <p className="text-[11px] text-[var(--muted)] line-clamp-2 mt-1.5">
                        {book.description || `${book.format.toUpperCase()} · ${book.category}`}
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
                : 'grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 gap-x-5 gap-y-6'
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

                  {/* Book Title & Status Row (Exact Reeden macOS look) */}
                  <div className="mt-2 flex items-start justify-between gap-1">
                    <div
                      onClick={() => onOpenBook(book)}
                      className="min-w-0 flex-1 cursor-pointer"
                    >
                      <div className="text-[12px] font-medium leading-snug line-clamp-2 text-[var(--fg)]">
                        {book.title}
                      </div>
                      <div className="text-[11px] text-[var(--muted)] mt-0.5">
                        {book.progress > 0 ? `${book.progress}%` : t('notRead', lang)}
                      </div>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setMenuBookId(menuBookId === book.id ? null : book.id);
                      }}
                      className="p-1 rounded text-[var(--muted)] hover:text-[var(--fg)] hover:bg-[var(--secondary)] cursor-pointer"
                    >
                      <MoreHorizontal size={14} />
                    </button>
                  </div>

                  {/* Context Dropdown */}
                  {menuBookId === book.id && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute right-0 top-full mt-1 z-30 w-44 rounded-xl bg-[var(--surface)] border border-[var(--border)] shadow-xl py-1 text-xs"
                    >
                      <button
                        onClick={() => {
                          setMenuBookId(null);
                          onOpenBook(book);
                        }}
                        className="w-full px-3 py-1.5 text-left hover:bg-[var(--secondary)] flex items-center gap-2 cursor-pointer"
                      >
                        <BookOpen size={13} /> {lang === 'zh' ? '开始阅读' : 'Read Now'}
                      </button>
                      <button
                        onClick={() => {
                          setEditingBook(book);
                          setMenuBookId(null);
                        }}
                        className="w-full px-3 py-1.5 text-left hover:bg-[var(--secondary)] flex items-center gap-2 cursor-pointer"
                      >
                        <Edit3 size={13} /> {lang === 'zh' ? '编辑信息 / 标签' : 'Edit Metadata'}
                      </button>
                      <button
                        onClick={() => {
                          onUpdateBook(book.id, { status: 'finished', progress: 100 });
                          setMenuBookId(null);
                        }}
                        className="w-full px-3 py-1.5 text-left hover:bg-[var(--secondary)] flex items-center gap-2 cursor-pointer"
                      >
                        <CheckCircle2 size={13} /> {lang === 'zh' ? '标记已读完' : 'Mark Finished'}
                      </button>
                      <button
                        onClick={() => {
                          onUpdateBook(book.id, { isPrivate: !book.isPrivate });
                          setMenuBookId(null);
                        }}
                        className="w-full px-3 py-1.5 text-left hover:bg-[var(--secondary)] flex items-center gap-2 cursor-pointer"
                      >
                        {book.isPrivate ? <Unlock size={13} /> : <Lock size={13} />}
                        {book.isPrivate
                          ? lang === 'zh'
                            ? '移出私密书架'
                            : 'Move to Public'
                          : lang === 'zh'
                          ? '移入私密书架'
                          : 'Move to Private'}
                      </button>
                      <div className="my-1 border-t border-[var(--border)]" />
                      <button
                        onClick={() => {
                          onDeleteBooks([book.id]);
                          setMenuBookId(null);
                        }}
                        className="w-full px-3 py-1.5 text-left text-red-600 hover:bg-red-500/10 flex items-center gap-2 cursor-pointer"
                      >
                        <Trash2 size={13} /> {lang === 'zh' ? '删除书籍' : 'Delete Book'}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Edit Metadata Modal */}
      {editingBook && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[var(--surface)] border border-[var(--border)] shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-editorial text-lg font-semibold">
                {lang === 'zh' ? '编辑书籍信息' : 'Edit Book Metadata'}
              </h3>
              <button onClick={() => setEditingBook(null)} className="p-1 rounded hover:bg-[var(--secondary)] cursor-pointer">
                <X size={16} />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[var(--muted)] mb-1">{lang === 'zh' ? '书名' : 'Title'}</label>
                <input
                  value={editingBook.title}
                  onChange={(e) => setEditingBook({ ...editingBook, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] outline-none"
                />
              </div>
              <div>
                <label className="block text-[var(--muted)] mb-1">{lang === 'zh' ? '作者' : 'Author'}</label>
                <input
                  value={editingBook.author}
                  onChange={(e) => setEditingBook({ ...editingBook, author: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[var(--muted)] mb-1">{lang === 'zh' ? '分类' : 'Category'}</label>
                  <select
                    value={editingBook.category}
                    onChange={(e) => setEditingBook({ ...editingBook, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] outline-none"
                  >
                    {allCategories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[var(--muted)] mb-1">{lang === 'zh' ? '阅读状态' : 'Status'}</label>
                  <select
                    value={editingBook.status}
                    onChange={(e) => setEditingBook({ ...editingBook, status: e.target.value as BookStatus })}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] outline-none"
                  >
                    <option value="unread">Unread</option>
                    <option value="reading">Reading</option>
                    <option value="to_read">To Read</option>
                    <option value="finished">Finished</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-[var(--muted)] mb-1">{lang === 'zh' ? '标签' : 'Tags'}</label>
                <div className="flex flex-wrap gap-1.5">
                  {allTags.map((tg) => {
                    const active = editingBook.tags.includes(tg);
                    return (
                      <button
                        key={tg}
                        type="button"
                        onClick={() =>
                          setEditingBook({
                            ...editingBook,
                            tags: active ? editingBook.tags.filter((x) => x !== tg) : [...editingBook.tags, tg],
                          })
                        }
                        className={`px-2.5 py-1 rounded-full border cursor-pointer ${
                          active
                            ? 'bg-[var(--active-pill)] text-[var(--active-pill-fg)] border-transparent'
                            : 'border-[var(--border)] text-[var(--muted)]'
                        }`}
                      >
                        {tg}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setEditingBook(null)}
                className="px-4 py-1.5 rounded-lg text-xs border border-[var(--border)] cursor-pointer"
              >
                {lang === 'zh' ? '取消' : 'Cancel'}
              </button>
              <button
                onClick={() => {
                  onUpdateBook(editingBook.id, {
                    title: editingBook.title,
                    author: editingBook.author,
                    category: editingBook.category,
                    status: editingBook.status,
                    tags: editingBook.tags,
                  });
                  setEditingBook(null);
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
