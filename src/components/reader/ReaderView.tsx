/// <reference types="vite/client" />
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  List,
  Search,
  Type,
  Palette,
  Sparkles,
  Volume2,
  VolumeX,
  Play,
  Pause,
  Wand2,
  Edit3,
  ChevronLeft,
  ChevronRight,
  X,
  Plus,
  Trash2,
  Share2,
  Languages,
  BookA,
  Copy,
  Send,
  Menu,
  UserPlus,
  Highlighter,
  Headphones,
} from 'lucide-react';
import {
  AIConfig,
  AnnotationItem,
  BookCharacterVoice,
  BookItem,
  BookmarkItem,
  ChapterItem,
  ComicPage,
  CustomFont,
  FootnoteStyle,
  HighlightRule,
  Language,
  ReaderSettings,
  ReplaceRule,
  TtsEngineConfig,
  VocabItem,
} from '../../types';
import { HIGHLIGHT_COLORS, READER_THEMES } from '../../data/themes';
import { parseBookBuffer } from '../../engines/bookParser';
import { convertChinese } from '../../utils/chineseConvert';
import { t } from '../../utils/i18n';
import { DynamicEffectCanvas } from './DynamicEffectCanvas';
import { PdfReaderView } from './PdfReaderView';
import { ComicReaderView } from './ComicReaderView';
import { mobileAiChat, readBookBinaryIdb } from '../../utils/mobileStorage';
import { playPageTurnSound } from '../../utils/pageTurnAudio';
import {
  AnalysisProgress,
  analyzeBookCharacters,
  cancelPendingTtsSynthesis,
  getVoicePreset,
  isNeuralModelReady,
  MOOD_LABELS,
  playPreparedTtsBlob,
  playTtsSegment,
  prepareTtsSegmentAudio,
  prewarmTtsModelsForSegments,
  ROLE_TYPE_LABELS,
  roleTypeToDefaultPreset,
  segmentChapterForMultiRole,
  SentenceMood,
  speakWithSystemMandarinFallback,
  stopAllTtsPlayback,
  TtsSegment,
  unlockAudioOnUserGesture,
  VOICE_PRESETS,
} from '../../utils/ttsEngine';
import { useEdgeSwipeBack } from '../../utils/useEdgeSwipeBack';

interface ReaderViewProps {
  book: BookItem;
  readerSettings: ReaderSettings;
  aiConfig: AIConfig;
  ttsConfig: TtsEngineConfig;
  customFonts: CustomFont[];
  annotations: AnnotationItem[];
  bookmarks: BookmarkItem[];
  replaceRules: ReplaceRule[];
  highlightRules: HighlightRule[];
  lang: Language;
  onUpdateReaderSettings: (patch: Partial<ReaderSettings>) => void;
  onUpdateBook: (bookId: string, patch: Partial<BookItem>) => void;
  onAddAnnotation: (ann: Omit<AnnotationItem, 'id' | 'createdAt'>) => void;
  onAddBookmark: (bm: Omit<BookmarkItem, 'id' | 'createdAt'>) => void;
  onAddVocab: (v: Omit<VocabItem, 'id' | 'createdAt'>) => void;
  onUpdateReplaceRules: (rules: ReplaceRule[]) => void;
  onUpdateHighlightRules: (rules: HighlightRule[]) => void;
  onRecordSession: (bookId: string, durationSeconds: number, pagesTurned: number) => void;
  onOpenAISettings: () => void;
  onOpenTtsSettings: () => void;
  onClose: () => void;
}

type DrawerType = 'none' | 'menu' | 'toc' | 'typography' | 'theme' | 'rules' | 'ai' | 'tts' | 'search' | 'editor';

function safeDecodeUriComponent(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

function escapeAttrSelector(val: string): string {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
    return CSS.escape(val);
  }
  return val.replace(/["\\]/g, '\\$&');
}

/** Normalize an EPUB/HTML internal path for reliable matching */
export function normalizeChapterHref(path: string): string {
  const noHash = path.split('#')[0].split('?')[0].trim();
  const decoded = safeDecodeUriComponent(noHash);
  return decoded
    .replace(/\\/g, '/')
    .replace(/^(\.\/)+/, '')
    .replace(/^\/+/, '')
    .replace(/\/+/g, '/')
    .toLowerCase();
}

/** Resolve a relative internal href against the current chapter's zip path */
export function resolveRelativeChapterHref(baseHref: string | undefined, rawPath: string): string {
  const cleaned = safeDecodeUriComponent(rawPath.split('#')[0].split('?')[0].trim()).replace(/\\/g, '/');
  if (!cleaned) return baseHref ? normalizeChapterHref(baseHref) : '';
  if (cleaned.startsWith('/')) return normalizeChapterHref(cleaned);
  const baseNorm = baseHref ? normalizeChapterHref(baseHref) : '';
  const baseDir = baseNorm.includes('/') ? baseNorm.slice(0, baseNorm.lastIndexOf('/')) : '';
  const parts = (baseDir ? `${baseDir}/${cleaned}` : cleaned).split('/');
  const out: string[] = [];
  for (const p of parts) {
    if (!p || p === '.') continue;
    if (p === '..') out.pop();
    else out.push(p);
  }
  return out.join('/').toLowerCase();
}

/** Find the target chapter index for an in-book TOC / cross-reference link */
export function findChapterIndexByHref(
  chapters: ChapterItem[],
  sourceHref: string | undefined,
  rawPath: string,
  rawHash: string,
  linkText: string
): number {
  const resolved = rawPath ? resolveRelativeChapterHref(sourceHref, rawPath) : '';
  const direct = rawPath ? normalizeChapterHref(rawPath) : '';

  if (resolved || direct) {
    const exactIdx = chapters.findIndex((ch) => {
      if (!ch.href) return false;
      const chHref = normalizeChapterHref(ch.href);
      return (resolved && chHref === resolved) || (direct && chHref === direct);
    });
    if (exactIdx !== -1) return exactIdx;

    const baseName = (resolved || direct).split('/').pop() || '';
    if (baseName) {
      const suffixIdx = chapters.findIndex((ch) => {
        if (!ch.href) return false;
        const chHref = normalizeChapterHref(ch.href);
        return chHref === baseName || chHref.endsWith(`/${baseName}`);
      });
      if (suffixIdx !== -1) return suffixIdx;
    }
  }

  if (rawHash) {
    const hashCandidates = Array.from(new Set([rawHash, safeDecodeUriComponent(rawHash)].filter(Boolean)));
    const anchorIdx = chapters.findIndex((ch) =>
      hashCandidates.some(
        (h) =>
          ch.contentHtml.includes(`id="${h}"`) ||
          ch.contentHtml.includes(`id='${h}'`) ||
          ch.contentHtml.includes(`name="${h}"`) ||
          ch.contentHtml.includes(`name='${h}'`)
      )
    );
    if (anchorIdx !== -1) return anchorIdx;
  }

  const cleanText = linkText.replace(/\s+/g, ' ').trim();
  if (cleanText.length >= 1) {
    const exactTitleIdx = chapters.findIndex((ch) => ch.title.replace(/\s+/g, ' ').trim() === cleanText);
    if (exactTitleIdx !== -1) return exactTitleIdx;

    if (cleanText.length >= 2) {
      const fuzzyTitleIdx = chapters.findIndex((ch) => {
        const title = ch.title.replace(/\s+/g, ' ').trim();
        return title.includes(cleanText) || (title.length >= 2 && cleanText.includes(title));
      });
      if (fuzzyTitleIdx !== -1) return fuzzyTitleIdx;
    }
  }

  return -1;
}

/** Strip whitespace, quotes and punctuation for resilient TTS text/highlight matching */
export function normalizeTtsMatchText(s: string): string {
  return s.replace(/[\s\u3000“”"「」『』‘’'，。！？；：、,.!?;:~—…·\-（）()【】\[\]《》〈〉]/g, '');
}

/** Locate the exact TTS segment index using DOM-anchored chapter text, paragraph context, and chapter ratio */
export function findBestStartSegmentIndex(
  segs: TtsSegment[],
  params: {
    selectedText: string;
    paragraphText?: string;
    chapterRatio?: number;
    convertText?: (t: string) => string;
  }
): number {
  if (segs.length === 0) return -1;

  const ranges: Array<{ segIdx: number; start: number; end: number }> = [];
  let fullSegNorm = '';
  for (let i = 0; i < segs.length; i++) {
    const raw = params.convertText ? params.convertText(segs[i].text) : segs[i].text;
    const n = normalizeTtsMatchText(raw);
    const start = fullSegNorm.length;
    fullSegNorm += n;
    const end = fullSegNorm.length;
    if (end > start) {
      ranges.push({ segIdx: i, start, end });
    }
  }
  if (fullSegNorm.length === 0 || ranges.length === 0) return -1;

  const hasRatio = typeof params.chapterRatio === 'number' && !Number.isNaN(params.chapterRatio);
  const clampedRatio = hasRatio ? Math.max(0, Math.min(1, params.chapterRatio!)) : 0;
  const expectedPos = Math.round(clampedRatio * fullSegNorm.length);

  const findClosestMatchPos = (probe: string, adjustOffset = 0): number | null => {
    if (!probe) return null;
    const hits: number[] = [];
    let from = 0;
    while (from < fullSegNorm.length) {
      const hit = fullSegNorm.indexOf(probe, from);
      if (hit === -1) break;
      hits.push(Math.max(0, Math.min(fullSegNorm.length - 1, hit + adjustOffset)));
      from = hit + 1;
    }
    if (hits.length === 0) return null;
    if (!hasRatio) return hits[0];
    let best = hits[0];
    let bestDist = Math.abs(best - expectedPos);
    for (let i = 1; i < hits.length; i++) {
      const d = Math.abs(hits[i] - expectedPos);
      if (d < bestDist) {
        bestDist = d;
        best = hits[i];
      }
    }
    return best;
  };

  const posToSegIdx = (pos: number): number => {
    const clampedPos = Math.max(0, Math.min(fullSegNorm.length - 1, pos));
    const found = ranges.find((r) => clampedPos >= r.start && clampedPos < r.end);
    return found ? found.segIdx : ranges[ranges.length - 1].segIdx;
  };

  const needle = normalizeTtsMatchText(params.selectedText);
  const paraNorm = params.paragraphText ? normalizeTtsMatchText(params.paragraphText) : '';

  let bestPos: number | null = null;

  // Prefer paragraph-anchored resolution when we have the exact starting paragraph text
  if (paraNorm.length >= 8 && needle.length >= 1) {
    const paraStartPos =
      findClosestMatchPos(paraNorm.slice(0, 24)) ??
      findClosestMatchPos(paraNorm.slice(0, 12));
    if (paraStartPos !== null) {
      const searchWindowEnd = Math.min(fullSegNorm.length, paraStartPos + paraNorm.length + 16);
      const windowSlice = fullSegNorm.slice(paraStartPos, searchWindowEnd);
      const needleProbe = needle.slice(0, Math.min(20, needle.length));
      const relHit = windowSlice.indexOf(needleProbe);
      if (relHit >= 0) {
        bestPos = paraStartPos + relHit;
      }
    }
  }

  if (bestPos === null && needle.length >= 2) {
    bestPos = findClosestMatchPos(needle.slice(0, 36));
  }
  if (bestPos === null && needle.length > 16) {
    bestPos = findClosestMatchPos(needle.slice(0, 16));
  }
  if (bestPos === null && needle.length > 8) {
    bestPos = findClosestMatchPos(needle.slice(0, 8));
  }
  if (bestPos === null && needle.length >= 16) {
    bestPos = findClosestMatchPos(needle.slice(-16), -(needle.length - 16));
  }
  if (bestPos === null && paraNorm.length >= 2) {
    bestPos =
      findClosestMatchPos(paraNorm.slice(0, 24)) ??
      findClosestMatchPos(paraNorm.slice(0, 12));
  }

  if (bestPos !== null) {
    return posToSegIdx(bestPos);
  }
  if (hasRatio) {
    return posToSegIdx(expectedPos);
  }
  return -1;
}

/** Compute cumulative normalized character offset ratios [0..1) for every segment in a chapter */
export function computeSegmentCharRatios(segs: TtsSegment[]): number[] {
  if (segs.length === 0) return [];
  const cumStarts: number[] = new Array(segs.length);
  let total = 0;
  for (let i = 0; i < segs.length; i++) {
    cumStarts[i] = total;
    total += normalizeTtsMatchText(segs[i].text).length;
  }
  if (total <= 0) {
    return segs.map((_, i) => i / Math.max(1, segs.length));
  }
  return cumStarts.map((c) => c / total);
}

/** Locate the active reading paragraph block using strict tiered matching & monotonic progression */
export function findBestHighlightBlockIndex(
  blockNormTexts: string[],
  params: {
    segNorm: string;
    lastBlockIdx: number;
    charRatio?: number;
    segmentIndex: number;
    totalSegments: number;
  }
): number {
  const { segNorm, lastBlockIdx, charRatio, segmentIndex, totalSegments } = params;
  if (!segNorm || blockNormTexts.length === 0) return -1;

  const probe = segNorm.slice(0, 14);
  const tier1: number[] = [];
  const tier2: number[] = [];
  const tier3: number[] = [];

  for (let idx = 0; idx < blockNormTexts.length; idx++) {
    const bText = blockNormTexts[idx];
    if (!bText) continue;
    if (bText === segNorm || (segNorm.length >= 2 && bText.includes(segNorm))) {
      tier1.push(idx);
    } else if (probe.length >= 6 && bText.includes(probe)) {
      tier2.push(idx);
    } else {
      const minOverlap = Math.max(6, Math.floor(segNorm.length * 0.6));
      if (bText.length >= minOverlap && segNorm.includes(bText)) {
        tier3.push(idx);
      }
    }
  }

  const matches = tier1.length > 0 ? tier1 : tier2.length > 0 ? tier2 : tier3;
  if (matches.length === 0) return -1;

  if (lastBlockIdx >= 0) {
    const forward = matches.filter((idx) => idx >= lastBlockIdx);
    if (forward.length > 0) return forward[0];
    let closest = matches[0];
    let minDist = Math.abs(closest - lastBlockIdx);
    for (let i = 1; i < matches.length; i++) {
      const d = Math.abs(matches[i] - lastBlockIdx);
      if (d < minDist) {
        minDist = d;
        closest = matches[i];
      }
    }
    return closest;
  }

  const targetRatio =
    typeof charRatio === 'number' && !Number.isNaN(charRatio)
      ? Math.max(0, Math.min(1, charRatio))
      : segmentIndex / Math.max(1, totalSegments);

  let totalChars = 0;
  const blockCum = new Array<number>(blockNormTexts.length);
  for (let i = 0; i < blockNormTexts.length; i++) {
    blockCum[i] = totalChars;
    totalChars += blockNormTexts[i].length;
  }
  const safeTotal = Math.max(1, totalChars);

  let best = matches[0];
  let bestDist = Math.abs(blockCum[best] / safeTotal - targetRatio);
  for (let i = 1; i < matches.length; i++) {
    const idx = matches[i];
    const dist = Math.abs(blockCum[idx] / safeTotal - targetRatio);
    if (dist < bestDist) {
      bestDist = dist;
      best = idx;
    }
  }
  return best;
}

export const ReaderView: React.FC<ReaderViewProps> = ({
  book,
  readerSettings,
  aiConfig,
  ttsConfig,
  customFonts,
  annotations,
  bookmarks,
  replaceRules,
  highlightRules,
  lang,
  onUpdateReaderSettings,
  onUpdateBook,
  onAddAnnotation,
  onAddBookmark,
  onAddVocab,
  onUpdateReplaceRules,
  onUpdateHighlightRules,
  onRecordSession,
  onOpenAISettings,
  onOpenTtsSettings,
  onClose,
}) => {
  const [chapters, setChapters] = useState<ChapterItem[]>(book.inlineChapters || []);
  const [comicPages, setComicPages] = useState<ComicPage[] | null>(null);
  const [pdfBuffer, setPdfBuffer] = useState<Uint8Array | null>(null);
  const [loading, setLoading] = useState(!book.inlineChapters);
  const [chapterIdx, setChapterIdx] = useState(book.currentChapterIndex || 0);
  const [drawer, setDrawer] = useState<DrawerType>('none');

  // Interactive Pop-up Footnote state
  const [activeFootnote, setActiveFootnote] = useState<{ text: string; x: number; y: number } | null>(null);

  // Text selection toolbar state
  const [selectionInfo, setSelectionInfo] = useState<{
    text: string;
    x: number;
    y: number;
    isTouch?: boolean;
    chapterIndex?: number;
    paragraphText?: string;
    chapterRatio?: number;
  } | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [showNoteInput, setShowNoteInput] = useState(false);
  const isMouseSelectingRef = useRef(false);

  // TTS state (Multi-Role Character Audiobook)
  const [ttsPlaying, setTtsPlaying] = useState(false);
  const [ttsPaused, setTtsPaused] = useState(Boolean(book.ttsResume));
  const [ttsBarVisible, setTtsBarVisible] = useState(Boolean(book.ttsResume));
  const [ttsRate, setTtsRate] = useState(1.0);
  const [ttsPresetId, setTtsPresetId] = useState(ttsConfig.defaultVoiceId || 'narrator_warm');
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [sleepMinutes, setSleepMinutes] = useState(0);
  const [analyzingChars, setAnalyzingChars] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState<AnalysisProgress | null>(null);
  const [charVoices, setCharVoices] = useState<BookCharacterVoice[]>(book.characterVoices || []);
  const [charSearchQuery, setCharSearchQuery] = useState('');
  const [currentSpeakerLabel, setCurrentSpeakerLabel] = useState('');
  const [currentMood, setCurrentMood] = useState<SentenceMood>('neutral');
  const [ttsStatusHint, setTtsStatusHint] = useState('');
  const [activeTtsHighlight, setActiveTtsHighlight] = useState<{
    chapterIndex: number;
    text: string;
    segmentIndex: number;
    totalSegments: number;
    charRatio?: number;
  } | null>(null);
  const lastHighlightedIdxRef = useRef(-1);
  const lastHighlightedChapterRef = useRef(-1);
  const [testingCharName, setTestingCharName] = useState<string | null>(null);
  const [newCharName, setNewCharName] = useState('');
  const ttsAbortRef = useRef(false);
  const ttsSessionIdRef = useRef(0);
  const ttsRateRef = useRef(ttsRate);
  const ttsResumeRef = useRef(book.ttsResume);
  const devLoggerRef = useRef<{
    push: (event: string, data?: Record<string, any>) => void;
    flush: (useBeacon?: boolean) => void;
    dispose: () => void;
  } | null>(null);
  const lastAudioEndedAtRef = useRef<number | null>(null);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    let cancelled = false;
    let logger: {
      push: (event: string, data?: Record<string, any>) => void;
      flush: (useBeacon?: boolean) => void;
      dispose: () => void;
    } | null = null;
    void import('../../../testHtml/devTtsLogger')
      .then(({ createDevTtsLogger }) => {
        if (cancelled) return;
        logger = createDevTtsLogger('reader_app', { bookTitle: book.title });
        devLoggerRef.current = logger;
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      logger?.dispose();
      if (devLoggerRef.current === logger) devLoggerRef.current = null;
    };
  }, [book.id, book.title]);

  useEffect(() => {
    ttsRateRef.current = ttsRate;
  }, [ttsRate]);

  useEffect(() => {
    if (book.ttsResume) ttsResumeRef.current = book.ttsResume;
  }, [book.ttsResume]);

  // Left-edge swipe-right back inside Reader: closes drawer or exits back to Bookshelf!
  useEdgeSwipeBack(true, () => {
    if (drawer !== 'none' && drawer !== 'menu') setDrawer('menu');
    else if (drawer === 'menu') setDrawer('none');
    else onClose();
  });

  // Auto-read state
  const [autoReading, setAutoReading] = useState(false);
  const [autoSpeed, setAutoSpeed] = useState(2);

  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSearchHighlight, setActiveSearchHighlight] = useState('');

  // TOC selected preview index (click selects, "前往" jumps & closes)
  const [tocSelectedIdx, setTocSelectedIdx] = useState<number>(book.currentChapterIndex || 0);
  // Real-time progress within the current chapter (0..1) and bottom bar display mode
  const [chapterProgress, setChapterProgress] = useState<number>(0);
  const [progressBarMode, setProgressBarMode] = useState<'chapter' | 'book'>('chapter');
  const [clockText, setClockText] = useState<string>(() =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  );

  useEffect(() => {
    const id = window.setInterval(() => {
      setClockText(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    }, 30000);
    return () => window.clearInterval(id);
  }, []);

  // Sliding continuous multi-chapter window [startIdx, endIdx] so scrolling UP seamlessly shows previous chapter's ending
  const [loadedRange, setLoadedRange] = useState<[number, number]>(() => {
    const cur = book.currentChapterIndex || 0;
    return [Math.max(0, cur - 1), cur + 1];
  });
  const pendingScrollTargetRef = useRef<number | null>(book.currentChapterIndex || 0);
  const pendingAnchorIdRef = useRef<string | null>(null);
  const prependAdjustRef = useRef<{ prevScrollHeight: number; prevScrollTop: number } | null>(null);

  // AI Drawer state
  const [aiMessages, setAiMessages] = useState<Array<{ role: 'user' | 'assistant'; content: string }>>([]);
  const [aiInput, setAiInput] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  // Editor state
  const [editorText, setEditorText] = useState('');

  // New rule inputs
  const [newRulePattern, setNewRulePattern] = useState('');
  const [newRuleReplacement, setNewRuleReplacement] = useState('');
  const [newHlPattern, setNewHlPattern] = useState('');

  const contentRef = useRef<HTMLDivElement | null>(null);
  const startTimeRef = useRef<number>(Date.now());
  const pagesTurnedRef = useRef<number>(1);

  const theme = READER_THEMES.find((th) => th.id === readerSettings.themeId) || READER_THEMES[0];

  // Record session on unmount
  useEffect(() => {
    startTimeRef.current = Date.now();
    return () => {
      ttsAbortRef.current = true;
      stopAllTtsPlayback();
      const elapsed = Math.max(5, Math.round((Date.now() - startTimeRef.current) / 1000));
      onRecordSession(book.id, elapsed, pagesTurnedRef.current);
    };
  }, [book.id]);

  // Load voices for TTS
  useEffect(() => {
    const loadVoices = () => setVoices(window.speechSynthesis?.getVoices() || []);
    loadVoices();
    window.speechSynthesis?.addEventListener?.('voiceschanged', loadVoices);
    return () => window.speechSynthesis?.removeEventListener?.('voiceschanged', loadVoices);
  }, []);

  // Load book content from disk if not inline
  useEffect(() => {
    if (book.inlineChapters && book.inlineChapters.length > 0) {
      setChapters(book.inlineChapters);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    (async () => {
      const buf = window.reedenAPI
        ? await window.reedenAPI.readBookFile(book.id, book.format)
        : await readBookBinaryIdb(book.id);
      if (cancelled) return;
      if (!buf) {
        setChapters([{ id: 'err', title: book.title, contentHtml: '<p>Book file not found on disk.</p>', plainText: '' }]);
        setLoading(false);
        return;
      }
      if (book.format === 'pdf') {
        setPdfBuffer(buf);
        setLoading(false);
        return;
      }
      try {
        const parsed = await parseBookBuffer(buf, book.format, book.title);
        if (cancelled) return;
        if (parsed.comicPages && parsed.comicPages.length > 0) {
          setComicPages(parsed.comicPages);
        }
        setChapters(parsed.chapters);
      } catch (err: any) {
        if (cancelled) return;
        setChapters([
          {
            id: 'parse_err',
            title: book.title,
            contentHtml: `<p>Unable to parse ${book.format.toUpperCase()}: ${err?.message || 'Unknown format error'}</p>`,
            plainText: '',
          },
        ]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [book.id, book.format]);

  // Auto-read smooth scrolling
  useEffect(() => {
    if (!autoReading) return;
    const id = window.setInterval(() => {
      if (contentRef.current) {
        contentRef.current.scrollTop += autoSpeed;
      }
    }, 35);
    return () => window.clearInterval(id);
  }, [autoReading, autoSpeed]);

  // Sleep timer for TTS
  useEffect(() => {
    if (!ttsPlaying || sleepMinutes <= 0) return;
    const timer = window.setTimeout(() => {
      window.speechSynthesis?.cancel();
      setTtsPlaying(false);
    }, sleepMinutes * 60 * 1000);
    return () => window.clearTimeout(timer);
  }, [ttsPlaying, sleepMinutes]);

  const currentChapter = chapters[chapterIdx] || chapters[0];

  // Format any chapter's HTML cleanly (used by both continuous multi-chapter window and vertical mode)
  const formatChapterHtml = (ch: ChapterItem) => {
    let html = ch.contentHtml
      .replace(/(\\n){2,}/g, '')
      .replace(/(?:<p>\s*(?:&nbsp;|\s)*<\/p>\s*){2,}/gi, '')
      .replace(/(?:<br\s*\/?>\s*){3,}/gi, '<br/>');
    if (readerSettings.chineseConversion !== 'none') {
      html = convertChinese(html, readerSettings.chineseConversion);
    }
    for (const rule of replaceRules) {
      if (!rule.enabled || !rule.pattern) continue;
      if (rule.id === 'rr_1' && rule.replacement === '\\n\\n') continue;
      try {
        const re = rule.isRegex ? new RegExp(rule.pattern, 'g') : new RegExp(rule.pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
        html = html.replace(re, rule.replacement);
      } catch {
        // ignore invalid regex
      }
    }
    for (const hr of highlightRules) {
      if (!hr.enabled || !hr.pattern) continue;
      try {
        const re = hr.isRegex
          ? new RegExp(`(${hr.pattern})`, 'gi')
          : new RegExp(`(${hr.pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
        html = html.replace(/(>[^<]+<)/g, (seg) =>
          seg.replace(
            re,
            `<mark style="background:${hr.color}33;border-bottom:2px solid ${hr.color};color:inherit;border-radius:2px;padding:0 2px;">$1</mark>`
          )
        );
      } catch {
        // ignore
      }
    }
    if (activeSearchHighlight) {
      try {
        const re = new RegExp(`(${activeSearchHighlight.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
        html = html.replace(/(>[^<]+<)/g, (seg) =>
          seg.replace(
            re,
            `<mark style="background:#F59E0B66;color:inherit;border-radius:3px;padding:0 2px;font-weight:600;">$1</mark>`
          )
        );
      } catch {
        // ignore
      }
    }
    return html;
  };

  // Keep loadedRange clamped when chapters finish loading
  useEffect(() => {
    if (chapters.length === 0) return;
    const clampedCur = Math.max(0, Math.min(chapters.length - 1, chapterIdx));
    setLoadedRange([Math.max(0, clampedCur - 1), Math.min(chapters.length - 1, clampedCur + 1)]);
    pendingScrollTargetRef.current = clampedCur;
  }, [chapters.length]);

  // Adjust scroll position after jump or after prepending an earlier chapter
  useEffect(() => {
    const el = contentRef.current;
    if (!el) return;

    if (prependAdjustRef.current) {
      const { prevScrollHeight, prevScrollTop } = prependAdjustRef.current;
      const delta = el.scrollHeight - prevScrollHeight;
      el.scrollTop = prevScrollTop + delta;
      prependAdjustRef.current = null;
      return;
    }

    if (pendingScrollTargetRef.current !== null) {
      const targetIdx = pendingScrollTargetRef.current;
      const targetAnchor = pendingAnchorIdRef.current;
      pendingScrollTargetRef.current = null;
      pendingAnchorIdRef.current = null;
      window.requestAnimationFrame(() => {
        const sec = el.querySelector(`[data-chapter-idx="${targetIdx}"]`) as HTMLElement | null;
        if (sec && targetAnchor) {
          const esc = escapeAttrSelector(targetAnchor);
          const anchorEl = sec.querySelector(`[id="${esc}"], [name="${esc}"]`) as HTMLElement | null;
          if (anchorEl) {
            anchorEl.scrollIntoView({ block: 'start' });
            return;
          }
        }
        if (sec) {
          el.scrollTop = Math.max(0, sec.offsetTop - 16);
        } else {
          el.scrollTop = 0;
        }
      });
    }
  }, [loadedRange, chapters]);

  const renderedChapters = useMemo(() => {
    if (chapters.length === 0) return [];
    const start = Math.max(0, Math.min(chapters.length - 1, loadedRange[0]));
    const end = Math.max(start, Math.min(chapters.length - 1, loadedRange[1]));
    const list: Array<{ idx: number; chapter: ChapterItem; html: string }> = [];
    for (let i = start; i <= end; i++) {
      list.push({ idx: i, chapter: chapters[i], html: formatChapterHtml(chapters[i]) });
    }
    return list;
  }, [chapters, loadedRange, readerSettings.chineseConversion, replaceRules, highlightRules, activeSearchHighlight]);

  const processedHtml = useMemo(() => {
    if (!currentChapter) return '';
    return formatChapterHtml(currentChapter);
  }, [currentChapter, readerSettings.chineseConversion, replaceRules, highlightRules, activeSearchHighlight]);

  const handleContainerScroll = () => {
    const el = contentRef.current;
    if (!el || chapters.length === 0 || readerSettings.readingMode === 'vertical-rl') return;

    // 1. Prepend previous chapter smoothly when scrolling near top
    if (el.scrollTop < 320 && loadedRange[0] > 0 && !prependAdjustRef.current) {
      prependAdjustRef.current = { prevScrollHeight: el.scrollHeight, prevScrollTop: el.scrollTop };
      setLoadedRange(([s, e]) => [Math.max(0, s - 1), e]);
    }

    // 2. Append next chapter smoothly when scrolling near bottom
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 420 && loadedRange[1] < chapters.length - 1) {
      setLoadedRange(([s, e]) => [s, Math.min(chapters.length - 1, e + 1)]);
    }

    // 3. Track which chapter is currently in view and its intra-chapter scroll progress
    const sections = Array.from(el.querySelectorAll('[data-chapter-idx]')) as HTMLElement[];
    let visibleIdx = chapterIdx;
    let visibleSec: HTMLElement | null = null;
    const probeY = el.scrollTop + 80;
    for (const sec of sections) {
      if (sec.offsetTop <= probeY) {
        visibleIdx = Number(sec.getAttribute('data-chapter-idx'));
        visibleSec = sec;
      }
    }
    if (!visibleSec) {
      visibleSec = sections.find((s) => Number(s.getAttribute('data-chapter-idx')) === visibleIdx) || null;
    }
    let scrollFrac = chapterProgress;
    if (visibleSec) {
      const scrollable = visibleSec.offsetHeight - el.clientHeight;
      scrollFrac = scrollable <= 0
        ? 1
        : Math.max(0, Math.min(1, (el.scrollTop - visibleSec.offsetTop) / scrollable));
    }
    const roundedChapProg = Math.round(scrollFrac * 1000) / 1000;
    const isTtsTrackingThisChapter = ttsPlaying && activeTtsHighlight?.chapterIndex === visibleIdx;
    if (!isTtsTrackingThisChapter) {
      setChapterProgress((prev) => (Math.abs(prev - roundedChapProg) >= 0.002 ? roundedChapProg : prev));
    }
    const nextBookPct = Math.max(1, Math.round(((visibleIdx + scrollFrac) / chapters.length) * 100));
    if (visibleIdx !== chapterIdx && !Number.isNaN(visibleIdx)) {
      setChapterIdx(visibleIdx);
      setTocSelectedIdx(visibleIdx);
      onUpdateBook(book.id, {
        currentChapterIndex: visibleIdx,
        progress: nextBookPct,
        status: nextBookPct >= 100 ? 'finished' : 'reading',
        lastReadAt: Date.now(),
      });
    } else if (nextBookPct !== book.progress) {
      onUpdateBook(book.id, {
        progress: nextBookPct,
        status: nextBookPct >= 100 ? 'finished' : 'reading',
        lastReadAt: Date.now(),
      });
    }
  };

  const handleChapterScrub = (pct0to100: number) => {
    const ratio = Math.max(0, Math.min(1, pct0to100 / 100));
    setChapterProgress(Math.round(ratio * 1000) / 1000);
    const el = contentRef.current;
    if (el && readerSettings.readingMode !== 'vertical-rl') {
      const sec = el.querySelector(`section[data-chapter-idx="${chapterIdx}"]`) as HTMLElement | null;
      if (sec) {
        const scrollable = Math.max(0, sec.offsetHeight - el.clientHeight);
        el.scrollTop = Math.max(0, sec.offsetTop + scrollable * ratio);
      }
    }
    if (chapters.length > 0) {
      const nextBookPct = Math.max(1, Math.round(((chapterIdx + ratio) / chapters.length) * 100));
      if (nextBookPct !== book.progress) {
        onUpdateBook(book.id, {
          progress: nextBookPct,
          status: nextBookPct >= 100 ? 'finished' : 'reading',
          lastReadAt: Date.now(),
        });
      }
    }
  };

  const goToChapter = (nextIdx: number, anchorId?: string | null) => {
    const clamped = Math.max(0, Math.min(chapters.length - 1, nextIdx));
    setChapterIdx(clamped);
    setTocSelectedIdx(clamped);
    setChapterProgress(0);
    setActiveFootnote(null);
    setSelectionInfo(null);
    playPageTurnSound(readerSettings.pageTurnSound || 'soft');
    pagesTurnedRef.current += 1;
    const pct = chapters.length > 0 ? Math.max(1, Math.round(((clamped + 1) / chapters.length) * 100)) : 0;
    onUpdateBook(book.id, {
      currentChapterIndex: clamped,
      progress: pct,
      status: pct >= 100 ? 'finished' : 'reading',
      lastReadAt: Date.now(),
    });
    pendingScrollTargetRef.current = clamped;
    pendingAnchorIdRef.current = anchorId || null;
    setLoadedRange([Math.max(0, clamped - 1), Math.min(chapters.length - 1, clamped + 1)]);
  };

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowRight') goToChapter(chapterIdx + 1);
      if (e.key === 'ArrowLeft') goToChapter(chapterIdx - 1);
      if (e.key === 'Escape') {
        if (selectionInfo) {
          setSelectionInfo(null);
          setShowNoteInput(false);
          window.getSelection()?.removeAllRanges();
        } else if (drawer !== 'none') setDrawer('none');
        else if (activeFootnote) setActiveFootnote(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [chapterIdx, chapters.length, drawer, activeFootnote, selectionInfo]);

  // Handle clicks inside prose (Pop-up Footnotes + In-book EPUB/HTML TOC & Anchor Links)
  const handleProseClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    const fnEl = target.closest('.reeden-fn') as HTMLElement | null;
    if (fnEl) {
      e.stopPropagation();
      const key = fnEl.getAttribute('data-fn') || fnEl.textContent?.trim() || '';
      const fnText = currentChapter?.footnotes?.[key] || `Footnote ${key}`;
      const rect = fnEl.getBoundingClientRect();
      setActiveFootnote({
        text: fnText,
        x: Math.min(window.innerWidth - 320, Math.max(24, rect.left - 40)),
        y: Math.min(window.innerHeight - 140, rect.bottom + 10),
      });
      return;
    }

    const anchorEl = target.closest('a[href]') as HTMLAnchorElement | null;
    if (anchorEl) {
      const rawHref = (anchorEl.getAttribute('href') || '').trim();
      e.preventDefault();
      e.stopPropagation();
      if (!rawHref || /^javascript:/i.test(rawHref)) return;
      if (/^(https?:|mailto:|tel:)/i.test(rawHref)) {
        window.open(rawHref, '_blank', 'noopener,noreferrer');
        return;
      }

      const secEl = anchorEl.closest('[data-chapter-idx]') as HTMLElement | null;
      const sourceChapIdxAttr = secEl?.getAttribute('data-chapter-idx');
      const sourceChapIdx =
        sourceChapIdxAttr !== null && sourceChapIdxAttr !== undefined && !Number.isNaN(Number(sourceChapIdxAttr))
          ? Number(sourceChapIdxAttr)
          : chapterIdx;
      const sourceChapter = chapters[sourceChapIdx] || currentChapter;

      const hashPos = rawHref.indexOf('#');
      const rawPathPart = hashPos >= 0 ? rawHref.slice(0, hashPos).trim() : rawHref;
      const rawHash = hashPos >= 0 ? safeDecodeUriComponent(rawHref.slice(hashPos + 1).trim()) : '';

      if (!rawPathPart && rawHash) {
        const fnText = sourceChapter?.footnotes?.[rawHash];
        if (fnText) {
          const rect = anchorEl.getBoundingClientRect();
          setActiveFootnote({
            text: fnText,
            x: Math.min(window.innerWidth - 320, Math.max(24, rect.left - 40)),
            y: Math.min(window.innerHeight - 140, rect.bottom + 10),
          });
          return;
        }
        const searchRoot = secEl || contentRef.current;
        if (searchRoot) {
          const esc = escapeAttrSelector(rawHash);
          const inDocTarget = searchRoot.querySelector(`[id="${esc}"], [name="${esc}"]`) as HTMLElement | null;
          if (inDocTarget) {
            setActiveFootnote(null);
            setSelectionInfo(null);
            inDocTarget.scrollIntoView({ behavior: 'smooth', block: 'start' });
            return;
          }
        }
        const targetIdx = findChapterIndexByHref(
          chapters,
          sourceChapter?.href,
          '',
          rawHash,
          anchorEl.textContent || ''
        );
        if (targetIdx >= 0) {
          goToChapter(targetIdx, rawHash);
        }
        return;
      }

      const targetIdx = findChapterIndexByHref(
        chapters,
        sourceChapter?.href,
        rawPathPart,
        rawHash,
        anchorEl.textContent || ''
      );
      if (targetIdx >= 0) {
        goToChapter(targetIdx, rawHash || null);
      }
      return;
    }

    setActiveFootnote(null);
  };

  // Handle text selection (desktop drag + mobile iOS/Android long-press)
  const updateSelectionFromDom = (isTouch = false) => {
    if (!isTouch && isMouseSelectingRef.current) return;
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
      if (!showNoteInput) setSelectionInfo(null);
      return;
    }
    const container = contentRef.current;
    if (
      container &&
      ((sel.anchorNode && !container.contains(sel.anchorNode)) ||
        (sel.focusNode && !container.contains(sel.focusNode)))
    ) {
      return;
    }
    const text = sel.toString().trim();
    if (text.length < 1) {
      if (!showNoteInput) setSelectionInfo(null);
      return;
    }
    const range = sel.getRangeAt(0);
    const rects = Array.from(range.getClientRects()).filter(
      (r) => r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < window.innerHeight
    );
    const fallbackRect = range.getBoundingClientRect();
    const firstRect = rects[0] || fallbackRect;
    if (!firstRect || (firstRect.width === 0 && firstRect.height === 0)) return;
    const sameColRects = rects.filter((r) => Math.abs(r.left - firstRect.left) < 320);
    const lastRect = sameColRects[sameColRects.length - 1] || rects[rects.length - 1] || firstRect;

    const toolbarWidth = 360;
    const toolbarHeight = 128;
    const x = Math.min(
      window.innerWidth - toolbarWidth - 16,
      Math.max(16, firstRect.left + firstRect.width / 2 - toolbarWidth / 2)
    );
    const y =
      firstRect.top >= 196
        ? firstRect.top - toolbarHeight - 12
        : Math.min(window.innerHeight - 190, lastRect.bottom + 12);

    // Capture exact DOM chapter, paragraph context, and chapter character ratio so "从此听" lands precisely
    const startNode = range.startContainer;
    const startEl =
      startNode instanceof Element ? startNode : startNode.parentElement;
    const secEl = startEl?.closest('section[data-chapter-idx]') as HTMLElement | null;
    const secRoot =
      secEl || (startEl?.closest('.reeden-prose') as HTMLElement | null);
    const secIdxAttr = secEl?.getAttribute('data-chapter-idx');
    const selChapterIdx =
      secIdxAttr !== null && secIdxAttr !== undefined && !Number.isNaN(Number(secIdxAttr))
        ? Number(secIdxAttr)
        : chapterIdx;

    let chapterRatio: number | undefined;
    let paragraphText: string | undefined;
    if (secRoot) {
      try {
        const prefixRange = document.createRange();
        prefixRange.selectNodeContents(secRoot);
        prefixRange.setEnd(range.startContainer, range.startOffset);
        const prefixLen = normalizeTtsMatchText(prefixRange.toString()).length;
        const totalLen = normalizeTtsMatchText(secRoot.textContent || '').length;
        if (totalLen > 0) {
          chapterRatio = Math.max(0, Math.min(1, prefixLen / totalLen));
        }
      } catch {
        // ignore range boundary edge case
      }

      const blockEl = startEl?.closest('p, div, h1, h2, h3, h4, h5, h6, li, blockquote') as HTMLElement | null;
      if (blockEl && blockEl !== secRoot && secRoot.contains(blockEl)) {
        const bt = blockEl.textContent?.trim();
        if (bt) paragraphText = bt;
      }
    }

    setSelectionInfo({
      text,
      x,
      y: Math.max(56, y),
      isTouch: isTouch || window.innerWidth < 640,
      chapterIndex: selChapterIdx,
      paragraphText,
      chapterRatio,
    });
  };

  useEffect(() => {
    let selTimer: number | undefined;
    let upTimer: number | undefined;

    const onMouseDown = (e: MouseEvent) => {
      const container = contentRef.current;
      if (container && e.target instanceof Node && container.contains(e.target)) {
        isMouseSelectingRef.current = true;
        if (!showNoteInput) setSelectionInfo(null);
      }
    };

    const onMouseUp = () => {
      if (!isMouseSelectingRef.current) return;
      isMouseSelectingRef.current = false;
      window.clearTimeout(upTimer);
      upTimer = window.setTimeout(() => {
        updateSelectionFromDom(false);
      }, 10);
    };

    const onSelectionChange = () => {
      if (isMouseSelectingRef.current) return;
      window.clearTimeout(selTimer);
      selTimer = window.setTimeout(() => {
        if (isMouseSelectingRef.current) return;
        const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
        updateSelectionFromDom(isTouchDevice);
      }, 180);
    };

    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    document.addEventListener('selectionchange', onSelectionChange);
    return () => {
      window.clearTimeout(selTimer);
      window.clearTimeout(upTimer);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      document.removeEventListener('selectionchange', onSelectionChange);
    };
  }, [showNoteInput]);

  const copyTextToClipboard = async (text: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return;
      }
    } catch {
      // Fallback below
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
  };

  // Generate & export a Reeden-style Shareable Quote Card PNG
  const exportShareCard = async (quoteText: string) => {
    const canvas = document.createElement('canvas');
    canvas.width = 900;
    canvas.height = 560;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 3;
    ctx.strokeRect(36, 36, canvas.width - 72, canvas.height - 72);

    ctx.fillStyle = theme.accent;
    ctx.font = 'bold 54px Georgia, serif';
    ctx.fillText('“', 72, 125);

    ctx.fillStyle = theme.text;
    ctx.font = '26px Georgia, "Songti SC", serif';
    const words = quoteText.slice(0, 260).split('');
    let line = '';
    let y = 165;
    for (const ch of words) {
      const test = line + ch;
      if (ctx.measureText(test).width > 740) {
        ctx.fillText(line, 80, y);
        line = ch;
        y += 40;
        if (y > 410) break;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, 80, y);

    ctx.fillStyle = theme.muted;
    ctx.font = '18px -apple-system, sans-serif';
    ctx.fillText(`— ${book.title} · ${book.author}`, 80, 480);
    ctx.fillStyle = theme.accent;
    ctx.fillText('REEDEN', 750, 480);

    const dataUrl = canvas.toDataURL('image/png');
    const base64 = dataUrl.split(',')[1];
    const bin = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    if (window.reedenAPI) {
      await window.reedenAPI.saveExportFile(`${book.title}-quote.png`, bin, true);
    }
  };

  // AI Request Helper
  const sendAiPrompt = async (prompt: string) => {
    const userMsg = { role: 'user' as const, content: prompt };
    const nextHistory = [...aiMessages, userMsg];
    setAiMessages(nextHistory);
    setAiInput('');
    setAiLoading(true);
    setDrawer('ai');

    const contextSnippet = (currentChapter?.plainText || '').slice(0, 4000);
    const aiParams = {
      ...aiConfig,
      messages: [
        {
          role: 'system',
          content: `You are Reeden AI Reading Assistant. The user is reading "${book.title}" by ${book.author}, chapter "${currentChapter?.title || ''}". Chapter excerpt:\n${contextSnippet}`,
        },
        ...nextHistory,
      ],
    };
    const res = window.reedenAPI ? await window.reedenAPI.aiChat(aiParams) : await mobileAiChat(aiParams);

    setAiLoading(false);
    if (res?.ok && res.content) {
      setAiMessages((prev) => [...prev, { role: 'assistant', content: res.content! }]);
    } else {
      setAiMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: res?.error || 'Please configure your OpenAI or Claude API key in Settings → AI Assistant.',
        },
      ]);
    }
  };

  const persistTtsResume = (chIdx: number, segIdx: number, segText?: string) => {
    const nextResume = {
      chapterIndex: chIdx,
      segmentIndex: segIdx,
      segmentText: segText?.slice(0, 30),
      updatedAt: Date.now(),
    };
    ttsResumeRef.current = nextResume;
    onUpdateBook(book.id, { ttsResume: nextResume });
  };

  // Pre-compute multi-role segments for the current chapter so pre-warming & silent pre-synthesis run ahead of playback
  const currentChapterSegments = useMemo(() => {
    const text = currentChapter?.plainText || '';
    if (!text) return [];
    return segmentChapterForMultiRole(
      text,
      charVoices,
      ttsPresetId,
      ttsConfig.multiRoleEnabled !== false && charVoices.length > 1
    );
  }, [currentChapter?.plainText, charVoices, ttsPresetId, ttsConfig.multiRoleEnabled]);

  // Silent background Worker model prewarm + pre-synthesize first 2 upcoming clauses at resume/start position
  useEffect(() => {
    if (loading || pdfBuffer || comicPages || ttsPlaying || currentChapterSegments.length === 0) return;
    if (ttsConfig.provider && ttsConfig.provider !== 'offline_neural' && (ttsConfig.provider as string) !== 'edge_neural') {
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const resume = ttsResumeRef.current;
        const multiRole = ttsConfig.multiRoleEnabled !== false && charVoices.length > 1;
        const hasValidResumeInOtherChap =
          Boolean(resume) &&
          resume!.chapterIndex >= 0 &&
          resume!.chapterIndex < chapters.length &&
          resume!.chapterIndex !== chapterIdx &&
          Boolean(chapters[resume!.chapterIndex]?.plainText);
        const targetSegs = hasValidResumeInOtherChap
          ? segmentChapterForMultiRole(
              chapters[resume!.chapterIndex].plainText,
              charVoices,
              ttsPresetId,
              multiRole
            )
          : currentChapterSegments;
        if (targetSegs.length === 0) return;

        await prewarmTtsModelsForSegments(targetSegs);
        if (cancelled || !isNeuralModelReady()) return;

        const targetChapIdx = hasValidResumeInOtherChap ? resume!.chapterIndex : chapterIdx;
        const startIdx =
          resume && resume.chapterIndex === targetChapIdx
            ? Math.max(0, Math.min(targetSegs.length - 1, resume.segmentIndex))
            : 0;

        for (let offset = 0; offset < 2; offset++) {
          if (cancelled) break;
          const seg = targetSegs[startIdx + offset];
          if (!seg || !seg.text.trim()) continue;
          const preset = getVoicePreset(seg.voicePresetId);
          await prepareTtsSegmentAudio(
            seg.text,
            preset,
            ttsConfig,
            ttsRateRef.current,
            seg.speaker !== '旁白' || Boolean(seg.contextCue),
            'low',
            seg.contextCue,
            seg.prevMood
          ).catch(() => null);
        }
      } catch {
        // ignore prewarm failure
      }
    }, 900);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [loading, pdfBuffer, comicPages, ttsPlaying, chapterIdx, chapters, currentChapterSegments, charVoices, ttsPresetId, ttsConfig]);

  // Highlight currently read paragraph & smoothly scroll it into view
  useEffect(() => {
    const container = contentRef.current;
    if (!container) return;

    const clearPrevious = () => {
      container.querySelectorAll('.reeden-tts-active').forEach((el) => el.classList.remove('reeden-tts-active'));
    };

    if (!activeTtsHighlight) {
      clearPrevious();
      lastHighlightedIdxRef.current = -1;
      lastHighlightedChapterRef.current = -1;
      return;
    }

    if (lastHighlightedChapterRef.current !== activeTtsHighlight.chapterIndex) {
      lastHighlightedChapterRef.current = activeTtsHighlight.chapterIndex;
      lastHighlightedIdxRef.current = -1;
    }

    const targetRoot: Element | null =
      readerSettings.readingMode === 'vertical-rl'
        ? activeTtsHighlight.chapterIndex === chapterIdx
          ? container.querySelector('.reeden-prose')
          : null
        : container.querySelector(`section[data-chapter-idx="${activeTtsHighlight.chapterIndex}"]`);

    if (!targetRoot) return;

    const rawSeg =
      readerSettings.chineseConversion !== 'none'
        ? convertChinese(activeTtsHighlight.text, readerSettings.chineseConversion)
        : activeTtsHighlight.text;
    const segNorm = normalizeTtsMatchText(rawSeg);
    if (!segNorm) return;

    const leafSelector = 'p, div, h1, h2, h3, h4, h5, h6, li, blockquote';
    const blocks = Array.from(targetRoot.querySelectorAll(leafSelector))
      .filter((el) => !el.querySelector(leafSelector))
      .map((el) => ({ el, text: normalizeTtsMatchText(el.textContent || '') }))
      .filter((item) => item.text.length > 0);

    if (blocks.length === 0) return;

    const chosenIdx = findBestHighlightBlockIndex(
      blocks.map((b) => b.text),
      {
        segNorm,
        lastBlockIdx: lastHighlightedIdxRef.current,
        charRatio: activeTtsHighlight.charRatio,
        segmentIndex: activeTtsHighlight.segmentIndex,
        totalSegments: activeTtsHighlight.totalSegments,
      }
    );
    if (chosenIdx < 0) return;

    clearPrevious();
    lastHighlightedIdxRef.current = chosenIdx;
    const chosenEl = blocks[chosenIdx].el;
    chosenEl.classList.add('reeden-tts-active');

    const elRect = chosenEl.getBoundingClientRect();
    const cRect = container.getBoundingClientRect();
    if (elRect.top < cRect.top + 48 || elRect.bottom > cRect.bottom - 48) {
      chosenEl.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
    }
  }, [
    activeTtsHighlight,
    renderedChapters,
    chapterIdx,
    readerSettings.readingMode,
    readerSettings.chineseConversion,
  ]);

  const runTtsSegments = async (
    segments: TtsSegment[],
    options?: {
      chapterIndex?: number;
      startOffset?: number;
      segmentCharRatios?: number[];
      persistResume?: boolean;
      autoContinueNext?: boolean;
      initialPrefetchMap?: Map<number, Promise<Blob | null>>;
      isAutoContinuation?: boolean;
    }
  ) => {
    const sessionId = ++ttsSessionIdRef.current;
    ttsAbortRef.current = false;
    setTtsPlaying(true);
    setTtsPaused(false);
    setTtsBarVisible(true);

    const playChapterIdx = options?.chapterIndex ?? chapterIdx;
    const startOffset = options?.startOffset ?? 0;
    const shouldPersist = options?.persistResume !== false;
    const totalChapterSegments = Math.max(1, startOffset + segments.length);

    if (!options?.isAutoContinuation) {
      // Clear stale idle-prewarm queue jobs before scheduling active playback so startup never waits behind wrong segments
      cancelPendingTtsSynthesis();
    }

    if (import.meta.env.DEV) {
      lastAudioEndedAtRef.current = null;
      devLoggerRef.current?.push('playback_session_start', {
        chapterIndex: playChapterIdx,
        startOffset,
        segmentCount: segments.length,
        rate: ttsRateRef.current,
        multiRole: ttsConfig.multiRoleEnabled !== false && charVoices.length > 1,
      });
    }

    prewarmTtsModelsForSegments(segments);

    const prefetchMap = options?.initialPrefetchMap
      ? new Map<number, Promise<Blob | null>>(options.initialPrefetchMap)
      : new Map<number, Promise<Blob | null>>();
    let scheduledRate = ttsRateRef.current;
    let lastSavedBookPct = -1;
    let lastSyncedChapIdx = -1;
    const nextChapterHolder: {
      current: {
        chapterIndex: number;
        segments: TtsSegment[];
        prefetchMap: Map<number, Promise<Blob | null>>;
      } | null;
    } = { current: null };
    let nextChapterPreparedAttempted = false;

    const schedulePrefetch = (idx: number, priority: 'high' | 'low') => {
      if (
        idx < 0 ||
        idx >= segments.length ||
        prefetchMap.has(idx) ||
        ttsAbortRef.current ||
        sessionId !== ttsSessionIdRef.current
      ) {
        return;
      }
      const seg = segments[idx];
      if (!seg.text.trim()) return;
      const preset = getVoicePreset(seg.voicePresetId);
      prefetchMap.set(
        idx,
        prepareTtsSegmentAudio(
          seg.text,
          preset,
          ttsConfig,
          ttsRateRef.current,
          seg.speaker !== '旁白' || Boolean(seg.contextCue),
          priority,
          seg.contextCue,
          seg.prevMood
        ).catch(() => null)
      );
    };

    const scheduleNextChapterPrefetch = (nextSegIdx: number) => {
      if (
        nextSegIdx < 0 ||
        !options?.autoContinueNext ||
        playChapterIdx + 1 >= chapters.length ||
        ttsAbortRef.current ||
        sessionId !== ttsSessionIdRef.current
      ) {
        return;
      }
      const nextChapIdx = playChapterIdx + 1;
      if (!nextChapterHolder.current && !nextChapterPreparedAttempted) {
        nextChapterPreparedAttempted = true;
        const nextText = chapters[nextChapIdx]?.plainText || '';
        if (!nextText) return;
        const nextSegs = segmentChapterForMultiRole(
          nextText,
          charVoices,
          ttsPresetId,
          ttsConfig.multiRoleEnabled !== false && charVoices.length > 1
        );
        if (nextSegs.length === 0) return;
        nextChapterHolder.current = {
          chapterIndex: nextChapIdx,
          segments: nextSegs,
          prefetchMap: new Map<number, Promise<Blob | null>>(),
        };
      }
      const nextChapterPrep = nextChapterHolder.current;
      if (!nextChapterPrep || nextSegIdx >= nextChapterPrep.segments.length) return;
      if (nextChapterPrep.prefetchMap.has(nextSegIdx)) return;
      const seg = nextChapterPrep.segments[nextSegIdx];
      if (!seg.text.trim()) return;
      const preset = getVoicePreset(seg.voicePresetId);
      nextChapterPrep.prefetchMap.set(
        nextSegIdx,
        prepareTtsSegmentAudio(
          seg.text,
          preset,
          ttsConfig,
          ttsRateRef.current,
          seg.speaker !== '旁白' || Boolean(seg.contextCue),
          'low',
          seg.contextCue,
          seg.prevMood
        ).catch(() => null)
      );
    };

    try {
      for (let i = 0; i < segments.length; i++) {
        if (ttsAbortRef.current || sessionId !== ttsSessionIdRef.current) break;
        const seg = segments[i];
        if (!seg.text.trim()) continue;

        if (scheduledRate !== ttsRateRef.current) {
          cancelPendingTtsSynthesis();
          prefetchMap.clear();
          nextChapterHolder.current?.prefetchMap.clear();
          scheduledRate = ttsRateRef.current;
        }

        const absSegIdx = startOffset + i;
        if (shouldPersist) {
          persistTtsResume(playChapterIdx, absSegIdx, seg.text);
        }

        const charRatio = options?.segmentCharRatios?.[absSegIdx];
        const segRatio = (absSegIdx + 1) / Math.max(1, totalChapterSegments);
        const nextChapProg = Math.max(
          0,
          Math.min(1, typeof charRatio === 'number' ? Math.max(charRatio, segRatio) : segRatio)
        );
        const roundedChapProg = Math.round(nextChapProg * 1000) / 1000;
        setChapterProgress(roundedChapProg);
        if (lastSyncedChapIdx !== playChapterIdx) {
          lastSyncedChapIdx = playChapterIdx;
          setChapterIdx((prev) => (prev === playChapterIdx ? prev : playChapterIdx));
          setTocSelectedIdx((prev) => (prev === playChapterIdx ? prev : playChapterIdx));
        }
        if (shouldPersist && chapters.length > 0) {
          const nextBookPct = Math.max(
            1,
            Math.round(((playChapterIdx + roundedChapProg) / chapters.length) * 100)
          );
          if (nextBookPct !== lastSavedBookPct) {
            lastSavedBookPct = nextBookPct;
            onUpdateBook(book.id, {
              currentChapterIndex: playChapterIdx,
              progress: nextBookPct,
              status: nextBookPct >= 100 ? 'finished' : 'reading',
              lastReadAt: Date.now(),
            });
          }
        }

        const preset = getVoicePreset(seg.voicePresetId);
        setCurrentSpeakerLabel(`${seg.speaker} · ${preset.label.split('·')[0].trim()}`);
        setCurrentMood(seg.mood || 'neutral');
        setActiveTtsHighlight({
          chapterIndex: playChapterIdx,
          text: seg.text,
          segmentIndex: absSegIdx,
          totalSegments: totalChapterSegments,
          charRatio,
        });

        // Pipeline: current (+ first follow-up on start) high-priority + next 8 clauses (spilling into next chapter)
        schedulePrefetch(i, 'high');
        if (i === 0) {
          schedulePrefetch(i + 1, 'high');
        }
        for (let ahead = 1; ahead <= 8; ahead++) {
          if (i + ahead < segments.length) {
            schedulePrefetch(i + ahead, 'low');
          } else {
            scheduleNextChapterPrefetch(i + ahead - segments.length);
          }
        }

        const waitStart = import.meta.env.DEV ? performance.now() : 0;
        let hintTimer: number | undefined;
        if (sessionId === ttsSessionIdRef.current) {
          hintTimer = window.setTimeout(() => {
            if (sessionId === ttsSessionIdRef.current && !ttsAbortRef.current) {
              setTtsStatusHint(
                !isNeuralModelReady()
                  ? lang === 'zh'
                    ? '加载语音模型...'
                    : 'Loading voice...'
                  : lang === 'zh'
                  ? '合成中...'
                  : 'Synthesizing...'
              );
            }
          }, 220);
        }
        const preparedBlob = await prefetchMap.get(i)!;
        if (hintTimer !== undefined) window.clearTimeout(hintTimer);
        prefetchMap.delete(i);
        if (sessionId === ttsSessionIdRef.current) {
          setTtsStatusHint('');
        }
        if (ttsAbortRef.current || sessionId !== ttsSessionIdRef.current) break;

        if (import.meta.env.DEV) {
          const waitMs = Math.round(performance.now() - waitStart);
          const gapMs =
            lastAudioEndedAtRef.current !== null
              ? Math.round(performance.now() - lastAudioEndedAtRef.current)
              : null;
          const blobBytes = preparedBlob ? preparedBlob.size : 0;
          devLoggerRef.current?.push('segment_ready', {
            chapterIndex: playChapterIdx,
            segIdx: absSegIdx,
            speaker: seg.speaker,
            mood: seg.mood || 'neutral',
            chars: seg.text.length,
            waitMs,
            gapMs,
            blobBytes,
            isStall: (gapMs ?? 0) > 300 || waitMs > 300,
            textPreview: seg.text.slice(0, 24),
          });
        }

        const playStartedAt = import.meta.env.DEV ? performance.now() : 0;
        if (preparedBlob && preparedBlob.size > 44) {
          await playPreparedTtsBlob(preparedBlob);
        } else if (preparedBlob === null) {
          await speakWithSystemMandarinFallback(seg.text, preset, ttsRateRef.current, voices);
        }
        if (import.meta.env.DEV) {
          const playMs = Math.round(performance.now() - playStartedAt);
          devLoggerRef.current?.push('segment_play_done', {
            chapterIndex: playChapterIdx,
            segIdx: absSegIdx,
            playMs,
          });
          lastAudioEndedAtRef.current = performance.now();
        }
      }

      if (!ttsAbortRef.current && sessionId === ttsSessionIdRef.current) {
        if (options?.autoContinueNext && playChapterIdx + 1 < chapters.length) {
          const nextChapIdx = playChapterIdx + 1;
          const preparedNext =
            nextChapterHolder.current && nextChapterHolder.current.chapterIndex === nextChapIdx
              ? nextChapterHolder.current
              : null;
          const nextSegs =
            preparedNext?.segments ||
            (() => {
              const nextText = chapters[nextChapIdx]?.plainText || '';
              return nextText
                ? segmentChapterForMultiRole(
                    nextText,
                    charVoices,
                    ttsPresetId,
                    ttsConfig.multiRoleEnabled !== false && charVoices.length > 1
                  )
                : [];
            })();
          if (nextSegs.length > 0) {
            goToChapter(nextChapIdx);
            await runTtsSegments(nextSegs, {
              chapterIndex: nextChapIdx,
              startOffset: 0,
              segmentCharRatios: computeSegmentCharRatios(nextSegs),
              persistResume: true,
              autoContinueNext: true,
              initialPrefetchMap: preparedNext?.prefetchMap,
              isAutoContinuation: true,
            });
            return;
          }
        }
        stopAllTtsPlayback();
        setTtsPlaying(false);
        setTtsPaused(false);
        setCurrentSpeakerLabel('');
        setCurrentMood('neutral');
        setActiveTtsHighlight(null);
        lastHighlightedIdxRef.current = -1;
      }
    } catch (err) {
      console.error('[TTS] playback loop error:', err);
      if (sessionId === ttsSessionIdRef.current) {
        stopAllTtsPlayback();
        setTtsPlaying(false);
        setTtsPaused(false);
        setCurrentSpeakerLabel('');
        setCurrentMood('neutral');
        setActiveTtsHighlight(null);
        lastHighlightedIdxRef.current = -1;
      }
    } finally {
      prefetchMap.clear();
      if (sessionId === ttsSessionIdRef.current) {
        setTtsStatusHint('');
      }
    }
  };

  const pauseTtsPlayback = () => {
    ttsSessionIdRef.current += 1;
    ttsAbortRef.current = true;
    stopAllTtsPlayback();
    setTtsPlaying(false);
    setTtsPaused(true);
    setTtsBarVisible(true);
    setCurrentMood('neutral');
    setTtsStatusHint('');
    if (import.meta.env.DEV) {
      devLoggerRef.current?.push('playback_pause', { chapterIndex: chapterIdx });
      devLoggerRef.current?.flush(false);
    }
  };

  const stopAndHideTtsBar = () => {
    ttsSessionIdRef.current += 1;
    ttsAbortRef.current = true;
    stopAllTtsPlayback();
    setTtsPlaying(false);
    setTtsPaused(false);
    setTtsBarVisible(false);
    setCurrentSpeakerLabel('');
    setCurrentMood('neutral');
    setTtsStatusHint('');
    setActiveTtsHighlight(null);
    lastHighlightedIdxRef.current = -1;
    if (import.meta.env.DEV) {
      devLoggerRef.current?.push('playback_stop', { chapterIndex: chapterIdx });
      devLoggerRef.current?.flush(false);
    }
  };

  const startTtsAt = async (targetChapIdx: number, targetSegIdx: number) => {
    ttsSessionIdRef.current += 1;
    ttsAbortRef.current = true;
    lastHighlightedIdxRef.current = -1;
    stopAllTtsPlayback();
    unlockAudioOnUserGesture();
    await new Promise((r) => window.setTimeout(r, 25));

    const clampedChap = Math.max(0, Math.min(chapters.length - 1, targetChapIdx));
    if (clampedChap !== chapterIdx) {
      goToChapter(clampedChap);
    }
    const text = chapters[clampedChap]?.plainText || '';
    if (!text) return;

    const allSegs = segmentChapterForMultiRole(
      text,
      charVoices,
      ttsPresetId,
      ttsConfig.multiRoleEnabled !== false && charVoices.length > 1
    );
    if (allSegs.length === 0) return;

    const safeSegIdx = Math.max(0, Math.min(allSegs.length - 1, targetSegIdx));
    await runTtsSegments(allSegs.slice(safeSegIdx), {
      chapterIndex: clampedChap,
      startOffset: safeSegIdx,
      segmentCharRatios: computeSegmentCharRatios(allSegs),
      persistResume: true,
      autoContinueNext: true,
    });
  };

  // Start / Pause / Resume Multi-Role TTS (resumes from saved book.ttsResume if present!)
  const toggleTts = async () => {
    if (ttsPlaying) {
      pauseTtsPlayback();
      return;
    }
    const resume = ttsResumeRef.current;
    if (resume && resume.chapterIndex >= 0 && resume.chapterIndex < chapters.length) {
      await startTtsAt(resume.chapterIndex, resume.segmentIndex);
    } else {
      await startTtsAt(chapterIdx, 0);
    }
  };

  // Read ONLY the selected text (does NOT overwrite saved chapter resume position)
  const playSelectedText = async (selectedText: string) => {
    ttsSessionIdRef.current += 1;
    ttsAbortRef.current = true;
    lastHighlightedIdxRef.current = -1;
    stopAllTtsPlayback();
    unlockAudioOnUserGesture();
    await new Promise((r) => window.setTimeout(r, 25));

    const segments = segmentChapterForMultiRole(
      selectedText,
      charVoices,
      ttsPresetId,
      ttsConfig.multiRoleEnabled !== false && charVoices.length > 1
    );
    await runTtsSegments(segments, {
      persistResume: false,
      autoContinueNext: false,
    });
  };

  // "从此听": segment full chapter for accurate speaker context, update saved ttsResume & read continuously from the exact selected spot!
  const startTtsFromSelection = async (selection: {
    text: string;
    chapterIndex?: number;
    paragraphText?: string;
    chapterRatio?: number;
  }) => {
    ttsSessionIdRef.current += 1;
    ttsAbortRef.current = true;
    lastHighlightedIdxRef.current = -1;
    stopAllTtsPlayback();
    unlockAudioOnUserGesture();
    await new Promise((r) => window.setTimeout(r, 25));

    const multiRole = ttsConfig.multiRoleEnabled !== false && charVoices.length > 1;
    const convertForMatch = (t: string) =>
      readerSettings.chineseConversion !== 'none'
        ? convertChinese(t, readerSettings.chineseConversion)
        : t;

    const primaryChapIdx =
      typeof selection.chapterIndex === 'number' &&
      selection.chapterIndex >= 0 &&
      selection.chapterIndex < chapters.length
        ? selection.chapterIndex
        : chapterIdx;

    let targetChapIdx = primaryChapIdx;
    const primaryText = chapters[primaryChapIdx]?.plainText || '';
    let targetSegments: TtsSegment[] = primaryText
      ? segmentChapterForMultiRole(primaryText, charVoices, ttsPresetId, multiRole)
      : [];
    let startIdx =
      targetSegments.length > 0
        ? findBestStartSegmentIndex(targetSegments, {
            selectedText: selection.text,
            paragraphText: selection.paragraphText,
            chapterRatio: selection.chapterRatio,
            convertText: convertForMatch,
          })
        : -1;

    // Fallback: search adjacent rendered chapters only if primary chapter wasn't explicitly anchored or failed to match
    if (startIdx < 0 && typeof selection.chapterIndex !== 'number') {
      const candidateIndices = Array.from(
        new Set([
          ...Array.from({ length: loadedRange[1] - loadedRange[0] + 1 }, (_, k) => loadedRange[0] + k),
          chapterIdx + 1,
          chapterIdx - 1,
        ])
      ).filter((idx) => idx >= 0 && idx < chapters.length && idx !== primaryChapIdx);

      for (const candIdx of candidateIndices) {
        const candText = chapters[candIdx]?.plainText || '';
        if (!candText) continue;
        const candSegs = segmentChapterForMultiRole(candText, charVoices, ttsPresetId, multiRole);
        const found = findBestStartSegmentIndex(candSegs, {
          selectedText: selection.text,
          paragraphText: selection.paragraphText,
          convertText: convertForMatch,
        });
        if (found >= 0) {
          targetChapIdx = candIdx;
          targetSegments = candSegs;
          startIdx = found;
          break;
        }
      }
    }

    if (targetSegments.length === 0) return;
    if (startIdx < 0) startIdx = 0;

    const charRatios = computeSegmentCharRatios(targetSegments);
    const initChapProg = Math.max(
      0,
      Math.min(1, charRatios[startIdx] ?? (startIdx + 1) / Math.max(1, targetSegments.length))
    );
    const roundedInitProg = Math.round(initChapProg * 1000) / 1000;
    setChapterProgress(roundedInitProg);
    setChapterIdx((prev) => (prev === targetChapIdx ? prev : targetChapIdx));
    setTocSelectedIdx((prev) => (prev === targetChapIdx ? prev : targetChapIdx));
    if (chapters.length > 0) {
      const nextBookPct = Math.max(
        1,
        Math.round(((targetChapIdx + roundedInitProg) / chapters.length) * 100)
      );
      onUpdateBook(book.id, {
        currentChapterIndex: targetChapIdx,
        progress: nextBookPct,
        status: nextBookPct >= 100 ? 'finished' : 'reading',
        lastReadAt: Date.now(),
      });
    }

    persistTtsResume(targetChapIdx, startIdx, targetSegments[startIdx]?.text);
    await runTtsSegments(targetSegments.slice(startIdx), {
      chapterIndex: targetChapIdx,
      startOffset: startIdx,
      segmentCharRatios: charRatios,
      persistResume: true,
      autoContinueNext: true,
    });
  };

  // Add selected text as a book character with smart role/voice inference and open TTS character sheet
  const addSelectedAsCharacter = (rawText: string) => {
    const cleanName = rawText.replace(/[“”"「」『』，。！？；：、\s]/g, '').slice(0, 12);
    if (!cleanName) return;

    const existing = charVoices.find((c) => c.name === cleanName);
    if (!existing) {
      let roleType: BookCharacterVoice['roleType'] = 'male';
      if (/奶|婆|太婆|老妪|老太/.test(cleanName)) roleType = 'elder_female';
      else if (/爷|太爷|老汉|老头|老者|老丈/.test(cleanName)) roleType = 'elder_male';
      else if (/婶|大娘|嫂|夫人|太太|姨|妈|妇女/.test(cleanName)) roleType = 'woman';
      else if (/姐/.test(cleanName)) roleType = 'mature_female';
      else if (/妹|丫头|姑娘|萝莉|小姐/.test(cleanName)) roleType = 'loli';
      else if (/小宝|娃娃|童/.test(cleanName)) roleType = 'child';
      else if (/大叔|掌门|宗主|将军|老爷|村长|道长|师父|师傅/.test(cleanName)) roleType = 'deep_male';
      else if (/少爷|公子|师弟|小哥/.test(cleanName)) roleType = 'boy';

      const voicePresetId = roleTypeToDefaultPreset(roleType);
      const next: BookCharacterVoice[] = [
        ...charVoices,
        { name: cleanName, roleType, voicePresetId, mentions: 1 },
      ];
      setCharVoices(next);
      onUpdateBook(book.id, { characterVoices: next });
    }
    setCharSearchQuery(cleanName);
    setDrawer('tts');
  };

  const handleAnalyzeCharacters = async () => {
    if (chapters.length === 0) return;
    setAnalyzingChars(true);
    setAnalysisProgress({ currentChapter: 0, totalChapters: chapters.length, stage: '准备扫描全书…', foundCount: 0 });
    const res = await analyzeBookCharacters(chapters, aiConfig, (p) => setAnalysisProgress(p));
    setCharVoices(res.characters);
    onUpdateBook(book.id, { characterVoices: res.characters });
    setAnalyzingChars(false);
    setAnalysisProgress(null);
  };

  const updateCharVoice = (name: string, voicePresetId: string) => {
    const next = charVoices.map((c) => (c.name === name ? { ...c, voicePresetId } : c));
    setCharVoices(next);
    onUpdateBook(book.id, { characterVoices: next });
  };

  const removeCharVoice = (name: string) => {
    const next = charVoices.filter((c) => c.name !== name);
    setCharVoices(next);
    onUpdateBook(book.id, { characterVoices: next });
  };

  // Search matches across chapters
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const hits: Array<{ chapterIndex: number; title: string; excerpt: string }> = [];
    chapters.forEach((ch, idx) => {
      const pos = ch.plainText.toLowerCase().indexOf(q);
      if (pos !== -1) {
        const start = Math.max(0, pos - 30);
        const end = Math.min(ch.plainText.length, pos + q.length + 50);
        hits.push({ chapterIndex: idx, title: ch.title, excerpt: `…${ch.plainText.slice(start, end)}…` });
      }
    });
    return hits.slice(0, 40);
  }, [searchQuery, chapters]);

  const footnoteStyleClass: Record<FootnoteStyle, string> = {
    paper: 'rounded-xl shadow-xl border',
    bubble: 'rounded-2xl shadow-lg border-2',
    sticky: 'rounded-xs shadow-md border-l-4',
    classic: 'rounded-none shadow-sm border',
  };

  const isBookmarked = bookmarks.some((b) => b.bookId === book.id && b.chapterIndex === chapterIdx);

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col select-text transition-colors duration-200"
      style={{
        backgroundColor: theme.bg,
        color: theme.text,
        ['--reader-accent' as any]: theme.accent,
        ['--reader-border' as any]: theme.border,
        ['--reader-para-spacing' as any]: `${readerSettings.paragraphSpacing}px`,
        ['--reader-indent' as any]: `${readerSettings.textIndent}em`,
      }}
    >
      <DynamicEffectCanvas effect={readerSettings.dynamicEffect} isDark={theme.isDark} />

      {/* Top Reader Chrome Bar — Clean Back + Title + Single Menu Button */}
      <header
        className="min-h-12 titlebar-drag pl-3 md:pl-20 pr-3 md:pr-4 flex items-center justify-between gap-2 border-b shrink-0 z-30"
        style={{
          backgroundColor: theme.surface,
          borderColor: theme.border,
          paddingTop: 'env(safe-area-inset-top)',
        }}
      >
        <div className="flex items-center gap-2 titlebar-no-drag min-w-0 flex-1">
          <button
            onClick={onClose}
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium hover:bg-black/8 cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft size={16} />
            <span className="hidden sm:inline">{t('backToShelf', lang)}</span>
          </button>
          <span className="text-xs font-semibold truncate">{currentChapter?.title || book.title}</span>
          <button
            onClick={() => {
              setTocSelectedIdx(chapterIdx);
              setDrawer(drawer === 'toc' ? 'none' : 'toc');
            }}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium hover:bg-black/8 cursor-pointer shrink-0 border"
            style={{ borderColor: theme.border }}
          >
            <List size={13} />
            <span>{lang === 'zh' ? '目录' : 'TOC'}</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 titlebar-no-drag shrink-0">
          {isBookmarked && (
            <Bookmark size={14} fill={theme.accent} style={{ color: theme.accent }} className="shrink-0" />
          )}
          <button
            onClick={() => setDrawer(drawer === 'none' ? 'menu' : 'none')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium hover:bg-black/8 cursor-pointer"
          >
            <Menu size={16} />
            <span>{lang === 'zh' ? '菜单' : 'Menu'}</span>
          </button>
        </div>
      </header>

      {/* Main Reading Area */}
      <div className="flex-1 relative overflow-hidden flex">
        {loading ? (
          <div className="flex-1 flex items-center justify-center text-sm opacity-60">Opening book...</div>
        ) : pdfBuffer ? (
          <div className="flex-1 overflow-hidden">
            <PdfReaderView
              data={pdfBuffer}
              settings={readerSettings}
              theme={theme}
              initialPage={book.currentPage || 1}
              onPageChange={(page, total) => {
                onUpdateBook(book.id, {
                  currentPage: page,
                  totalPages: total,
                  progress: Math.round((page / Math.max(1, total)) * 100),
                  status: page >= total ? 'finished' : 'reading',
                  lastReadAt: Date.now(),
                });
              }}
              onUpdateSettings={onUpdateReaderSettings}
            />
          </div>
        ) : comicPages ? (
          <div className="flex-1 overflow-hidden">
            <ComicReaderView
              pages={comicPages}
              settings={readerSettings}
              theme={theme}
              initialPage={book.currentPage || 1}
              onPageChange={(page, total) => {
                onUpdateBook(book.id, {
                  currentPage: page,
                  totalPages: total,
                  progress: Math.round((page / Math.max(1, total)) * 100),
                  status: page >= total ? 'finished' : 'reading',
                  lastReadAt: Date.now(),
                });
              }}
              onUpdateSettings={onUpdateReaderSettings}
            />
          </div>
        ) : (
          <div
            ref={contentRef}
            onClick={handleProseClick}
            onMouseUp={() => updateSelectionFromDom(false)}
            onTouchEnd={() => window.setTimeout(() => updateSelectionFromDom(true), 80)}
            onScroll={handleContainerScroll}
            className={`flex-1 h-full overflow-y-auto relative ${
              readerSettings.paperTexture && readerSettings.paperTexture !== 'none'
                ? `reeden-tex-${readerSettings.paperTexture}`
                : ''
            } ${
              readerSettings.readingMode === 'vertical-rl' ? 'flex items-center justify-center p-6' : 'py-6 md:py-10'
            }`}
            style={{
              paddingLeft: readerSettings.readingMode === 'vertical-rl' ? undefined : `${Math.min(readerSettings.marginX, window.innerWidth < 640 ? 22 : readerSettings.marginX)}px`,
              paddingRight: readerSettings.readingMode === 'vertical-rl' ? undefined : `${Math.min(readerSettings.marginX, window.innerWidth < 640 ? 22 : readerSettings.marginX)}px`,
              '--tts-highlight-bg': `${theme.accent}26`,
            } as React.CSSProperties}
          >
            {readerSettings.customCss && <style>{readerSettings.customCss}</style>}

            {activeSearchHighlight && (
              <div className="max-w-3xl mx-auto mb-4 flex items-center justify-between px-3 py-1.5 rounded-lg text-xs border sticky top-0 z-10 backdrop-blur-xs" style={{ borderColor: theme.accent, backgroundColor: `${theme.surface}ee` }}>
                <span>
                  {lang === 'zh' ? `已高亮搜索词：「${activeSearchHighlight}」` : `Highlighting: "${activeSearchHighlight}"`}
                </span>
                <button
                  onClick={() => setActiveSearchHighlight('')}
                  className="underline font-semibold cursor-pointer"
                  style={{ color: theme.accent }}
                >
                  {lang === 'zh' ? '清除' : 'Clear'}
                </button>
              </div>
            )}

            {readerSettings.readingMode === 'vertical-rl' ? (
              <div
                className="w-full h-full max-w-5xl rounded-lg border-2 p-2 overflow-hidden relative"
                style={{ borderColor: `${theme.accent}55`, backgroundColor: theme.surface }}
              >
                <div
                  className="w-full h-full border reeden-prose reeden-vertical"
                  style={{
                    borderColor: `${theme.accent}33`,
                    fontFamily: readerSettings.fontFamily,
                    fontSize: `${readerSettings.fontSize}px`,
                    lineHeight: readerSettings.lineHeight,
                  }}
                  dangerouslySetInnerHTML={{ __html: processedHtml }}
                />
              </div>
            ) : (
              <div className="space-y-12">
                {renderedChapters.map(({ idx, html }) => (
                  <section
                    key={chapters[idx]?.id || idx}
                    data-chapter-idx={idx}
                    className={`mx-auto reeden-prose ${
                      readerSettings.titleStyle ? `reeden-title-${readerSettings.titleStyle}` : ''
                    } max-w-3xl`}
                    style={{
                      fontFamily: readerSettings.fontFamily,
                      fontSize: `${readerSettings.fontSize}px`,
                      lineHeight: readerSettings.lineHeight,
                    }}
                    dangerouslySetInnerHTML={{ __html: html }}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Right Side Drawer (TOC / Typography / Theme / Rules / TTS / Search / AI / Editor) */}
        {drawer !== 'none' && (
          <aside
            className="fixed inset-y-0 right-0 md:static w-full sm:w-80 shrink-0 border-l flex flex-col overflow-hidden z-40 shadow-xl"
            style={{
              backgroundColor: theme.surface,
              borderColor: theme.border,
              paddingTop: 'env(safe-area-inset-top)',
            }}
          >
            <div className="px-4 py-3 border-b flex items-center justify-between text-xs font-semibold gap-2" style={{ borderColor: theme.border }}>
              <div className="flex items-center gap-2 min-w-0">
                {drawer !== 'menu' && (
                  <button
                    onClick={() => setDrawer('menu')}
                    className="p-1 rounded hover:bg-black/10 cursor-pointer shrink-0"
                    title={lang === 'zh' ? '返回菜单' : 'Back to Menu'}
                  >
                    <ChevronLeft size={16} />
                  </button>
                )}
                <span className="truncate text-sm">
                  {drawer === 'menu'
                    ? book.title
                    : drawer === 'toc'
                    ? book.title
                    : drawer === 'search'
                    ? lang === 'zh'
                      ? '全文搜索'
                      : 'Search'
                    : drawer === 'typography'
                    ? t('typography', lang)
                    : drawer === 'theme'
                    ? t('theme', lang)
                    : drawer === 'rules'
                    ? t('replaceRules', lang)
                    : drawer === 'tts'
                    ? t('tts', lang)
                    : drawer === 'editor'
                    ? t('editor', lang)
                    : t('aiAssistant', lang)}
                </span>
              </div>
              <button onClick={() => setDrawer('none')} className="p-1.5 rounded hover:bg-black/10 cursor-pointer shrink-0">
                <X size={16} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
              {drawer === 'menu' && (
                <div className="space-y-1.5">
                  {(
                    [
                      {
                        icon: Bookmark,
                        label: isBookmarked
                          ? lang === 'zh'
                            ? '取消本章书签'
                            : 'Remove Bookmark'
                          : lang === 'zh'
                          ? '添加本章书签'
                          : 'Add Bookmark',
                        active: isBookmarked,
                        onClick: () =>
                          onAddBookmark({
                            bookId: book.id,
                            chapterIndex: chapterIdx,
                            chapterTitle: currentChapter?.title || book.title,
                            excerpt: (currentChapter?.plainText || '').slice(0, 90),
                          }),
                      },
                      {
                        icon: Search,
                        label: lang === 'zh' ? '全文搜索' : 'Search in Book',
                        onClick: () => setDrawer('search'),
                      },
                      {
                        icon: Type,
                        label: lang === 'zh' ? '排版设置' : 'Typography',
                        onClick: () => setDrawer('typography'),
                      },
                      {
                        icon: Palette,
                        label: lang === 'zh' ? '主题与背景' : 'Themes & Effects',
                        onClick: () => setDrawer('theme'),
                      },
                      {
                        icon: ttsPlaying ? Volume2 : VolumeX,
                        label: ttsPlaying
                          ? lang === 'zh'
                            ? '听书朗读（播放中）'
                            : 'Read Aloud (Playing)'
                          : lang === 'zh'
                          ? '听书朗读'
                          : 'Read Aloud (TTS)',
                        active: ttsPlaying,
                        onClick: () => setDrawer('tts'),
                      },
                      {
                        icon: autoReading ? Pause : Play,
                        label: autoReading
                          ? lang === 'zh'
                            ? '暂停自动阅读'
                            : 'Pause Auto-Read'
                          : lang === 'zh'
                          ? '开启自动阅读'
                          : 'Start Auto-Read',
                        active: autoReading,
                        onClick: () => {
                          setAutoReading(!autoReading);
                          setDrawer('none');
                        },
                      },
                      {
                        icon: Wand2,
                        label: lang === 'zh' ? '替换与高亮规则' : 'Replace & Highlight Rules',
                        onClick: () => setDrawer('rules'),
                      },
                      {
                        icon: Edit3,
                        label: lang === 'zh' ? '编辑章节文本' : 'Chapter Editor',
                        onClick: () => {
                          setEditorText(currentChapter?.contentHtml || '');
                          setDrawer('editor');
                        },
                      },
                      {
                        icon: Sparkles,
                        label: lang === 'zh' ? 'AI 阅读助手' : 'AI Assistant',
                        onClick: () => setDrawer('ai'),
                      },
                    ] as Array<{ icon: any; label: string; active?: boolean; onClick: () => void }>
                  ).map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.label}
                        onClick={item.onClick}
                        className="w-full flex items-center justify-between px-3.5 py-3 rounded-xl border hover:opacity-90 cursor-pointer transition-colors"
                        style={{
                          borderColor: item.active ? theme.accent : theme.border,
                          backgroundColor: item.active ? `${theme.accent}18` : theme.bg,
                          color: item.active ? theme.accent : theme.text,
                        }}
                      >
                        <span className="flex items-center gap-3 text-[13px] font-medium">
                          <Icon size={17} fill={item.icon === Bookmark && item.active ? theme.accent : 'none'} />
                          {item.label}
                        </span>
                        <ChevronRight size={14} className="opacity-50" />
                      </button>
                    );
                  })}
                </div>
              )}

              {drawer === 'toc' && (
                <div className="space-y-1">
                  {chapters.map((ch, idx) => {
                    const isSelected = idx === tocSelectedIdx;
                    const isCurrent = idx === chapterIdx;
                    return (
                      <div
                        key={ch.id}
                        onClick={() => setTocSelectedIdx(idx)}
                        className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl cursor-pointer transition-colors ${
                          isSelected ? 'font-semibold' : 'opacity-80 hover:opacity-100'
                        }`}
                        style={
                          isSelected
                            ? { backgroundColor: `${theme.accent}20`, color: theme.accent }
                            : isCurrent
                            ? { backgroundColor: `${theme.border}40` }
                            : undefined
                        }
                      >
                        <span className="truncate text-[13px]">{ch.title}</span>
                        {isSelected && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              goToChapter(idx);
                              setDrawer('none');
                            }}
                            className="shrink-0 px-3 py-1 rounded-full text-[11px] font-semibold text-white cursor-pointer shadow-xs"
                            style={{ backgroundColor: theme.accent }}
                          >
                            {lang === 'zh' ? '前往' : 'Go'}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {drawer === 'typography' && (
                <div className="space-y-4">
                  <div>
                    <label className="block opacity-70 mb-1.5">{lang === 'zh' ? '排版模式' : 'Layout Mode'}</label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'single', label: t('singlePage', lang) },
                          { id: 'scroll', label: t('scrollMode', lang) },
                          { id: 'vertical-rl', label: t('verticalMode', lang) },
                        ] as const
                      ).map((m) => {
                        const effectiveMode =
                          readerSettings.readingMode === 'two-page' ? 'single' : readerSettings.readingMode;
                        const active = effectiveMode === m.id;
                        return (
                          <button
                            key={m.id}
                            onClick={() => onUpdateReaderSettings({ readingMode: m.id })}
                            className="px-2.5 py-1.5 rounded-lg border text-center cursor-pointer"
                            style={{
                              borderColor: active ? theme.accent : theme.border,
                              backgroundColor: active ? `${theme.accent}18` : undefined,
                            }}
                          >
                            {m.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block opacity-70 mb-1">{lang === 'zh' ? '字体' : 'Font Family'}</label>
                    <select
                      value={readerSettings.fontFamily}
                      onChange={(e) => onUpdateReaderSettings({ fontFamily: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg border bg-transparent"
                      style={{ borderColor: theme.border }}
                    >
                      <option value='Georgia, "Songti SC", "Noto Serif SC", serif'>{lang === 'zh' ? '书刊衬线（宋体 / Georgia）' : 'Editorial Serif'}</option>
                      <option value='"Kaiti SC", "STKaiti", Georgia, serif'>{lang === 'zh' ? '古典楷体' : 'Classical Kai'}</option>
                      <option value='-apple-system, "PingFang SC", Inter, sans-serif'>{lang === 'zh' ? '现代无衬线（苹方）' : 'Clean Sans'}</option>
                      {customFonts.map((f) => (
                        <option key={f.fileName} value={`"${f.name}", serif`}>
                          {f.name} ({lang === 'zh' ? '自定义' : 'Custom'})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="flex justify-between opacity-70 mb-1">
                      <span>{lang === 'zh' ? '字号' : 'Font Size'}</span>
                      <span>{readerSettings.fontSize}px</span>
                    </label>
                    <input
                      type="range"
                      min={13}
                      max={32}
                      value={readerSettings.fontSize}
                      onChange={(e) => onUpdateReaderSettings({ fontSize: Number(e.target.value) })}
                      className="w-full accent-[#B14530]"
                    />
                  </div>

                  <div>
                    <label className="flex justify-between opacity-70 mb-1">
                      <span>{lang === 'zh' ? '行距' : 'Line Height'}</span>
                      <span>{readerSettings.lineHeight.toFixed(2)}</span>
                    </label>
                    <input
                      type="range"
                      min={1.3}
                      max={2.5}
                      step={0.05}
                      value={readerSettings.lineHeight}
                      onChange={(e) => onUpdateReaderSettings({ lineHeight: Number(e.target.value) })}
                      className="w-full accent-[#B14530]"
                    />
                  </div>

                  <div>
                    <label className="flex justify-between opacity-70 mb-1">
                      <span>{lang === 'zh' ? '左右页边距' : 'Margins'}</span>
                      <span>{readerSettings.marginX}px</span>
                    </label>
                    <input
                      type="range"
                      min={16}
                      max={140}
                      value={readerSettings.marginX}
                      onChange={(e) => onUpdateReaderSettings({ marginX: Number(e.target.value) })}
                      className="w-full accent-[#B14530]"
                    />
                  </div>

                  <div>
                    <label className="block opacity-70 mb-1">{lang === 'zh' ? '简繁转换' : 'Chinese Script'}</label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'none', label: '原版' },
                          { id: 's2t', label: '简 → 繁' },
                          { id: 't2s', label: '繁 → 简' },
                        ] as const
                      ).map((c) => (
                        <button
                          key={c.id}
                          onClick={() => onUpdateReaderSettings({ chineseConversion: c.id })}
                          className="py-1 rounded border cursor-pointer"
                          style={{
                            borderColor: readerSettings.chineseConversion === c.id ? theme.accent : theme.border,
                            backgroundColor: readerSettings.chineseConversion === c.id ? `${theme.accent}18` : undefined,
                          }}
                        >
                          {c.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block opacity-70 mb-1">{lang === 'zh' ? '章节标题样式 (Pro)' : 'Chapter Title Style'}</label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'classic', zh: '经典居中', en: 'Classic' },
                          { id: 'editorial', zh: '左线书刊', en: 'Editorial' },
                          { id: 'ornamental', zh: '雕版双线', en: 'Ornamental' },
                          { id: 'ribbon', zh: '胶囊彩带', en: 'Ribbon' },
                          { id: 'minimal', zh: '极简留白', en: 'Minimal' },
                        ] as const
                      ).map((ts) => (
                        <button
                          key={ts.id}
                          onClick={() => onUpdateReaderSettings({ titleStyle: ts.id })}
                          className="py-1 rounded border cursor-pointer text-[11px]"
                          style={{
                            borderColor: (readerSettings.titleStyle || 'classic') === ts.id ? theme.accent : theme.border,
                            backgroundColor: (readerSettings.titleStyle || 'classic') === ts.id ? `${theme.accent}18` : undefined,
                          }}
                        >
                          {lang === 'zh' ? ts.zh : ts.en}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block opacity-70 mb-1">{lang === 'zh' ? '翻页音效' : 'Page-Turn Sound'}</label>
                    <div className="grid grid-cols-4 gap-1">
                      {(
                        [
                          { id: 'off', zh: '关闭', en: 'Off' },
                          { id: 'book', zh: '书本', en: 'Book' },
                          { id: 'magazine', zh: '杂志', en: 'Magazine' },
                          { id: 'natural', zh: '自然', en: 'Natural' },
                          { id: 'quick', zh: '清脆', en: 'Quick' },
                          { id: 'quiet', zh: '静谧', en: 'Quiet' },
                          { id: 'soft', zh: '轻柔', en: 'Soft' },
                        ] as const
                      ).map((snd) => (
                        <button
                          key={snd.id}
                          onClick={() => {
                            onUpdateReaderSettings({ pageTurnSound: snd.id });
                            playPageTurnSound(snd.id);
                          }}
                          className="py-1 rounded border cursor-pointer text-[10px]"
                          style={{
                            borderColor: (readerSettings.pageTurnSound || 'soft') === snd.id ? theme.accent : theme.border,
                            backgroundColor: (readerSettings.pageTurnSound || 'soft') === snd.id ? `${theme.accent}18` : undefined,
                          }}
                        >
                          {lang === 'zh' ? snd.zh : snd.en}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block opacity-70 mb-1">{lang === 'zh' ? '脚注弹窗样式' : 'Footnote Popup Style'}</label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          { id: 'paper', zh: '纸张卡片', en: 'Paper' },
                          { id: 'bubble', zh: '圆角气泡', en: 'Bubble' },
                          { id: 'sticky', zh: '暖黄便签', en: 'Sticky' },
                          { id: 'classic', zh: '经典方框', en: 'Classic' },
                        ] as const
                      ).map((fs) => (
                        <button
                          key={fs.id}
                          onClick={() => onUpdateReaderSettings({ footnoteStyle: fs.id })}
                          className="py-1 rounded border cursor-pointer"
                          style={{
                            borderColor: readerSettings.footnoteStyle === fs.id ? theme.accent : theme.border,
                            backgroundColor: readerSettings.footnoteStyle === fs.id ? `${theme.accent}18` : undefined,
                          }}
                        >
                          {lang === 'zh' ? fs.zh : fs.en}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {drawer === 'theme' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-2">
                    {READER_THEMES.map((th) => (
                      <button
                        key={th.id}
                        onClick={() => onUpdateReaderSettings({ themeId: th.id })}
                        className="p-2.5 rounded-xl border text-left cursor-pointer transition-transform hover:scale-[1.02]"
                        style={{
                          backgroundColor: th.bg,
                          color: th.text,
                          borderColor: th.id === theme.id ? th.accent : th.border,
                          boxShadow: th.id === theme.id ? `0 0 0 2px ${th.accent}` : undefined,
                        }}
                      >
                        <div className="font-semibold text-[11px]">{lang === 'zh' ? th.nameZh : th.name}</div>
                        <div className="text-[10px] opacity-65 mt-0.5">Aa 书香</div>
                      </button>
                    ))}
                  </div>

                  <div>
                    <label className="block opacity-70 mb-1.5">{lang === 'zh' ? '纸张纹理背景 (Pro)' : 'Paper Texture (Pro)'}</label>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(
                        [
                          { id: 'none', zh: '无纹理', en: 'None' },
                          { id: 'linen', zh: '亚麻布纹', en: 'Linen' },
                          { id: 'parchment', zh: '羊皮纸点', en: 'Parchment' },
                          { id: 'grid', zh: '淡雅方格', en: 'Grid' },
                        ] as const
                      ).map((tex) => (
                        <button
                          key={tex.id}
                          onClick={() => onUpdateReaderSettings({ paperTexture: tex.id })}
                          className="py-1.5 rounded-lg border cursor-pointer text-[11px]"
                          style={{
                            borderColor: (readerSettings.paperTexture || 'none') === tex.id ? theme.accent : theme.border,
                            backgroundColor: (readerSettings.paperTexture || 'none') === tex.id ? `${theme.accent}18` : undefined,
                          }}
                        >
                          {lang === 'zh' ? tex.zh : tex.en}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block opacity-70 mb-1.5">{lang === 'zh' ? '动态主题特效 (Pro)' : 'Dynamic Effects (Pro)'}</label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'none', zh: '关闭', en: 'None' },
                          { id: 'snow', zh: '飘雪', en: 'Snow' },
                          { id: 'rain', zh: '细雨', en: 'Rain' },
                          { id: 'leaves', zh: '落叶', en: 'Leaves' },
                          { id: 'meteors', zh: '流星', en: 'Meteors' },
                        ] as const
                      ).map((ef) => (
                        <button
                          key={ef.id}
                          onClick={() => onUpdateReaderSettings({ dynamicEffect: ef.id })}
                          className="py-1.5 rounded-lg border cursor-pointer"
                          style={{
                            borderColor: readerSettings.dynamicEffect === ef.id ? theme.accent : theme.border,
                            backgroundColor: readerSettings.dynamicEffect === ef.id ? `${theme.accent}18` : undefined,
                          }}
                        >
                          {lang === 'zh' ? ef.zh : ef.en}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {drawer === 'rules' && (
                <div className="space-y-5">
                  <div className="space-y-2">
                    <div className="font-semibold">{lang === 'zh' ? '内容替换规则 (Pro)' : 'Replace Rules (Pro)'}</div>
                    <div className="flex gap-1.5">
                      <input
                        placeholder="Pattern / Regex"
                        value={newRulePattern}
                        onChange={(e) => setNewRulePattern(e.target.value)}
                        className="flex-1 px-2 py-1 rounded border bg-transparent"
                        style={{ borderColor: theme.border }}
                      />
                      <input
                        placeholder="Replace with"
                        value={newRuleReplacement}
                        onChange={(e) => setNewRuleReplacement(e.target.value)}
                        className="w-24 px-2 py-1 rounded border bg-transparent"
                        style={{ borderColor: theme.border }}
                      />
                      <button
                        onClick={() => {
                          if (!newRulePattern) return;
                          onUpdateReplaceRules([
                            ...replaceRules,
                            {
                              id: `rr_${Date.now()}`,
                              name: newRulePattern,
                              pattern: newRulePattern,
                              replacement: newRuleReplacement,
                              isRegex: true,
                              enabled: true,
                            },
                          ]);
                          setNewRulePattern('');
                          setNewRuleReplacement('');
                        }}
                        className="p-1.5 rounded bg-[#B14530] text-white cursor-pointer"
                      >
                        <Plus size={13} />
                      </button>
                    </div>
                    {replaceRules.map((r) => (
                      <div key={r.id} className="flex items-center justify-between p-2 rounded border" style={{ borderColor: theme.border }}>
                        <label className="flex items-center gap-2 truncate">
                          <input
                            type="checkbox"
                            checked={r.enabled}
                            onChange={() =>
                              onUpdateReplaceRules(replaceRules.map((x) => (x.id === r.id ? { ...x, enabled: !x.enabled } : x)))
                            }
                          />
                          <span className="truncate font-mono">{r.pattern}</span>
                        </label>
                        <button
                          onClick={() => onUpdateReplaceRules(replaceRules.filter((x) => x.id !== r.id))}
                          className="opacity-60 hover:text-red-500 cursor-pointer"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-2">
                    <div className="font-semibold">{lang === 'zh' ? '自动高亮规则 (Pro)' : 'Auto-Highlight Rules (Pro)'}</div>
                    <div className="flex gap-1.5">
                      <input
                        placeholder="Keyword (e.g. Bennet)"
                        value={newHlPattern}
                        onChange={(e) => setNewHlPattern(e.target.value)}
                        className="flex-1 px-2 py-1 rounded border bg-transparent"
                        style={{ borderColor: theme.border }}
                      />
                      <button
                        onClick={() => {
                          if (!newHlPattern) return;
                          onUpdateHighlightRules([
                            ...highlightRules,
                            {
                              id: `hr_${Date.now()}`,
                              name: newHlPattern,
                              pattern: newHlPattern,
                              isRegex: false,
                              color: '#B14530',
                              enabled: true,
                            },
                          ]);
                          setNewHlPattern('');
                        }}
                        className="p-1.5 rounded bg-[#B14530] text-white cursor-pointer"
                      >
                        <Plus size={13} />
                      </button>
                    </div>
                    {highlightRules.map((hr) => (
                      <div key={hr.id} className="flex items-center justify-between p-2 rounded border" style={{ borderColor: theme.border }}>
                        <label className="flex items-center gap-2 truncate">
                          <input
                            type="checkbox"
                            checked={hr.enabled}
                            onChange={() =>
                              onUpdateHighlightRules(highlightRules.map((x) => (x.id === hr.id ? { ...x, enabled: !x.enabled } : x)))
                            }
                          />
                          <span className="truncate">{hr.name}</span>
                        </label>
                        <button
                          onClick={() => onUpdateHighlightRules(highlightRules.filter((x) => x.id !== hr.id))}
                          className="opacity-60 hover:text-red-500 cursor-pointer"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {drawer === 'tts' && (
                <div className="space-y-3.5">
                  {currentSpeakerLabel && (
                    <div
                      className="px-3 py-1.5 rounded-xl text-[11px] font-medium flex items-center gap-2 border"
                      style={{ borderColor: theme.accent, backgroundColor: `${theme.accent}15`, color: theme.accent }}
                    >
                      <Volume2 size={13} className="shrink-0" />
                      <span className="truncate">{lang === 'zh' ? `正在朗读：${currentSpeakerLabel}` : `Speaking: ${currentSpeakerLabel}`}</span>
                    </div>
                  )}

                  <div className="flex gap-2">
                    <button
                      onClick={toggleTts}
                      className="flex-1 py-2.5 rounded-xl font-semibold text-white cursor-pointer flex items-center justify-center gap-1.5"
                      style={{ backgroundColor: theme.accent }}
                    >
                      {ttsPlaying ? <Pause size={14} /> : <Play size={14} />}
                      {ttsPlaying
                        ? lang === 'zh'
                          ? '暂停朗读'
                          : 'Pause'
                        : ttsResumeRef.current
                        ? lang === 'zh'
                          ? `继续上次朗读 (第${ttsResumeRef.current.chapterIndex + 1}章)`
                          : `Resume (Ch ${ttsResumeRef.current.chapterIndex + 1})`
                        : lang === 'zh'
                        ? '开始朗读本章'
                        : 'Read Aloud'}
                    </button>
                    <button
                      onClick={onOpenTtsSettings}
                      className="px-3 py-2.5 rounded-xl border text-xs cursor-pointer"
                      style={{ borderColor: theme.border }}
                    >
                      {lang === 'zh' ? '引擎设置' : 'Engines'}
                    </button>
                  </div>

                  {!ttsPlaying && ttsResumeRef.current && (
                    <button
                      onClick={() => startTtsAt(chapterIdx, 0)}
                      className="w-full py-1.5 rounded-lg border text-[11px] opacity-80 hover:opacity-100 cursor-pointer"
                      style={{ borderColor: theme.border }}
                    >
                      {lang === 'zh' ? `改为从当前章（第${chapterIdx + 1}章）开头朗读` : `Read Current Chapter (${chapterIdx + 1}) From Start`}
                    </button>
                  )}

                  {/* Default Voice Preset Selector */}
                  <div>
                    <label className="block opacity-70 mb-1">
                      {lang === 'zh' ? `默认普通话真人音色（${VOICE_PRESETS.length} 种）` : 'Default Mandarin Neural Voice'}
                    </label>
                    <select
                      value={ttsPresetId}
                      onChange={(e) => setTtsPresetId(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg border bg-transparent"
                      style={{ borderColor: theme.border }}
                    >
                      {VOICE_PRESETS.map((vp) => (
                        <option key={vp.id} value={vp.id}>
                          {lang === 'zh' ? vp.label : vp.labelEn}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="flex justify-between opacity-70 mb-1">
                        <span>{lang === 'zh' ? '语速' : 'Speed'}</span>
                        <span>{ttsRate.toFixed(2)}x</span>
                      </label>
                      <input
                        type="range"
                        min={0.5}
                        max={2.0}
                        step={0.05}
                        value={ttsRate}
                        onChange={(e) => setTtsRate(Number(e.target.value))}
                        className="w-full accent-[#B14530]"
                      />
                    </div>
                    <div>
                      <label className="block opacity-70 mb-1">{lang === 'zh' ? '定时关闭(分)' : 'Sleep (min)'}</label>
                      <input
                        type="number"
                        min={0}
                        max={180}
                        value={sleepMinutes}
                        onChange={(e) => setSleepMinutes(Number(e.target.value))}
                        className="w-full px-2.5 py-1 rounded-lg border bg-transparent"
                        style={{ borderColor: theme.border }}
                      />
                    </div>
                  </div>

                  {/* Full-Book Character Analysis & Multi-Role Voice Assignment */}
                  <div className="pt-2 border-t space-y-2.5" style={{ borderColor: theme.border }}>
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">
                        {lang === 'zh' ? `全书角色配音（${Math.max(0, charVoices.length - 1)} 人）` : 'Character Voices'}
                      </span>
                      <button
                        disabled={analyzingChars}
                        onClick={handleAnalyzeCharacters}
                        className="px-2.5 py-1 rounded-full text-[11px] font-semibold text-white cursor-pointer inline-flex items-center gap-1"
                        style={{ backgroundColor: theme.accent }}
                      >
                        <Sparkles size={11} />
                        {analyzingChars
                          ? lang === 'zh'
                            ? '分批分析中...'
                            : 'Analyzing...'
                          : lang === 'zh'
                          ? '分析全书角色'
                          : 'Analyze Characters'}
                      </button>
                    </div>

                    {analysisProgress && (
                      <div className="p-2.5 rounded-xl border space-y-1.5" style={{ borderColor: theme.border, backgroundColor: theme.bg }}>
                        <div className="flex justify-between text-[11px]">
                          <span className="truncate">{analysisProgress.stage}</span>
                          <span className="tabular-nums opacity-70">
                            {Math.round((analysisProgress.currentChapter / Math.max(1, analysisProgress.totalChapters)) * 100)}%
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: theme.border }}>
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${Math.round((analysisProgress.currentChapter / Math.max(1, analysisProgress.totalChapters)) * 100)}%`,
                              backgroundColor: theme.accent,
                            }}
                          />
                        </div>
                      </div>
                    )}

                    {/* Add character manually */}
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!newCharName.trim()) return;
                        const next: BookCharacterVoice[] = [
                          ...charVoices,
                          { name: newCharName.trim(), roleType: 'male', voicePresetId: 'male_young', mentions: 1 },
                        ];
                        setCharVoices(next);
                        onUpdateBook(book.id, { characterVoices: next });
                        setNewCharName('');
                      }}
                      className="flex gap-1.5"
                    >
                      <input
                        value={newCharName}
                        onChange={(e) => setNewCharName(e.target.value)}
                        placeholder={lang === 'zh' ? '手动添加角色名...' : 'Add character...'}
                        className="flex-1 px-2.5 py-1.5 rounded-lg border bg-transparent outline-none"
                        style={{ borderColor: theme.border }}
                      />
                      <button type="submit" className="px-2.5 py-1.5 rounded-lg border cursor-pointer" style={{ borderColor: theme.border }}>
                        <Plus size={13} />
                      </button>
                    </form>

                    {/* Search characters */}
                    {charVoices.length > 0 && (
                      <div className="relative flex items-center">
                        <Search size={13} className="absolute left-2.5 opacity-50 pointer-events-none" />
                        <input
                          value={charSearchQuery}
                          onChange={(e) => setCharSearchQuery(e.target.value)}
                          placeholder={lang === 'zh' ? '搜索角色名或类型...' : 'Search characters...'}
                          className="w-full pl-7 pr-7 py-1.5 rounded-lg border bg-transparent text-xs outline-none"
                          style={{ borderColor: theme.border }}
                        />
                        {charSearchQuery && (
                          <button
                            type="button"
                            onClick={() => setCharSearchQuery('')}
                            className="absolute right-2 opacity-60 hover:opacity-100 cursor-pointer"
                          >
                            <X size={12} />
                          </button>
                        )}
                      </div>
                    )}

                    {charVoices.length === 0 ? (
                      <div className="p-3 rounded-xl border border-dashed text-[11px] opacity-70 text-center" style={{ borderColor: theme.border }}>
                        {lang === 'zh'
                          ? '点击上方「分析全书角色」，分批扫描整本小说提取全部真实人物，自动判断男女/老少并分配真人普通话音色。'
                          : 'Tap Analyze Characters to scan the entire book and assign Mandarin neural voices.'}
                      </div>
                    ) : (
                      <div className="space-y-2 pb-4">
                        {(() => {
                          const q = charSearchQuery.trim().toLowerCase();
                          const filtered = charVoices.filter((ch) => {
                            if (!q) return true;
                            const roleLabel = (ROLE_TYPE_LABELS[ch.roleType] || ch.roleType).toLowerCase();
                            return ch.name.toLowerCase().includes(q) || roleLabel.includes(q);
                          });
                          if (filtered.length === 0) {
                            return (
                              <div className="p-3 rounded-xl border border-dashed text-[11px] opacity-70 text-center" style={{ borderColor: theme.border }}>
                                {lang === 'zh' ? '没有匹配的角色，点击上方 + 可手动添加。' : 'No matching characters.'}
                              </div>
                            );
                          }
                          return filtered.map((ch) => (
                          <div
                            key={ch.name}
                            className="p-2.5 rounded-xl border space-y-1.5"
                            style={{ borderColor: theme.border, backgroundColor: theme.bg }}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="font-semibold text-xs truncate">{ch.name}</span>
                                <span
                                  className="text-[10px] px-1.5 py-0.5 rounded-full shrink-0"
                                  style={{ backgroundColor: `${theme.accent}18`, color: theme.accent }}
                                >
                                  {ROLE_TYPE_LABELS[ch.roleType] || ch.roleType}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  disabled={testingCharName === ch.name}
                                  onClick={async () => {
                                    stopAllTtsPlayback();
                                    unlockAudioOnUserGesture();
                                    setTestingCharName(ch.name);
                                    try {
                                      const vp = getVoicePreset(ch.voicePresetId);
                                      await playTtsSegment(
                                        `你好，我是${ch.name}，很高兴为你朗读。`,
                                        vp,
                                        ttsConfig,
                                        ttsRate,
                                        voices
                                      );
                                    } finally {
                                      setTestingCharName(null);
                                    }
                                  }}
                                  className="px-2 py-0.5 rounded-full border text-[10px] cursor-pointer"
                                  style={{ borderColor: theme.border }}
                                >
                                  {testingCharName === ch.name ? (lang === 'zh' ? '合成中' : '...') : lang === 'zh' ? '试听' : 'Test'}
                                </button>
                                {ch.roleType !== 'narrator' && (
                                  <button
                                    onClick={() => removeCharVoice(ch.name)}
                                    className="opacity-60 hover:text-red-500 cursor-pointer"
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                )}
                              </div>
                            </div>
                            <select
                              value={ch.voicePresetId}
                              onChange={(e) => updateCharVoice(ch.name, e.target.value)}
                              className="w-full px-2 py-1 rounded-lg border bg-transparent text-[11px]"
                              style={{ borderColor: theme.border }}
                            >
                              {VOICE_PRESETS.map((vp) => (
                                <option key={vp.id} value={vp.id}>
                                  {lang === 'zh' ? vp.label : vp.labelEn}
                                </option>
                              ))}
                            </select>
                          </div>
                        ));
                        })()}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {drawer === 'search' && (
                <div className="space-y-3">
                  <input
                    autoFocus
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={lang === 'zh' ? '全文搜索关键词...' : 'Search in book...'}
                    className="w-full px-3 py-2 rounded-lg border bg-transparent outline-none"
                    style={{ borderColor: theme.border }}
                  />
                  <div className="space-y-2">
                    {searchResults.map((hit, i) => {
                      const q = searchQuery.trim();
                      const parts = q
                        ? hit.excerpt.split(new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'))
                        : [hit.excerpt];
                      return (
                        <button
                          key={i}
                          onClick={() => {
                            setActiveSearchHighlight(q);
                            goToChapter(hit.chapterIndex);
                            setDrawer('none');
                          }}
                          className="w-full text-left p-3 rounded-xl border hover:opacity-90 cursor-pointer"
                          style={{ borderColor: theme.border }}
                        >
                          <div className="font-semibold text-xs" style={{ color: theme.accent }}>
                            {hit.title}
                          </div>
                          <div className="opacity-85 mt-1 leading-relaxed">
                            {parts.map((part, idx) =>
                              q && part.toLowerCase() === q.toLowerCase() ? (
                                <mark
                                  key={idx}
                                  className="px-0.5 rounded font-semibold"
                                  style={{ backgroundColor: `${theme.accent}33`, color: theme.accent }}
                                >
                                  {part}
                                </mark>
                              ) : (
                                <React.Fragment key={idx}>{part}</React.Fragment>
                              )
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {drawer === 'editor' && (
                <div className="space-y-3 flex flex-col h-full">
                  <div className="text-[11px] opacity-75">
                    {lang === 'zh' ? '内置章节编辑器 (Pro)：直接修改当前章节 HTML/文本并保存' : 'Built-in Chapter Editor (Pro)'}
                  </div>
                  <textarea
                    value={editorText}
                    onChange={(e) => setEditorText(e.target.value)}
                    className="w-full h-96 p-2.5 rounded-lg border bg-transparent font-mono text-[11px] outline-none"
                    style={{ borderColor: theme.border }}
                  />
                  <button
                    onClick={() => {
                      const updated = chapters.map((ch, idx) =>
                        idx === chapterIdx
                          ? { ...ch, contentHtml: editorText, plainText: editorText.replace(/<[^>]+>/g, ' ').trim() }
                          : ch
                      );
                      setChapters(updated);
                      onUpdateBook(book.id, { inlineChapters: updated });
                      setDrawer('none');
                    }}
                    className="py-2 rounded-lg font-semibold text-white cursor-pointer"
                    style={{ backgroundColor: theme.accent }}
                  >
                    {lang === 'zh' ? '保存修改' : 'Save Chapter Changes'}
                  </button>
                </div>
              )}

              {drawer === 'ai' && (
                <div className="flex flex-col h-full space-y-3">
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      onClick={() => sendAiPrompt('Summarize this chapter clearly without spoiling future chapters.')}
                      className="px-2.5 py-1 rounded-full border hover:opacity-80 cursor-pointer"
                      style={{ borderColor: theme.border }}
                    >
                      {lang === 'zh' ? '无剧透总结' : 'Spoiler-Free Summary'}
                    </button>
                    <button
                      onClick={() => sendAiPrompt('List the main characters in this chapter and describe their relationships.')}
                      className="px-2.5 py-1 rounded-full border hover:opacity-80 cursor-pointer"
                      style={{ borderColor: theme.border }}
                    >
                      {lang === 'zh' ? '人物关系图谱' : 'Characters'}
                    </button>
                    <button
                      onClick={onOpenAISettings}
                      className="px-2.5 py-1 rounded-full border opacity-70 hover:opacity-100 cursor-pointer"
                      style={{ borderColor: theme.border }}
                    >
                      {lang === 'zh' ? '配置密钥' : 'API Config'}
                    </button>
                  </div>

                  <div className="flex-1 space-y-2.5 overflow-y-auto">
                    {aiMessages.map((m, i) => (
                      <div
                        key={i}
                        className={`p-3 rounded-xl whitespace-pre-wrap leading-relaxed ${
                          m.role === 'user' ? 'ml-6 font-medium' : 'mr-2'
                        }`}
                        style={{
                          backgroundColor: m.role === 'user' ? `${theme.accent}18` : theme.bg,
                          border: `1px solid ${theme.border}`,
                        }}
                      >
                        {m.content}
                      </div>
                    ))}
                    {aiLoading && <div className="opacity-60 italic">Thinking...</div>}
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (aiInput.trim()) sendAiPrompt(aiInput.trim());
                    }}
                    className="flex gap-1.5 pt-2"
                  >
                    <input
                      value={aiInput}
                      onChange={(e) => setAiInput(e.target.value)}
                      placeholder={lang === 'zh' ? '向 AI 提问本章内容...' : 'Ask AI about this book...'}
                      className="flex-1 px-3 py-1.5 rounded-lg border bg-transparent outline-none"
                      style={{ borderColor: theme.border }}
                    />
                    <button
                      type="submit"
                      disabled={aiLoading}
                      className="p-2 rounded-lg text-white cursor-pointer"
                      style={{ backgroundColor: theme.accent }}
                    >
                      <Send size={13} />
                    </button>
                  </form>
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Persistent Bottom Audiobook Mini-Player Bar */}
      {!pdfBuffer && !comicPages && (ttsPlaying || ttsPaused || ttsBarVisible) && (
        <div
          className="px-3 md:px-6 py-2 border-t flex items-center justify-between gap-2 text-xs shrink-0 z-30"
          style={{
            backgroundColor: theme.surface,
            borderColor: theme.border,
          }}
        >
          <button
            onClick={() => setDrawer('tts')}
            className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
          >
            <span
              className="w-6 h-6 rounded-full flex items-center justify-center shrink-0"
              style={{ backgroundColor: `${theme.accent}18`, color: theme.accent }}
            >
              <Headphones size={13} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="font-semibold truncate text-[11px] flex items-center gap-1.5">
                <span className="truncate">
                  {currentSpeakerLabel ||
                    (ttsResumeRef.current
                      ? lang === 'zh'
                        ? `上次听到：第${ttsResumeRef.current.chapterIndex + 1}章`
                        : `Resume: Ch ${ttsResumeRef.current.chapterIndex + 1}`
                      : lang === 'zh'
                      ? '听书朗读已就绪'
                      : 'Audiobook Ready')}
                </span>
                {ttsPlaying && currentMood !== 'neutral' && (
                  <span
                    className="px-1.5 py-0.5 rounded-full text-[9px] font-medium shrink-0"
                    style={{ backgroundColor: `${theme.accent}18`, color: theme.accent }}
                  >
                    {MOOD_LABELS[currentMood]}
                  </span>
                )}
                {ttsStatusHint && <span className="font-normal opacity-60 shrink-0">{ttsStatusHint}</span>}
              </div>
              {ttsResumeRef.current?.segmentText && (
                <div className="text-[10px] opacity-60 truncate">{ttsResumeRef.current.segmentText}</div>
              )}
            </div>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              title={lang === 'zh' ? '朗读上一章' : 'Previous Chapter'}
              disabled={(ttsResumeRef.current?.chapterIndex ?? chapterIdx) <= 0}
              onClick={() => {
                const baseChap = ttsResumeRef.current?.chapterIndex ?? chapterIdx;
                startTtsAt(Math.max(0, baseChap - 1), 0);
              }}
              className="p-1.5 rounded-lg border hover:bg-black/8 disabled:opacity-30 cursor-pointer"
              style={{ borderColor: theme.border }}
            >
              <ChevronLeft size={14} />
            </button>
            <button
              title={ttsPlaying ? (lang === 'zh' ? '暂停' : 'Pause') : lang === 'zh' ? '播放/继续' : 'Play/Resume'}
              onClick={toggleTts}
              className="w-8 h-8 rounded-full text-white flex items-center justify-center cursor-pointer shadow-xs"
              style={{ backgroundColor: theme.accent }}
            >
              {ttsPlaying ? <Pause size={14} /> : <Play size={14} className="ml-0.5" />}
            </button>
            <button
              title={lang === 'zh' ? '朗读下一章' : 'Next Chapter'}
              disabled={(ttsResumeRef.current?.chapterIndex ?? chapterIdx) >= chapters.length - 1}
              onClick={() => {
                const baseChap = ttsResumeRef.current?.chapterIndex ?? chapterIdx;
                startTtsAt(Math.min(chapters.length - 1, baseChap + 1), 0);
              }}
              className="p-1.5 rounded-lg border hover:bg-black/8 disabled:opacity-30 cursor-pointer"
              style={{ borderColor: theme.border }}
            >
              <ChevronRight size={14} />
            </button>
            <button
              title={lang === 'zh' ? '切换语速' : 'Cycle Speed'}
              onClick={() => {
                const presets = [0.6, 0.75, 0.85, 1.0, 1.25, 1.5];
                const idx = presets.findIndex((p) => Math.abs(p - ttsRate) < 0.05);
                const nextRate = presets[(idx + 1) % presets.length];
                setTtsRate(nextRate);
              }}
              className="px-2 py-1 rounded-lg border text-[11px] font-semibold tabular-nums cursor-pointer hover:bg-black/8"
              style={{ borderColor: theme.border }}
            >
              {Number(ttsRate.toFixed(2))}x
            </button>
            <button
              title={lang === 'zh' ? '关闭播放条' : 'Close Player'}
              onClick={stopAndHideTtsBar}
              className="p-1 rounded-lg opacity-60 hover:opacity-100 cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Bottom Progress & Chapter Nav Bar */}
      {!pdfBuffer && !comicPages && (
        <footer
          className="min-h-10 px-3 md:px-6 gap-2 md:gap-4 border-t flex items-center justify-between text-[11px] shrink-0 z-30"
          style={{
            backgroundColor: theme.surface,
            borderColor: theme.border,
            color: theme.muted,
            paddingBottom: 'env(safe-area-inset-bottom)',
          }}
        >
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              onClick={() => goToChapter(chapterIdx - 1)}
              disabled={chapterIdx <= 0}
              className="inline-flex items-center gap-0.5 hover:opacity-100 disabled:opacity-30 cursor-pointer whitespace-nowrap"
            >
              <ChevronLeft size={14} /> {lang === 'zh' ? '上一章' : 'Prev'}
            </button>
            <button
              onClick={() => goToChapter(chapterIdx + 1)}
              disabled={chapterIdx >= chapters.length - 1}
              className="inline-flex items-center gap-0.5 hover:opacity-100 disabled:opacity-30 cursor-pointer whitespace-nowrap"
            >
              {lang === 'zh' ? '下一章' : 'Next'} <ChevronRight size={14} />
            </button>
          </div>

          <div className="flex-1 min-w-0 max-w-sm flex items-center gap-2">
            <button
              type="button"
              onClick={() => setProgressBarMode((m) => (m === 'chapter' ? 'book' : 'chapter'))}
              title={lang === 'zh' ? '点击切换本章进度 / 全书章节跳转' : 'Switch Chapter / Book progress'}
              className="px-1.5 py-0.5 rounded border text-[10px] hover:bg-black/8 cursor-pointer shrink-0 whitespace-nowrap"
              style={{ borderColor: theme.border, color: theme.text }}
            >
              {progressBarMode === 'chapter'
                ? lang === 'zh'
                  ? '本章'
                  : 'Ch'
                : lang === 'zh'
                ? '全书'
                : 'Book'}
            </button>
            {progressBarMode === 'chapter' ? (
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(chapterProgress * 100)}
                onChange={(e) => handleChapterScrub(Number(e.target.value))}
                className="flex-1 min-w-[36px] accent-[#B14530]"
              />
            ) : (
              <input
                type="range"
                min={0}
                max={Math.max(1, chapters.length)}
                step={0.01}
                value={Math.min(chapters.length, chapterIdx + chapterProgress)}
                onChange={(e) =>
                  goToChapter(Math.min(Math.max(0, chapters.length - 1), Math.floor(Number(e.target.value))))
                }
                className="flex-1 min-w-[36px] accent-[#B14530]"
              />
            )}
            <span className="tabular-nums whitespace-nowrap shrink-0">
              {(() => {
                const chapterPct = Math.round(chapterProgress * 100);
                const bookExactPct =
                  chapters.length > 0
                    ? Math.min(100, Math.max(0, ((chapterIdx + chapterProgress) / chapters.length) * 100))
                    : 0;
                return progressBarMode === 'chapter' ? (
                  <>
                    {chapterPct}% · {chapterIdx + 1}/{Math.max(1, chapters.length)}
                    <span className="hidden sm:inline"> ({bookExactPct.toFixed(1)}%)</span>
                  </>
                ) : (
                  <>
                    {chapterIdx + 1}/{Math.max(1, chapters.length)} ({bookExactPct.toFixed(1)}%)
                  </>
                );
              })()}
            </span>
          </div>

          <div className="tabular-nums whitespace-nowrap shrink-0">{clockText}</div>
        </footer>
      )}

      {/* Interactive In-Place Pop-up Footnote Card */}
      {activeFootnote && (
        <div
          onClick={(e) => e.stopPropagation()}
          className={`fixed z-50 w-72 p-4 text-xs leading-relaxed ${footnoteStyleClass[readerSettings.footnoteStyle]}`}
          style={{
            left: activeFootnote.x,
            top: activeFootnote.y,
            backgroundColor: readerSettings.footnoteStyle === 'sticky' ? '#FFF8D6' : theme.surface,
            color: readerSettings.footnoteStyle === 'sticky' ? '#27211B' : theme.text,
            borderColor: theme.accent,
          }}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: theme.accent }}>
              Footnote
            </span>
            <button onClick={() => setActiveFootnote(null)} className="opacity-60 hover:opacity-100 cursor-pointer">
              <X size={12} />
            </button>
          </div>
          <p className="font-editorial">{activeFootnote.text}</p>
        </div>
      )}

      {/* Floating Selection Toolbar (Copy, Read Aloud, Read From Here, Set as Character, Highlight, Search + Note/Vocab/AI) */}
      {selectionInfo && (
        <div
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => {
            if (!(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
              e.preventDefault();
            }
          }}
          className="fixed z-50 select-none rounded-2xl shadow-2xl border p-2.5 space-y-2"
          style={
            selectionInfo.isTouch || window.innerWidth < 640
              ? {
                  left: '50%',
                  bottom: 'calc(env(safe-area-inset-bottom) + 64px)',
                  transform: 'translateX(-50%)',
                  width: 'min(94vw, 380px)',
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                }
              : {
                  left: selectionInfo.x,
                  top: selectionInfo.y,
                  maxWidth: '400px',
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                }
          }
        >
          {/* Primary Action Grid */}
          <div className="grid grid-cols-3 gap-1.5 text-[11px] font-medium">
            <button
              onClick={() => {
                copyTextToClipboard(selectionInfo.text);
                setSelectionInfo(null);
                window.getSelection()?.removeAllRanges();
              }}
              className="px-2 py-1.5 rounded-lg border hover:bg-black/8 cursor-pointer inline-flex items-center justify-center gap-1"
              style={{ borderColor: theme.border }}
            >
              <Copy size={12} />
              <span>{lang === 'zh' ? '复制' : 'Copy'}</span>
            </button>
            <button
              onClick={() => {
                const text = selectionInfo.text;
                setSelectionInfo(null);
                window.getSelection()?.removeAllRanges();
                playSelectedText(text);
              }}
              className="px-2 py-1.5 rounded-lg border hover:bg-black/8 cursor-pointer inline-flex items-center justify-center gap-1"
              style={{ borderColor: theme.border }}
            >
              <Volume2 size={12} />
              <span>{lang === 'zh' ? '朗读' : 'Read'}</span>
            </button>
            <button
              onClick={() => {
                const payload = {
                  text: selectionInfo.text,
                  chapterIndex: selectionInfo.chapterIndex,
                  paragraphText: selectionInfo.paragraphText,
                  chapterRatio: selectionInfo.chapterRatio,
                };
                setSelectionInfo(null);
                window.getSelection()?.removeAllRanges();
                startTtsFromSelection(payload);
              }}
              className="px-2 py-1.5 rounded-lg text-white cursor-pointer inline-flex items-center justify-center gap-1 font-semibold"
              style={{ backgroundColor: theme.accent }}
            >
              <Headphones size={12} />
              <span>{lang === 'zh' ? '从此听' : 'From Here'}</span>
            </button>
            <button
              onClick={() => {
                const text = selectionInfo.text;
                setSelectionInfo(null);
                window.getSelection()?.removeAllRanges();
                addSelectedAsCharacter(text);
              }}
              className="px-2 py-1.5 rounded-lg border hover:bg-black/8 cursor-pointer inline-flex items-center justify-center gap-1"
              style={{ borderColor: theme.border }}
            >
              <UserPlus size={12} />
              <span>{lang === 'zh' ? '设为角色' : 'Character'}</span>
            </button>
            <button
              onClick={() => {
                onAddAnnotation({
                  bookId: book.id,
                  bookTitle: book.title,
                  chapterIndex: chapterIdx,
                  chapterTitle: currentChapter?.title || book.title,
                  text: selectionInfo.text,
                  note: '',
                  color: 'terracotta',
                  style: 'highlight',
                  tags: [],
                });
                setSelectionInfo(null);
                window.getSelection()?.removeAllRanges();
              }}
              className="px-2 py-1.5 rounded-lg border hover:bg-black/8 cursor-pointer inline-flex items-center justify-center gap-1"
              style={{ borderColor: theme.border }}
            >
              <Highlighter size={12} />
              <span>{lang === 'zh' ? '高亮' : 'Highlight'}</span>
            </button>
            <button
              onClick={() => {
                const text = selectionInfo.text;
                setSearchQuery(text);
                setSelectionInfo(null);
                window.getSelection()?.removeAllRanges();
                setDrawer('search');
              }}
              className="px-2 py-1.5 rounded-lg border hover:bg-black/8 cursor-pointer inline-flex items-center justify-center gap-1"
              style={{ borderColor: theme.border }}
            >
              <Search size={12} />
              <span>{lang === 'zh' ? '搜索' : 'Search'}</span>
            </button>
          </div>

          {/* Secondary Row: 5 Highlight Colors + Note / Vocab / AI / Share */}
          <div className="flex items-center justify-between gap-1.5 pt-1 border-t" style={{ borderColor: theme.border }}>
            <div className="flex items-center gap-1.5">
              {(['terracotta', 'amber', 'sage', 'sky', 'plum'] as const).map((col) => (
                <button
                  key={col}
                  title={`Highlight (${col})`}
                  onClick={() => {
                    onAddAnnotation({
                      bookId: book.id,
                      bookTitle: book.title,
                      chapterIndex: chapterIdx,
                      chapterTitle: currentChapter?.title || book.title,
                      text: selectionInfo.text,
                      note: '',
                      color: col,
                      style: 'highlight',
                      tags: [],
                    });
                    setSelectionInfo(null);
                    window.getSelection()?.removeAllRanges();
                  }}
                  className="w-4 h-4 rounded-full cursor-pointer border border-white/40 hover:scale-110 transition"
                  style={{ backgroundColor: HIGHLIGHT_COLORS[col].underline }}
                />
              ))}
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setShowNoteInput(!showNoteInput)}
                title={lang === 'zh' ? '添加笔记' : 'Add Note'}
                className="px-1.5 py-0.5 rounded text-[11px] hover:bg-black/10 cursor-pointer"
              >
                {lang === 'zh' ? '笔记' : 'Note'}
              </button>
              <button
                onClick={() => {
                  onAddVocab({
                    word: selectionInfo.text.slice(0, 40),
                    definition: 'Saved from reader — click AI to define in context.',
                    context: selectionInfo.text,
                    bookTitle: book.title,
                  });
                  setSelectionInfo(null);
                }}
                title="Save to Vocabulary"
                className="p-1 rounded hover:bg-black/10 cursor-pointer"
              >
                <BookA size={13} />
              </button>
              <button
                onClick={() => {
                  sendAiPrompt(`Translate and briefly explain this passage:\n"${selectionInfo.text}"`);
                  setSelectionInfo(null);
                }}
                title="AI Translate"
                className="p-1 rounded hover:bg-black/10 cursor-pointer"
              >
                <Languages size={13} />
              </button>
              <button
                onClick={() => {
                  sendAiPrompt(`Explain the meaning and literary context of:\n"${selectionInfo.text}"`);
                  setSelectionInfo(null);
                }}
                title="AI Explain"
                className="p-1 rounded hover:bg-black/10 cursor-pointer"
                style={{ color: theme.accent }}
              >
                <Sparkles size={13} />
              </button>
              <button
                onClick={() => {
                  exportShareCard(selectionInfo.text);
                  setSelectionInfo(null);
                }}
                title="Export Share Card PNG"
                className="p-1 rounded hover:bg-black/10 cursor-pointer"
              >
                <Share2 size={13} />
              </button>
            </div>
          </div>

          {showNoteInput && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onAddAnnotation({
                  bookId: book.id,
                  bookTitle: book.title,
                  chapterIndex: chapterIdx,
                  chapterTitle: currentChapter?.title || book.title,
                  text: selectionInfo.text,
                  note: noteDraft,
                  color: 'terracotta',
                  style: 'underline',
                  tags: [],
                });
                setNoteDraft('');
                setShowNoteInput(false);
                setSelectionInfo(null);
              }}
              className="flex gap-1.5"
            >
              <input
                autoFocus
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder={lang === 'zh' ? '写下你的想法...' : 'Write a thought...'}
                className="flex-1 px-2 py-1 text-xs rounded border bg-transparent outline-none"
                style={{ borderColor: theme.border }}
              />
              <button type="submit" className="px-2.5 py-1 rounded text-xs text-white cursor-pointer" style={{ backgroundColor: theme.accent }}>
                {lang === 'zh' ? '保存' : 'Save'}
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
};
