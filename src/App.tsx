import React, { useEffect, useMemo, useRef, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import { Filesystem } from '@capacitor/filesystem';
import {
  AnnotationItem,
  AppSettings,
  BookFormat,
  BookItem,
  BookmarkItem,
  CustomFont,
  LibraryState,
  ReaderSettings,
  VocabItem,
} from './types';
import { createDefaultState } from './data/sampleBooks';
import { parseBookBuffer } from './engines/bookParser';
import { MeSubPage, NavDestination, Sidebar } from './components/Sidebar';
import { MobileBottomBar } from './components/MobileBottomBar';
import { HomeView } from './components/HomeView';
import { BookshelfView } from './components/BookshelfView';
import { StatisticsView } from './components/StatisticsView';
import { MeView } from './components/MeView';
import { ReaderView } from './components/reader/ReaderView';
import { useEdgeSwipeBack } from './utils/useEdgeSwipeBack';
import {
  deleteBookBinaryIdb,
  loadLocalState,
  saveBookBinaryIdb,
  saveLocalState,
} from './utils/mobileStorage';

export function App() {
  const [state, setState] = useState<LibraryState>(() => createDefaultState());
  const [loaded, setLoaded] = useState(false);
  const [nav, setNav] = useState<NavDestination>({ type: 'library', filter: 'all' });
  const [navHistory, setNavHistory] = useState<NavDestination[]>([]);
  const [activeBookId, setActiveBookId] = useState<string | null>(null);
  const [privateUnlocked, setPrivateUnlocked] = useState(false);
  const [customFonts, setCustomFonts] = useState<CustomFont[]>([]);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const handledUrlsRef = useRef<Set<string>>(new Set());

  const navigateTo = (next: NavDestination) => {
    setNav((cur) => {
      if (JSON.stringify(cur) !== JSON.stringify(next)) {
        setNavHistory((h) => [...h.slice(-15), cur]);
      }
      return next;
    });
  };

  // Global left-edge swipe-right back across top-level views when Reader & Me sub-pages aren't handling it
  useEdgeSwipeBack(
    !activeBookId && !(nav.type === 'me' && nav.subPage && nav.subPage !== 'hub') && navHistory.length > 0,
    () => {
      setNavHistory((h) => {
        if (h.length === 0) return h;
        const prev = h[h.length - 1];
        setNav(prev);
        return h.slice(0, -1);
      });
    }
  );

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg((cur) => (cur === msg ? null : cur)), 3800);
  };

  // Load persisted local-first library state + custom fonts
  useEffect(() => {
    (async () => {
      try {
        const saved = window.reedenAPI ? await window.reedenAPI.loadState() : loadLocalState();
        if (saved && saved.books && saved.books.length > 0) {
          // Strip legacy demo mock sessions (sess_0 .. sess_28) so statistics reflect 100% real usage
          const realSessions = (saved.readingSessions || []).filter(
            (s) => !/^sess_\d{1,2}$/.test(s.id)
          );
          setState((prev) => ({
            ...prev,
            ...saved,
            readingSessions: realSessions,
            readerSettings: {
              ...prev.readerSettings,
              ...(saved.readerSettings || {}),
              readingMode:
                saved.readerSettings?.readingMode === 'two-page'
                  ? 'single'
                  : saved.readerSettings?.readingMode || prev.readerSettings.readingMode,
            },
            appSettings: {
              ...prev.appSettings,
              ...(saved.appSettings || {}),
              ai: { ...prev.appSettings.ai, ...(saved.appSettings?.ai || {}) },
              tts: { ...prev.appSettings.tts!, ...(saved.appSettings?.tts || {}) },
              sync: { ...prev.appSettings.sync, ...(saved.appSettings?.sync || {}) },
            },
          }));
        }
        const fonts = await window.reedenAPI?.listCustomFonts();
        if (fonts) setCustomFonts(fonts);
      } catch {
        // Fallback to default state
      } finally {
        setLoaded(true);
      }
    })();
  }, []);

  // Inject @font-face for imported custom fonts
  useEffect(() => {
    const id = 'reeden-custom-fonts';
    let el = document.getElementById(id) as HTMLStyleElement | null;
    if (!el) {
      el = document.createElement('style');
      el.id = id;
      document.head.appendChild(el);
    }
    el.textContent = customFonts
      .map((f) => `@font-face { font-family: "${f.name}"; src: url("${f.dataUrl}"); }`)
      .join('\n');
  }, [customFonts]);

  // Persist state whenever it changes
  useEffect(() => {
    if (!loaded) return;
    const timer = window.setTimeout(() => {
      if (window.reedenAPI) {
        window.reedenAPI.saveState(state);
      } else {
        saveLocalState(state);
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [state, loaded]);

  // Apply light / dark class on root
  const isDark = state.appSettings.appearance === 'dark';
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  const lang = state.appSettings.language;

  // Import books helper
  const ingestImportedFiles = async (
    files: Array<{ id: string; fileName: string; ext: string; fileSize: number; data: Uint8Array }>
  ) => {
    if (!files || files.length === 0) return;
    const newBooks: BookItem[] = [];
    for (const f of files) {
      const format = f.ext as BookFormat;
      let title = f.fileName;
      let author = 'Unknown';
      let coverDataUrl: string | undefined;
      let description: string | undefined;
      let wordCount = f.fileSize;
      try {
        if (format !== 'pdf') {
          const parsed = await parseBookBuffer(f.data, format, f.fileName);
          if (parsed.title) title = parsed.title;
          if (parsed.author) author = parsed.author;
          if (parsed.coverDataUrl) coverDataUrl = parsed.coverDataUrl;
          if (parsed.description) description = parsed.description;
          if (parsed.wordCount) wordCount = parsed.wordCount;
        }
      } catch {
        // Keep filename fallback
      }
      newBooks.push({
        id: f.id,
        title,
        author,
        format,
        fileSize: f.fileSize,
        addedAt: Date.now(),
        progress: 0,
        currentChapterIndex: 0,
        currentPage: 1,
        totalPages: 1,
        status: 'unread',
        shelved: true,
        isPrivate: false,
        tags: [],
        category: format === 'cbz' || format === 'cbr' ? 'Comics' : 'Fiction',
        description,
        coverDataUrl,
        coverSeed: Math.floor(Math.random() * 100),
        coverStyle: /[\u4e00-\u9fff]/.test(title) ? 'chinese' : 'geometric',
        wordCount,
      });
    }
    setState((prev) => ({ ...prev, books: [...newBooks, ...prev.books] }));
    if (newBooks.length > 0) {
      setNav({ type: 'library', filter: 'all' });
      showToast(
        newBooks.length === 1
          ? `已导入：《${newBooks[0].title}》`
          : `已成功导入 ${newBooks.length} 本书籍`
      );
    }
  };

  // Handle iOS "Open In..." (WeChat, Files, Safari, AirDrop)
  const handleIncomingFileUrl = async (rawUrl?: string) => {
    if (!rawUrl || handledUrlsRef.current.has(rawUrl)) return;
    if (!rawUrl.startsWith('file://') && !rawUrl.startsWith('/')) return;
    handledUrlsRef.current.add(rawUrl);
    try {
      const cleanUrl = rawUrl.split('?')[0];
      const rawName = decodeURIComponent(cleanUrl.split('/').pop() || 'ImportedBook.epub');
      const parts = rawName.split('.');
      const ext = (parts.length > 1 ? parts.pop()! : 'epub').toLowerCase();
      const fileName = parts.join('.') || rawName;

      const fileRes = await Filesystem.readFile({ path: rawUrl });
      let bytes: Uint8Array;
      if (typeof fileRes.data === 'string') {
        const binStr = atob(fileRes.data);
        bytes = new Uint8Array(binStr.length);
        for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
      } else {
        bytes = new Uint8Array(await fileRes.data.arrayBuffer());
      }

      const id = `book_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      await saveBookBinaryIdb(id, bytes);
      await ingestImportedFiles([{ id, fileName, ext, fileSize: bytes.length, data: bytes }]);
    } catch (err: any) {
      showToast(`导入失败: ${err?.message || '无法读取文件'}`);
    }
  };

  useEffect(() => {
    if (window.reedenAPI) return; // Desktop Electron doesn't use Capacitor App listener
    let removeListener: (() => void) | undefined;
    (async () => {
      try {
        const launch = await CapApp.getLaunchUrl();
        if (launch?.url) await handleIncomingFileUrl(launch.url);
        const listener = await CapApp.addListener('appUrlOpen', (ev) => {
          if (ev?.url) handleIncomingFileUrl(ev.url);
        });
        removeListener = () => listener.remove();
      } catch {
        // Running in plain web browser without Capacitor native bridge
      }
    })();
    return () => {
      removeListener?.();
    };
  }, []);

  const handleImportBooks = async () => {
    if (window.reedenAPI) {
      const files = await window.reedenAPI.openBooksDialog();
      await ingestImportedFiles(files);
    } else {
      fileInputRef.current?.click();
    }
  };

  const handleMobileFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    const imported: Array<{ id: string; fileName: string; ext: string; fileSize: number; data: Uint8Array }> = [];
    for (const file of Array.from(fileList)) {
      const parts = file.name.split('.');
      const ext = (parts.pop() || 'txt').toLowerCase();
      const fileName = parts.join('.') || file.name;
      const buf = new Uint8Array(await file.arrayBuffer());
      const id = `book_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      await saveBookBinaryIdb(id, buf);
      imported.push({ id, fileName, ext, fileSize: file.size, data: buf });
    }
    e.target.value = '';
    await ingestImportedFiles(imported);
  };

  const handleScanFolder = async () => {
    if (!window.reedenAPI) return;
    const folder = await window.reedenAPI.openFolderDialog();
    if (!folder) return;
    const files = await window.reedenAPI.scanFolderForBooks(folder);
    await ingestImportedFiles(files);
  };

  const handleDownloadOpdsBook = async (url: string, title: string, ext = 'epub'): Promise<boolean> => {
    try {
      if (window.reedenAPI) {
        const res = await window.reedenAPI.opdsDownloadBook(url, title, ext);
        if (res.ok && res.book) {
          await ingestImportedFiles([res.book]);
          return true;
        }
        showToast(res.error || '下载失败');
        return false;
      }
      // Mobile / iOS / Android direct fetch into IndexedDB
      const resp = await fetch(url);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const buf = new Uint8Array(await resp.arrayBuffer());
      const id = `book_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      await saveBookBinaryIdb(id, buf);
      await ingestImportedFiles([{ id, fileName: title || 'Online Book', ext, fileSize: buf.length, data: buf }]);
      return true;
    } catch (err: any) {
      showToast(`下载失败: ${err?.message || '网络错误'}`);
      return false;
    }
  };

  const handleUpdateBook = (bookId: string, patch: Partial<BookItem>) => {
    setState((prev) => ({
      ...prev,
      books: prev.books.map((b) => (b.id === bookId ? { ...b, ...patch } : b)),
    }));
  };

  const handleDeleteBooks = (bookIds: string[]) => {
    const toDelete = state.books.filter((b) => bookIds.includes(b.id));
    toDelete.forEach((b) => {
      if (!b.isSample) {
        if (window.reedenAPI) window.reedenAPI.deleteBookFile(b.id, b.format);
        else deleteBookBinaryIdb(b.id);
      }
    });
    setState((prev) => ({
      ...prev,
      books: prev.books.filter((b) => !bookIds.includes(b.id)),
    }));
  };

  const handleUpdateReaderSettings = (patch: Partial<ReaderSettings>) => {
    setState((prev) => ({ ...prev, readerSettings: { ...prev.readerSettings, ...patch } }));
  };

  const handleUpdateAppSettings = (patch: Partial<AppSettings>) => {
    setState((prev) => ({ ...prev, appSettings: { ...prev.appSettings, ...patch } }));
  };

  const handleAddAnnotation = (ann: Omit<AnnotationItem, 'id' | 'createdAt'>) => {
    setState((prev) => ({
      ...prev,
      annotations: [{ ...ann, id: `ann_${Date.now()}`, createdAt: Date.now() }, ...prev.annotations],
    }));
  };

  const handleToggleBookmark = (bm: Omit<BookmarkItem, 'id' | 'createdAt'>) => {
    setState((prev) => {
      const exists = prev.bookmarks.some((b) => b.bookId === bm.bookId && b.chapterIndex === bm.chapterIndex);
      if (exists) {
        return {
          ...prev,
          bookmarks: prev.bookmarks.filter((b) => !(b.bookId === bm.bookId && b.chapterIndex === bm.chapterIndex)),
        };
      }
      return {
        ...prev,
        bookmarks: [{ ...bm, id: `bm_${Date.now()}`, createdAt: Date.now() }, ...prev.bookmarks],
      };
    });
  };

  const handleAddVocab = (v: Omit<VocabItem, 'id' | 'createdAt'>) => {
    setState((prev) => ({
      ...prev,
      vocabulary: [{ ...v, id: `voc_${Date.now()}`, createdAt: Date.now() }, ...prev.vocabulary],
    }));
  };

  const handleRecordSession = (bookId: string, durationSeconds: number, pagesTurned: number) => {
    const now = new Date();
    setState((prev) => ({
      ...prev,
      readingSessions: [
        ...prev.readingSessions,
        {
          id: `sess_${Date.now()}`,
          bookId,
          date: now.toISOString().slice(0, 10),
          hour: now.getHours(),
          durationSeconds,
          pagesTurned,
        },
      ],
    }));
  };

  // Compute filtered books for current nav
  const { shelfTitle, shelfBooks, isPrivateView } = useMemo(() => {
    const publicBooks = state.books.filter((b) => !b.isPrivate);
    if (nav.type === 'tag') {
      return { shelfTitle: `# ${nav.tag}`, shelfBooks: publicBooks.filter((b) => b.tags.includes(nav.tag)), isPrivateView: false };
    }
    if (nav.type === 'category') {
      return { shelfTitle: nav.category, shelfBooks: publicBooks.filter((b) => b.category === nav.category), isPrivateView: false };
    }
    if (nav.type === 'library') {
      if (nav.filter === 'private') {
        return {
          shelfTitle: lang === 'zh' ? '私密书架' : 'Private Books',
          shelfBooks: state.books.filter((b) => b.isPrivate),
          isPrivateView: true,
        };
      }
      if (nav.filter === 'all') return { shelfTitle: lang === 'zh' ? '全部书籍' : 'Bookshelf', shelfBooks: publicBooks, isPrivateView: false };
      if (nav.filter === 'shelved') return { shelfTitle: lang === 'zh' ? '书架' : 'Shelved', shelfBooks: publicBooks.filter((b) => b.shelved), isPrivateView: false };
      const statusMap: Record<string, string> = {
        unread: lang === 'zh' ? '未读' : 'Unread',
        reading: lang === 'zh' ? '在读' : 'Reading',
        to_read: lang === 'zh' ? '想读' : 'To Read',
        finished: lang === 'zh' ? '已读完' : 'Finished',
      };
      return {
        shelfTitle: statusMap[nav.filter] || nav.filter,
        shelfBooks: publicBooks.filter((b) => b.status === nav.filter),
        isPrivateView: false,
      };
    }
    return { shelfTitle: 'Bookshelf', shelfBooks: publicBooks, isPrivateView: false };
  }, [nav, state.books, lang]);

  const activeBook = activeBookId ? state.books.find((b) => b.id === activeBookId) || null : null;

  return (
    <div className="h-screen w-screen flex overflow-hidden bg-[var(--bg)] text-[var(--fg)]">
      <Sidebar
        nav={nav}
        onSelectNav={navigateTo}
        books={state.books}
        tags={state.tags}
        categories={state.categories}
        lang={lang}
        isDark={isDark}
        onToggleDark={() => handleUpdateAppSettings({ appearance: isDark ? 'light' : 'dark' })}
        onAddTag={(tag) => setState((prev) => ({ ...prev, tags: prev.tags.includes(tag) ? prev.tags : [...prev.tags, tag] }))}
        onAddCategory={(cat) =>
          setState((prev) => ({ ...prev, categories: prev.categories.includes(cat) ? prev.categories : [...prev.categories, cat] }))
        }
        onOpenSettings={() => navigateTo({ type: 'me', subPage: 'hub' })}
      />

      <input
        ref={fileInputRef}
        type="file"
        multiple
        onChange={handleMobileFilesSelected}
        className="hidden"
      />

      {toastMsg && (
        <div
          className="fixed left-1/2 -translate-x-1/2 z-[60] px-4 py-2 rounded-full bg-[#201C18] text-[#FAF7F0] text-xs font-medium shadow-xl"
          style={{ top: 'max(1rem, env(safe-area-inset-top))' }}
        >
          {toastMsg}
        </div>
      )}

      <main
        className="flex-1 h-full overflow-hidden pb-16 md:pb-0"
        style={{ paddingTop: 'env(safe-area-inset-top)' }}
      >
        {nav.type === 'home' && (
          <HomeView
            books={state.books}
            sessions={state.readingSessions}
            dailyGoalMinutes={state.appSettings.dailyGoalMinutes}
            yearlyGoalBooks={state.appSettings.yearlyGoalBooks}
            lang={lang}
            onOpenBook={(b) => setActiveBookId(b.id)}
            onImportBooks={handleImportBooks}
          />
        )}

        {nav.type === 'statistics' && (
          <StatisticsView books={state.books} sessions={state.readingSessions} lang={lang} />
        )}

        {nav.type === 'me' && (
          <MeView
            subPage={nav.subPage || 'hub'}
            onChangeSubPage={(subPage: MeSubPage) => setNav({ type: 'me', subPage })}
            fullState={state}
            customFonts={customFonts}
            onUpdateAppSettings={handleUpdateAppSettings}
            onUpdateReaderSettings={handleUpdateReaderSettings}
            onAddCategory={(cat) =>
              setState((prev) => ({
                ...prev,
                categories: prev.categories.includes(cat) ? prev.categories : [...prev.categories, cat],
              }))
            }
            onRenameCategory={(oldName, newName) =>
              setState((prev) => ({
                ...prev,
                categories: prev.categories.map((c) => (c === oldName ? newName : c)),
                books: prev.books.map((b) => (b.category === oldName ? { ...b, category: newName } : b)),
              }))
            }
            onDeleteCategory={(name) =>
              setState((prev) => ({
                ...prev,
                categories: prev.categories.filter((c) => c !== name),
                books: prev.books.map((b) => (b.category === name ? { ...b, category: '' } : b)),
              }))
            }
            onAddTag={(tg) =>
              setState((prev) => ({ ...prev, tags: prev.tags.includes(tg) ? prev.tags : [...prev.tags, tg] }))
            }
            onRenameTag={(oldName, newName) =>
              setState((prev) => ({
                ...prev,
                tags: prev.tags.map((t) => (t === oldName ? newName : t)),
                books: prev.books.map((b) => ({
                  ...b,
                  tags: b.tags.map((t) => (t === oldName ? newName : t)),
                })),
              }))
            }
            onDeleteTag={(name) =>
              setState((prev) => ({
                ...prev,
                tags: prev.tags.filter((t) => t !== name),
                books: prev.books.map((b) => ({ ...b, tags: b.tags.filter((t) => t !== name) })),
              }))
            }
            onDeleteAnnotation={(id) =>
              setState((prev) => ({ ...prev, annotations: prev.annotations.filter((a) => a.id !== id) }))
            }
            onDeleteVocab={(id) =>
              setState((prev) => ({ ...prev, vocabulary: prev.vocabulary.filter((v) => v.id !== id) }))
            }
            onImportFonts={async () => {
              const added = await window.reedenAPI?.openFontDialog();
              if (added && added.length > 0) setCustomFonts((prev) => [...prev, ...added]);
            }}
            onMergeSyncedState={(remote) => {
              setState((prev) => ({
                ...prev,
                ...remote,
                books: remote.books || prev.books,
                tags: remote.tags || prev.tags,
                categories: remote.categories || prev.categories,
                annotations: remote.annotations || prev.annotations,
                bookmarks: remote.bookmarks || prev.bookmarks,
                replaceRules: remote.replaceRules || prev.replaceRules,
                highlightRules: remote.highlightRules || prev.highlightRules,
                readingSessions: remote.readingSessions || prev.readingSessions,
                readerSettings: {
                  ...prev.readerSettings,
                  ...(remote.readerSettings || {}),
                  readingMode:
                    remote.readerSettings?.readingMode === 'two-page'
                      ? 'single'
                      : remote.readerSettings?.readingMode || prev.readerSettings.readingMode,
                },
                appSettings: {
                  ...prev.appSettings,
                  ...(remote.appSettings || {}),
                  ai: { ...prev.appSettings.ai, ...(remote.appSettings?.ai || {}) },
                  tts: { ...prev.appSettings.tts!, ...(remote.appSettings?.tts || {}) },
                  sync: { ...prev.appSettings.sync, ...(remote.appSettings?.sync || {}) },
                },
              }));
            }}
            onOpenPrivateShelf={() => navigateTo({ type: 'library', filter: 'private' })}
          />
        )}

        {(nav.type === 'library' || nav.type === 'tag' || nav.type === 'category') && (
          <BookshelfView
            title={shelfTitle}
            books={shelfBooks}
            allCategories={state.categories}
            allTags={state.tags}
            viewMode={state.appSettings.bookshelfView}
            onChangeViewMode={(mode) => handleUpdateAppSettings({ bookshelfView: mode })}
            lang={lang}
            isPrivateView={isPrivateView}
            privateUnlocked={privateUnlocked}
            privatePin={state.appSettings.privatePin}
            onUnlockPrivate={() => setPrivateUnlocked(true)}
            onOpenBook={(b) => setActiveBookId(b.id)}
            onUpdateBook={handleUpdateBook}
            onDeleteBooks={handleDeleteBooks}
            onImportBooks={handleImportBooks}
            onScanFolder={handleScanFolder}
            onOpenCategoryManager={() => navigateTo({ type: 'me', subPage: 'categories' })}
          />
        )}
      </main>

      <MobileBottomBar nav={nav} lang={lang} onSelectNav={navigateTo} />

      {/* Fullscreen Reader Overlay */}
      {activeBook && (
        <ReaderView
          book={activeBook}
          readerSettings={state.readerSettings}
          aiConfig={state.appSettings.ai}
          ttsConfig={
            state.appSettings.tts || {
              provider: 'offline_neural',
              apiKey: '',
              region: 'eastasia',
              defaultVoiceId: 'narrator_warm',
              multiRoleEnabled: true,
            }
          }
          customFonts={customFonts}
          annotations={state.annotations}
          bookmarks={state.bookmarks}
          replaceRules={state.replaceRules}
          highlightRules={state.highlightRules}
          lang={lang}
          onUpdateReaderSettings={handleUpdateReaderSettings}
          onUpdateBook={handleUpdateBook}
          onAddAnnotation={handleAddAnnotation}
          onAddBookmark={handleToggleBookmark}
          onAddVocab={handleAddVocab}
          onUpdateReplaceRules={(rules) => setState((prev) => ({ ...prev, replaceRules: rules }))}
          onUpdateHighlightRules={(rules) => setState((prev) => ({ ...prev, highlightRules: rules }))}
          onRecordSession={handleRecordSession}
          onOpenAISettings={() => {
            setActiveBookId(null);
            navigateTo({ type: 'me', subPage: 'ai' });
          }}
          onOpenTtsSettings={() => {
            setActiveBookId(null);
            navigateTo({ type: 'me', subPage: 'tts' });
          }}
          onClose={() => setActiveBookId(null)}
        />
      )}
    </div>
  );
}

export default App;
