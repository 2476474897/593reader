export type BookFormat =
  | 'epub'
  | 'pdf'
  | 'txt'
  | 'mobi'
  | 'azw'
  | 'azw3'
  | 'md'
  | 'docx'
  | 'html'
  | 'rtf'
  | 'cbz'
  | 'cbr';

export type BookStatus = 'unread' | 'reading' | 'to_read' | 'finished';

export type BookshelfViewMode = 'grid' | 'compact' | 'list' | 'card' | 'spine';

export type FootnoteStyle = 'paper' | 'bubble' | 'sticky' | 'classic';

export type DynamicEffect = 'none' | 'snow' | 'rain' | 'leaves' | 'meteors';

export type PageTurnSound = 'off' | 'book' | 'magazine' | 'natural' | 'quick' | 'quiet' | 'soft';

export type ChapterTitleStyle = 'classic' | 'editorial' | 'ornamental' | 'ribbon' | 'minimal';

export type PaperTexture = 'none' | 'linen' | 'parchment' | 'grid';

export type ReadingMode = 'single' | 'two-page' | 'scroll' | 'vertical-rl';

export type AppThemeMode = 'light' | 'dark' | 'system';

export type Language = 'zh' | 'en';

export interface ChapterItem {
  id: string;
  title: string;
  href?: string;
  contentHtml: string;
  plainText: string;
  footnotes?: Record<string, string>;
}

export interface ComicPage {
  index: number;
  name: string;
  dataUrl: string;
}

export interface BookItem {
  id: string;
  title: string;
  author: string;
  format: BookFormat;
  fileSize: number;
  addedAt: number;
  lastReadAt?: number;
  progress: number; // 0 - 100
  currentChapterIndex: number;
  currentPage: number;
  totalPages: number;
  status: BookStatus;
  shelved: boolean;
  isPrivate: boolean;
  isPinned?: boolean;
  tags: string[];
  category: string;
  series?: string;
  description?: string;
  coverDataUrl?: string;
  coverSeed: number;
  coverStyle: 'geometric' | 'classic' | 'minimal' | 'chinese';
  wordCount: number;
  isSample?: boolean;
  /** Extracted character-to-voice assignments for multi-role TTS */
  characterVoices?: BookCharacterVoice[];
  /** Persisted audiobook playback resume position */
  ttsResume?: {
    chapterIndex: number;
    segmentIndex: number;
    segmentText?: string;
    updatedAt: number;
  };
  /** Stored chapters for built-in sample books or edited books */
  inlineChapters?: ChapterItem[];
}

export interface AnnotationItem {
  id: string;
  bookId: string;
  bookTitle: string;
  chapterIndex: number;
  chapterTitle: string;
  text: string;
  note: string;
  color: 'terracotta' | 'amber' | 'sage' | 'sky' | 'plum';
  style: 'highlight' | 'underline';
  tags: string[];
  createdAt: number;
}

export interface BookmarkItem {
  id: string;
  bookId: string;
  chapterIndex: number;
  chapterTitle: string;
  excerpt: string;
  createdAt: number;
}

export interface ReplaceRule {
  id: string;
  name: string;
  pattern: string;
  replacement: string;
  isRegex: boolean;
  enabled: boolean;
  scopeBookId?: string;
}

export interface HighlightRule {
  id: string;
  name: string;
  pattern: string;
  isRegex: boolean;
  color: string;
  enabled: boolean;
}

export interface VocabItem {
  id: string;
  word: string;
  definition: string;
  context?: string;
  bookTitle?: string;
  createdAt: number;
}

export interface ReadingSession {
  id: string;
  bookId: string;
  date: string; // YYYY-MM-DD
  hour: number; // 0 - 23
  durationSeconds: number;
  pagesTurned: number;
}

export interface ReaderTheme {
  id: string;
  name: string;
  nameZh: string;
  bg: string;
  surface: string;
  text: string;
  muted: string;
  accent: string;
  border: string;
  isDark: boolean;
  isEink?: boolean;
}

export interface ReaderSettings {
  themeId: string;
  readingMode: ReadingMode;
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  paragraphSpacing: number;
  marginX: number;
  textIndent: number;
  usePublisherCss: boolean;
  footnoteStyle: FootnoteStyle;
  chineseConversion: 'none' | 's2t' | 't2s';
  dynamicEffect: DynamicEffect;
  pageTurnSound?: PageTurnSound;
  titleStyle?: ChapterTitleStyle;
  paperTexture?: PaperTexture;
  showInlineGlosses: boolean;
  customCss: string;
  pdfReflow: boolean;
  pdfMarginCrop: number;
  pdfLayout: 'single' | 'two-page' | 'continuous';
  comicRtl: boolean;
  comicSpread: boolean;
}

export type TtsEngineProvider = 'offline_neural' | 'azure' | 'aliyun' | 'aws_polly' | 'volcengine' | 'openai_http' | 'system';

export interface TtsEngineConfig {
  provider: TtsEngineProvider;
  apiKey: string;
  region?: string;
  appId?: string;
  endpoint?: string;
  model?: string;
  defaultVoiceId: string;
  multiRoleEnabled: boolean;
}

export interface BookCharacterVoice {
  name: string;
  roleType:
    | 'narrator'
    | 'male'
    | 'deep_male'
    | 'boy'
    | 'female'
    | 'mature_female'
    | 'loli'
    | 'child'
    | 'elder_male'
    | 'elder_female'
    | 'woman';
  voicePresetId: string;
  mentions: number;
}

export interface AIConfig {
  provider: 'openai' | 'claude';
  baseUrl: string;
  apiKey: string;
  model: string;
  temperature: number;
}

export interface SyncSettings {
  provider: 'webdav' | 'icloud' | 'local' | 's3';
  url: string;
  username: string;
  password: string;
  remotePath: string;
  localFolder: string;
  autoSync: boolean;
  lastSyncedAt?: string;
}

export interface AppSettings {
  language: Language;
  appearance: AppThemeMode;
  dailyGoalMinutes: number;
  yearlyGoalBooks: number;
  readingReminderEnabled?: boolean;
  readingReminderTime?: string;
  privatePin: string;
  bookshelfView: BookshelfViewMode;
  ai: AIConfig;
  tts?: TtsEngineConfig;
  sync: SyncSettings;
  mcpEnabled: boolean;
  mcpPort: number;
  mcpAllowLan: boolean;
  opdsCatalogs: Array<{ id: string; name: string; url: string }>;
}

export interface LibraryState {
  books: BookItem[];
  tags: string[];
  categories: string[];
  annotations: AnnotationItem[];
  bookmarks: BookmarkItem[];
  replaceRules: ReplaceRule[];
  highlightRules: HighlightRule[];
  vocabulary: VocabItem[];
  readingSessions: ReadingSession[];
  readerSettings: ReaderSettings;
  appSettings: AppSettings;
}

export interface CustomFont {
  name: string;
  fileName: string;
  dataUrl: string;
}

declare global {
  interface Window {
    reedenAPI?: {
      platform: string;
      loadState: () => Promise<Partial<LibraryState>>;
      saveState: (state: LibraryState) => Promise<boolean>;
      openBooksDialog: () => Promise<Array<{ id: string; fileName: string; ext: string; fileSize: number; data: Uint8Array }>>;
      openFontDialog: () => Promise<CustomFont[]>;
      openFolderDialog: () => Promise<string | null>;
      scanFolderForBooks: (folderPath: string) => Promise<Array<{ id: string; fileName: string; ext: string; fileSize: number; data: Uint8Array }>>;
      readBookFile: (bookId: string, ext: string) => Promise<Uint8Array | null>;
      saveBookFile: (bookId: string, ext: string, data: Uint8Array) => Promise<boolean>;
      deleteBookFile: (bookId: string, ext: string) => Promise<boolean>;
      saveExportFile: (defaultName: string, content: string | Uint8Array, isBinary?: boolean) => Promise<string | false>;
      listCustomFonts: () => Promise<CustomFont[]>;
      syncTest: (config: any) => Promise<{ ok: boolean; message: string }>;
      syncPush: (config: any, payload: any) => Promise<{ ok: boolean; message: string; timestamp: string }>;
      syncPull: (config: any) => Promise<{ ok: boolean; data?: any; message: string }>;
      mcpStatus: () => Promise<{ running: boolean; endpoint: string }>;
      mcpStart: (port?: number, allowLan?: boolean) => Promise<{ running: boolean; endpoint: string; error?: string }>;
      mcpStop: () => Promise<{ running: boolean }>;
      aiChat: (params: any) => Promise<{ ok: boolean; content?: string; error?: string }>;
      opdsFetch: (url: string) => Promise<{ ok: boolean; xml?: string; error?: string }>;
      opdsDownloadBook: (url: string, title: string, ext?: string) => Promise<{ ok: boolean; book?: any; error?: string }>;
      getICloudPath: () => Promise<string>;
    };
  }
}
