import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  RefreshCw,
  Compass,
  FolderTree,
  Hash,
  BookA,
  Lock,
  Sparkles,
  Headphones,
  Target,
  Server,
  Moon,
  Palette,
  Type,
  Gift,
  Plus,
  Trash2,
  Edit3,
  Check,
  Download,
  Upload,
  Archive,
  BookOpen,
  Volume2,
  Loader2,
} from 'lucide-react';
import {
  AnnotationItem,
  AppSettings,
  CustomFont,
  LibraryState,
  ReaderSettings,
  TtsEngineConfig,
  TtsEngineProvider,
  VocabItem,
} from '../types';
import { READER_THEMES } from '../data/themes';
import { exportFullBackupZip, importFullBackupZip } from '../utils/backupZip';
import {
  playTtsSegment,
  stopAllTtsPlayback,
  unlockAudioOnUserGesture,
  VOICE_PRESETS,
} from '../utils/ttsEngine';
import {
  BUNDLED_NEURAL_MODELS,
  deleteCustomOnnxModel,
  listCustomOnnxModels,
  saveCustomOnnxModel,
} from '../utils/offlineNeuralTts';
import { useEdgeSwipeBack } from '../utils/useEdgeSwipeBack';
import { MeSubPage } from './Sidebar';
import { NotesView } from './NotesView';

interface MeViewProps {
  subPage: MeSubPage;
  onChangeSubPage: (page: MeSubPage) => void;
  fullState: LibraryState;
  customFonts: CustomFont[];
  onUpdateAppSettings: (patch: Partial<AppSettings>) => void;
  onUpdateReaderSettings: (patch: Partial<ReaderSettings>) => void;
  onAddCategory: (name: string) => void;
  onRenameCategory: (oldName: string, newName: string) => void;
  onDeleteCategory: (name: string) => void;
  onAddTag: (name: string) => void;
  onRenameTag: (oldName: string, newName: string) => void;
  onDeleteTag: (name: string) => void;
  onDeleteAnnotation: (id: string) => void;
  onDeleteVocab: (id: string) => void;
  onImportFonts: () => void;
  onMergeSyncedState: (remote: Partial<LibraryState>) => void;
  onOpenPrivateShelf: () => void;
}

export const MeView: React.FC<MeViewProps> = ({
  subPage,
  onChangeSubPage,
  fullState,
  customFonts,
  onUpdateAppSettings,
  onUpdateReaderSettings,
  onAddCategory,
  onRenameCategory,
  onDeleteCategory,
  onAddTag,
  onRenameTag,
  onDeleteTag,
  onDeleteAnnotation,
  onDeleteVocab,
  onImportFonts,
  onMergeSyncedState,
  onOpenPrivateShelf,
}) => {
  const { appSettings, readerSettings, categories, tags, annotations, vocabulary } = fullState;
  const lang = appSettings.language;
  const zh = lang === 'zh';

  const [syncMsg, setSyncMsg] = useState('');
  const [syncBusy, setSyncBusy] = useState(false);
  const backupInputRef = useRef<HTMLInputElement | null>(null);
  const onnxInputRef = useRef<HTMLInputElement | null>(null);

  // Category & Tag management inputs
  const [newCatInput, setNewCatInput] = useState('');
  const [editingCat, setEditingCat] = useState<{ oldName: string; val: string } | null>(null);
  const [newTagInput, setNewTagInput] = useState('');
  const [editingTag, setEditingTag] = useState<{ oldName: string; val: string } | null>(null);

  // TTS preview & custom ONNX model states
  const [testingVoiceId, setTestingVoiceId] = useState<string | null>(null);
  const [ttsErrorMsg, setTtsErrorMsg] = useState('');
  const [voiceScope, setVoiceScope] = useState<'current' | 'all'>('current');
  const [customModels, setCustomModels] = useState<Array<{ id: string; name: string }>>([]);

  // MCP Server states
  const [mcpRunning, setMcpRunning] = useState(false);
  const [mcpEndpoint, setMcpEndpoint] = useState(`http://127.0.0.1:${appSettings.mcpPort}/mcp`);

  useEffect(() => {
    window.reedenAPI?.mcpStatus().then((st) => {
      setMcpRunning(st.running);
      setMcpEndpoint(st.endpoint);
    });
    listCustomOnnxModels().then(setCustomModels);
  }, []);

  const handleBack = () => {
    if (subPage === 'ai_doc') onChangeSubPage('ai');
    else if (subPage === 'tts_doc') onChangeSubPage('tts');
    else onChangeSubPage('hub');
  };

  // Left-edge swipe-right back to previous page!
  useEdgeSwipeBack(subPage !== 'hub', handleBack);

  const ttsConfig: TtsEngineConfig = appSettings.tts || {
    provider: 'offline_neural',
    apiKey: '',
    region: 'eastasia',
    appId: '',
    endpoint: 'https://api.openai.com/v1/audio/speech',
    model: 'tts-1',
    defaultVoiceId: 'narrator_warm',
    multiRoleEnabled: true,
  };

  const effectiveTtsProvider: TtsEngineProvider =
    !ttsConfig.provider || (ttsConfig.provider as string) === 'edge_neural'
      ? 'offline_neural'
      : ttsConfig.provider;

  const updateTts = (patch: Partial<TtsEngineConfig>) => {
    onUpdateAppSettings({ tts: { ...ttsConfig, provider: effectiveTtsProvider, ...patch } });
  };

  const renderSubHeader = (title: string, rightAction?: React.ReactNode) => (
    <header className="px-4 md:px-7 py-3.5 border-b border-[var(--border)] bg-[var(--surface)] flex items-center justify-between gap-3 shrink-0">
      <div className="flex items-center gap-2 min-w-0">
        <button
          onClick={handleBack}
          className="p-1.5 -ml-1.5 rounded-xl hover:bg-[var(--secondary)] cursor-pointer inline-flex items-center gap-1 text-sm font-medium shrink-0"
        >
          <ArrowLeft size={18} />
          <span>{zh ? '返回' : 'Back'}</span>
        </button>
        <h1 className="font-editorial text-lg font-semibold truncate">{title}</h1>
      </div>
      {rightAction}
    </header>
  );

  // Notes sub-page reuses NotesView with a back bar
  if (subPage === 'notes') {
    return (
      <div className="h-full flex flex-col overflow-hidden">
        {renderSubHeader(zh ? '笔记与生词' : 'Notes & Vocabulary')}
        <div className="flex-1 overflow-hidden">
          <NotesView
            annotations={annotations}
            vocabulary={vocabulary}
            lang={lang}
            onDeleteAnnotation={onDeleteAnnotation}
            onDeleteVocab={onDeleteVocab}
          />
        </div>
      </div>
    );
  }

  // Main Hub ("我的") — faithfully modeled after Official Reeden Screenshot 5
  if (subPage === 'hub') {
    return (
      <div className="h-full overflow-y-auto px-4 md:px-8 py-5 space-y-5 max-w-4xl mx-auto">
        <div className="flex items-center justify-between">
          <h1 className="font-editorial text-3xl font-bold tracking-tight">{zh ? '我的' : 'Me'}</h1>
        </div>

        {/* Profile Row */}
        <div className="flex items-center justify-between py-1">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-full bg-[var(--surface)] border border-[var(--border)] flex items-center justify-center text-[var(--fg)] font-editorial text-lg font-bold shadow-2xs">
              R
            </div>
            <div>
              <div className="text-base font-semibold">Reeden 读者</div>
              <div className="text-xs text-[var(--muted)]">
                {zh ? `本地藏书 ${fullState.books.length} 本` : `${fullState.books.length} local books`}
              </div>
            </div>
          </div>
        </div>

        {/* Lifetime Pro Banner */}
        <div className="px-4 py-3.5 rounded-2xl bg-[var(--surface)] border border-[var(--border)] flex items-center justify-between shadow-2xs">
          <div className="flex items-center gap-2.5 text-sm font-semibold">
            <Gift size={18} className="text-[var(--brand)]" />
            <span>{zh ? '终身高级会员已激活' : 'Lifetime Pro Unlocked'}</span>
          </div>
          <span className="text-xs text-[var(--brand)] font-medium">
            {zh ? '全部功能已解锁' : 'All Unlocked'}
          </span>
        </div>

        {/* Sync & Notes 2-Column Quick Cards */}
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => onChangeSubPage('sync')}
            className="p-4 rounded-2xl bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--brand)]/40 flex items-center gap-3 text-left cursor-pointer transition shadow-2xs"
          >
            <RefreshCw size={20} className="text-[var(--fg)]/80 shrink-0" />
            <div className="min-w-0">
              <div className="text-sm font-semibold">{zh ? '同步与备份' : 'Sync & Backup'}</div>
              <div className="text-xs text-[var(--muted)] truncate mt-0.5">
                {appSettings.sync.lastSyncedAt
                  ? new Date(appSettings.sync.lastSyncedAt).toLocaleDateString()
                  : zh
                  ? '导入 / 导出备份'
                  : 'ZIP & Cloud'}
              </div>
            </div>
          </button>

          <button
            onClick={() => onChangeSubPage('notes')}
            className="p-4 rounded-2xl bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--brand)]/40 flex items-center gap-3 text-left cursor-pointer transition shadow-2xs"
          >
            <Compass size={20} className="text-[var(--fg)]/80 shrink-0" />
            <div className="min-w-0">
              <div className="text-sm font-semibold">{zh ? '笔记' : 'Notes'}</div>
              <div className="text-xs text-[var(--muted)] truncate mt-0.5">
                {zh ? `${annotations.length} 条` : `${annotations.length} items`}
              </div>
            </div>
          </button>
        </div>

        {/* Section 1: 数据管理 */}
        <div className="space-y-2">
          <div className="px-1 text-xs font-medium text-[var(--muted)]">{zh ? '数据管理' : 'Data Management'}</div>
          <div className="p-4 rounded-2xl bg-[var(--surface)] border border-[var(--border)] grid grid-cols-4 gap-y-4 gap-x-2 shadow-2xs">
            {[
              { id: 'categories' as MeSubPage, icon: FolderTree, label: zh ? '分类管理' : 'Categories' },
              { id: 'tags' as MeSubPage, icon: Hash, label: zh ? '标签管理' : 'Tags' },
              { id: 'vocab' as MeSubPage, icon: BookA, label: zh ? '生词管理' : 'Vocabulary' },
              { id: 'private' as MeSubPage, icon: Lock, label: zh ? '私密书架' : 'Private' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => onChangeSubPage(item.id)}
                  className="flex flex-col items-center gap-2 py-1.5 rounded-xl hover:bg-[var(--secondary)]/60 cursor-pointer transition"
                >
                  <Icon size={22} strokeWidth={1.7} />
                  <span className="text-xs font-medium">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Section 2: 工具 */}
        <div className="space-y-2">
          <div className="px-1 text-xs font-medium text-[var(--muted)]">{zh ? '工具' : 'Tools'}</div>
          <div className="p-4 rounded-2xl bg-[var(--surface)] border border-[var(--border)] grid grid-cols-4 gap-y-4 gap-x-2 shadow-2xs">
            {[
              { id: 'ai' as MeSubPage, icon: Sparkles, label: zh ? 'AI 助手' : 'AI' },
              { id: 'tts' as MeSubPage, icon: Headphones, label: zh ? '听书引擎' : 'TTS' },
              { id: 'goals' as MeSubPage, icon: Target, label: zh ? '阅读目标' : 'Goals' },
              { id: 'mcp' as MeSubPage, icon: Server, label: zh ? 'MCP 服务' : 'MCP' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => onChangeSubPage(item.id)}
                  className="flex flex-col items-center gap-2 py-1.5 rounded-xl hover:bg-[var(--secondary)]/60 cursor-pointer transition"
                >
                  <Icon size={22} strokeWidth={1.7} />
                  <span className="text-xs font-medium">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Section 3: 外观与字体 */}
        <div className="space-y-2 pb-6">
          <div className="px-1 text-xs font-medium text-[var(--muted)]">{zh ? '外观与字体' : 'Appearance'}</div>
          <div className="p-4 rounded-2xl bg-[var(--surface)] border border-[var(--border)] grid grid-cols-3 gap-y-4 gap-x-2 shadow-2xs">
            {[
              { id: 'appearance' as MeSubPage, icon: Moon, label: zh ? '应用外观' : 'Theme' },
              { id: 'themes' as MeSubPage, icon: Palette, label: zh ? '阅读主题' : 'Reader' },
              { id: 'fonts' as MeSubPage, icon: Type, label: zh ? '字体管理' : 'Fonts' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => onChangeSubPage(item.id)}
                  className="flex flex-col items-center gap-2 py-1.5 rounded-xl hover:bg-[var(--secondary)]/60 cursor-pointer transition"
                >
                  <Icon size={22} strokeWidth={1.7} />
                  <span className="text-xs font-medium">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // Dedicated Sub-Pages
  return (
    <div className="h-full flex flex-col overflow-hidden bg-[var(--bg)]">
      {/* 1. 多端同步与备份 */}
      {subPage === 'sync' && (
        <>
          {renderSubHeader(zh ? '多端同步与备份' : 'Cloud Sync & Backup')}
          <div className="flex-1 overflow-y-auto p-4 md:p-7 space-y-5 max-w-2xl text-xs">
            <div className="p-4 rounded-2xl bg-[var(--surface)] border border-[var(--brand)]/35 space-y-3">
              <div className="flex items-center gap-2 font-semibold text-sm">
                <Archive size={16} className="text-[var(--brand)]" />
                {zh ? '完整备份包导出 / 导入（.zip）' : 'Full ZIP Backup & Restore'}
              </div>
              <p className="text-[var(--muted)] leading-relaxed">
                {zh
                  ? '将全部小说原文件、阅读进度、分类标签、排版主题、AI/朗读配置与阅读统计打包为一个 .zip 文件；在任意设备（Mac / Windows / iPhone / 安卓）导入即可自动还原。'
                  : 'Exports all book files, reading progress, categories, themes, AI/TTS config & stats into one .zip file.'}
              </p>
              <div className="flex flex-wrap gap-2.5">
                <button
                  disabled={syncBusy}
                  onClick={async () => {
                    setSyncBusy(true);
                    const res = await exportFullBackupZip(fullState);
                    setSyncMsg(res.message);
                    setSyncBusy(false);
                  }}
                  className="px-4 py-2 rounded-xl bg-[var(--active-pill)] text-[var(--active-pill-fg)] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download size={14} />
                  {zh ? '导出完整备份 (.zip)' : 'Export Backup (.zip)'}
                </button>
                <button
                  disabled={syncBusy}
                  onClick={() => backupInputRef.current?.click()}
                  className="px-4 py-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload size={14} />
                  {zh ? '导入备份恢复 (.zip)' : 'Import Backup (.zip)'}
                </button>
                <input
                  ref={backupInputRef}
                  type="file"
                  accept=".zip,application/zip"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setSyncBusy(true);
                    const buf = new Uint8Array(await file.arrayBuffer());
                    const res = await importFullBackupZip(buf);
                    setSyncMsg(res.message);
                    if (res.ok && res.state) onMergeSyncedState(res.state);
                    e.target.value = '';
                    setSyncBusy(false);
                  }}
                />
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[var(--surface)] border border-[var(--border)] space-y-4">
              <div className="font-semibold text-sm">{zh ? '云盘 / WebDAV 同步' : 'Cloud & WebDAV Sync'}</div>
              <div>
                <label className="block text-[var(--muted)] mb-1">{zh ? '同步方式' : 'Sync Provider'}</label>
                <select
                  value={appSettings.sync.provider}
                  onChange={(e) =>
                    onUpdateAppSettings({ sync: { ...appSettings.sync, provider: e.target.value as any } })
                  }
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)]"
                >
                  <option value="icloud">{zh ? 'iCloud 云盘目录（macOS）' : 'iCloud Drive'}</option>
                  <option value="webdav">{zh ? 'WebDAV（坚果云 / Nextcloud / 群晖）' : 'WebDAV'}</option>
                  <option value="local">{zh ? '本地同步文件夹（OneDrive / Dropbox）' : 'Local Folder'}</option>
                </select>
              </div>

              {appSettings.sync.provider === 'webdav' ? (
                <div className="space-y-3">
                  <div>
                    <label className="block text-[var(--muted)] mb-1">{zh ? 'WebDAV 服务器地址' : 'WebDAV URL'}</label>
                    <input
                      placeholder="https://dav.jianguoyun.com/dav/"
                      value={appSettings.sync.url}
                      onChange={(e) => onUpdateAppSettings({ sync: { ...appSettings.sync, url: e.target.value } })}
                      className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)]"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[var(--muted)] mb-1">{zh ? '账号 / 用户名' : 'Username'}</label>
                      <input
                        placeholder={zh ? '输入账号邮箱或用户名' : 'Username'}
                        value={appSettings.sync.username}
                        onChange={(e) =>
                          onUpdateAppSettings({ sync: { ...appSettings.sync, username: e.target.value } })
                        }
                        className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)]"
                      />
                    </div>
                    <div>
                      <label className="block text-[var(--muted)] mb-1">{zh ? '应用专用密码' : 'App Password'}</label>
                      <input
                        type="password"
                        placeholder={zh ? '输入应用密码' : 'Password'}
                        value={appSettings.sync.password}
                        onChange={(e) =>
                          onUpdateAppSettings({ sync: { ...appSettings.sync, password: e.target.value } })
                        }
                        className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)]"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-[var(--muted)] mb-1">{zh ? '同步目录路径' : 'Sync Folder Path'}</label>
                  <div className="flex gap-2">
                    <input
                      placeholder={zh ? '请选择本地或 iCloud 同步文件夹' : 'Select sync folder'}
                      value={appSettings.sync.localFolder}
                      onChange={(e) =>
                        onUpdateAppSettings({ sync: { ...appSettings.sync, localFolder: e.target.value } })
                      }
                      className="flex-1 px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)]"
                    />
                    {window.reedenAPI && (
                      <button
                        onClick={async () => {
                          const folder =
                            appSettings.sync.provider === 'icloud'
                              ? await window.reedenAPI?.getICloudPath()
                              : await window.reedenAPI?.openFolderDialog();
                          if (folder) onUpdateAppSettings({ sync: { ...appSettings.sync, localFolder: folder } });
                        }}
                        className="px-3.5 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] cursor-pointer shrink-0"
                      >
                        {appSettings.sync.provider === 'icloud'
                          ? zh
                            ? '使用 iCloud 目录'
                            : 'Use iCloud'
                          : zh
                          ? '选择文件夹'
                          : 'Browse'}
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  disabled={syncBusy}
                  onClick={async () => {
                    if (!window.reedenAPI && appSettings.sync.provider !== 'webdav') {
                      setSyncMsg(zh ? '移动端请使用上方「.zip 完整备份包」或 WebDAV 方式同步。' : 'Use ZIP backup or WebDAV on mobile.');
                      return;
                    }
                    setSyncBusy(true);
                    const res = await window.reedenAPI?.syncTest(appSettings.sync);
                    setSyncMsg(res?.message || (zh ? '检测完成' : 'Done'));
                    setSyncBusy(false);
                  }}
                  className="px-3.5 py-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] cursor-pointer"
                >
                  {zh ? '测试连接' : 'Test Connection'}
                </button>
                <button
                  disabled={syncBusy}
                  onClick={async () => {
                    setSyncBusy(true);
                    const res = await window.reedenAPI?.syncPush(appSettings.sync, fullState);
                    setSyncMsg(res?.message || (zh ? '已上传同步' : 'Synced'));
                    if (res?.ok) {
                      onUpdateAppSettings({ sync: { ...appSettings.sync, lastSyncedAt: res.timestamp } });
                    }
                    setSyncBusy(false);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-[var(--active-pill)] text-[var(--active-pill-fg)] font-semibold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <RefreshCw size={12} /> {zh ? '立即上传同步' : 'Sync Push'}
                </button>
                <button
                  disabled={syncBusy}
                  onClick={async () => {
                    setSyncBusy(true);
                    const res = await window.reedenAPI?.syncPull(appSettings.sync);
                    setSyncMsg(res?.message || (zh ? '已拉取' : 'Pulled'));
                    if (res?.ok && res.data) onMergeSyncedState(res.data);
                    setSyncBusy(false);
                  }}
                  className="px-3.5 py-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] cursor-pointer"
                >
                  {zh ? '拉取并合并' : 'Pull & Merge'}
                </button>
              </div>
            </div>

            {syncMsg && (
              <div className="p-3.5 rounded-xl bg-[var(--surface)] border border-[var(--border)] text-xs">{syncMsg}</div>
            )}
          </div>
        </>
      )}

      {/* 2. 分类管理（固定分类维护，供书架下拉选择与筛选） */}
      {subPage === 'categories' && (
        <>
          {renderSubHeader(zh ? '分类管理' : 'Category Management')}
          <div className="flex-1 overflow-y-auto p-4 md:p-7 space-y-4 max-w-xl text-xs">
            <p className="text-[var(--muted)]">
              {zh
                ? '在这里统一维护书籍分类。修改或新建后，书架顶部的「分类筛选」与书籍菜单中的「设置分类」都会直接以固定下拉列表供你选择。'
                : 'Manage fixed book categories used across bookshelf filtering and book metadata.'}
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newCatInput.trim()) return;
                onAddCategory(newCatInput.trim());
                setNewCatInput('');
              }}
              className="flex gap-2"
            >
              <input
                value={newCatInput}
                onChange={(e) => setNewCatInput(e.target.value)}
                placeholder={zh ? '输入新分类名称（如：悬疑灵异、仙侠、历史）...' : 'New category name...'}
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-[var(--surface)] border border-[var(--border)] outline-none"
              />
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-[var(--active-pill)] text-[var(--active-pill-fg)] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Plus size={14} /> {zh ? '添加分类' : 'Add'}
              </button>
            </form>

            <div className="space-y-2">
              {categories.map((cat) => {
                const count = fullState.books.filter((b) => b.category === cat).length;
                const isEditing = editingCat?.oldName === cat;
                return (
                  <div
                    key={cat}
                    className="p-3.5 rounded-2xl bg-[var(--surface)] border border-[var(--border)] flex items-center justify-between gap-2"
                  >
                    {isEditing ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (editingCat.val.trim()) onRenameCategory(cat, editingCat.val.trim());
                          setEditingCat(null);
                        }}
                        className="flex-1 flex gap-2"
                      >
                        <input
                          autoFocus
                          value={editingCat.val}
                          onChange={(e) => setEditingCat({ oldName: cat, val: e.target.value })}
                          className="flex-1 px-3 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)] outline-none"
                        />
                        <button
                          type="submit"
                          className="px-3 py-1.5 rounded-lg bg-[var(--brand)] text-white font-semibold cursor-pointer"
                        >
                          {zh ? '保存' : 'Save'}
                        </button>
                      </form>
                    ) : (
                      <>
                        <div className="flex items-center gap-2.5 min-w-0">
                          <FolderTree size={15} className="text-[var(--brand)] shrink-0" />
                          <span className="font-semibold text-sm truncate">{cat}</span>
                          <span className="text-[var(--muted)]">
                            ({count} {zh ? '本' : 'books'})
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            onClick={() => setEditingCat({ oldName: cat, val: cat })}
                            className="p-1.5 rounded-lg hover:bg-[var(--secondary)] cursor-pointer"
                            title={zh ? '重命名' : 'Rename'}
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            onClick={() => onDeleteCategory(cat)}
                            className="p-1.5 rounded-lg hover:text-red-500 cursor-pointer"
                            title={zh ? '删除' : 'Delete'}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}

      {/* 3. 标签管理 */}
      {subPage === 'tags' && (
        <>
          {renderSubHeader(zh ? '标签管理' : 'Tag Management')}
          <div className="flex-1 overflow-y-auto p-4 md:p-7 space-y-4 max-w-xl text-xs">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newTagInput.trim()) return;
                onAddTag(newTagInput.trim());
                setNewTagInput('');
              }}
              className="flex gap-2"
            >
              <input
                value={newTagInput}
                onChange={(e) => setNewTagInput(e.target.value)}
                placeholder={zh ? '输入新标签名称...' : 'New tag name...'}
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-[var(--surface)] border border-[var(--border)] outline-none"
              />
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-[var(--active-pill)] text-[var(--active-pill-fg)] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Plus size={14} /> {zh ? '添加标签' : 'Add'}
              </button>
            </form>

            <div className="space-y-2">
              {tags.map((tg) => {
                const count = fullState.books.filter((b) => b.tags.includes(tg)).length;
                const isEditing = editingTag?.oldName === tg;
                return (
                  <div
                    key={tg}
                    className="p-3.5 rounded-2xl bg-[var(--surface)] border border-[var(--border)] flex items-center justify-between gap-2"
                  >
                    {isEditing ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (editingTag.val.trim()) onRenameTag(tg, editingTag.val.trim());
                          setEditingTag(null);
                        }}
                        className="flex-1 flex gap-2"
                      >
                        <input
                          autoFocus
                          value={editingTag.val}
                          onChange={(e) => setEditingTag({ oldName: tg, val: e.target.value })}
                          className="flex-1 px-3 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)] outline-none"
                        />
                        <button
                          type="submit"
                          className="px-3 py-1.5 rounded-lg bg-[var(--brand)] text-white font-semibold cursor-pointer"
                        >
                          {zh ? '保存' : 'Save'}
                        </button>
                      </form>
                    ) : (
                      <>
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Hash size={15} className="text-[var(--brand)] shrink-0" />
                          <span className="font-semibold text-sm truncate">{tg}</span>
                          <span className="text-[var(--muted)]">
                            ({count} {zh ? '本' : 'books'})
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            onClick={() => setEditingTag({ oldName: tg, val: tg })}
                            className="p-1.5 rounded-lg hover:bg-[var(--secondary)] cursor-pointer"
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            onClick={() => onDeleteTag(tg)}
                            className="p-1.5 rounded-lg hover:text-red-500 cursor-pointer"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}

      {/* 4. 生词管理 */}
      {subPage === 'vocab' && (
        <>
          {renderSubHeader(zh ? '生词管理' : 'Vocabulary')}
          <div className="flex-1 overflow-y-auto p-4 md:p-7 space-y-3 max-w-2xl text-xs">
            {vocabulary.length === 0 ? (
              <div className="py-16 text-center text-[var(--muted)]">
                {zh ? '暂无生词，在阅读器中选中文字点击「生词本」图标即可收藏。' : 'No saved words yet.'}
              </div>
            ) : (
              vocabulary.map((v: VocabItem) => (
                <div
                  key={v.id}
                  className="p-4 rounded-2xl bg-[var(--surface)] border border-[var(--border)] flex items-start justify-between gap-3"
                >
                  <div>
                    <div className="font-editorial text-base font-bold text-[var(--brand)]">{v.word}</div>
                    <div className="mt-1">{v.definition}</div>
                    {v.context && <div className="text-[var(--muted)] mt-1 italic">“{v.context}”</div>}
                  </div>
                  <button
                    onClick={() => onDeleteVocab(v.id)}
                    className="p-1.5 text-[var(--muted)] hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))
            )}
          </div>
        </>
      )}

      {/* 5. 私密书架设置 */}
      {subPage === 'private' && (
        <>
          {renderSubHeader(zh ? '私密书架设置' : 'Private Bookshelf')}
          <div className="flex-1 overflow-y-auto p-4 md:p-7 space-y-4 max-w-md text-xs">
            <div className="p-4 rounded-2xl bg-[var(--surface)] border border-[var(--border)] space-y-3">
              <label className="block font-semibold text-sm">{zh ? '私密书架解锁密码（PIN）' : 'Private Shelf PIN'}</label>
              <input
                type="text"
                value={appSettings.privatePin}
                onChange={(e) => onUpdateAppSettings({ privatePin: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)]"
              />
              <button
                onClick={onOpenPrivateShelf}
                className="w-full py-2.5 rounded-xl bg-[var(--active-pill)] text-[var(--active-pill-fg)] font-semibold cursor-pointer"
              >
                {zh ? '前往打开私密书架' : 'Open Private Bookshelf'}
              </button>
            </div>
          </div>
        </>
      )}

      {/* 6. AI 阅读助手 + 教程文档入口 */}
      {subPage === 'ai' && (
        <>
          {renderSubHeader(
            zh ? 'AI 阅读助手' : 'AI Assistant',
            <button
              onClick={() => onChangeSubPage('ai_doc')}
              className="px-3 py-1.5 rounded-full text-xs font-semibold bg-[var(--brand)]/15 text-[var(--brand)] inline-flex items-center gap-1 cursor-pointer"
            >
              <BookOpen size={13} />
              {zh ? '配置教程文档' : 'Setup Guide'}
            </button>
          )}
          <div className="flex-1 overflow-y-auto p-4 md:p-7 space-y-4 max-w-xl text-xs">
            <div className="p-4 rounded-2xl bg-[var(--surface)] border border-[var(--border)] space-y-4">
              <div>
                <div className="font-semibold text-sm mb-2">{zh ? '一键填入主流服务商预设' : 'Quick Provider Presets'}</div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { name: 'DeepSeek', provider: 'openai' as const, baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
                    { name: 'OpenAI', provider: 'openai' as const, baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
                    { name: 'Claude', provider: 'claude' as const, baseUrl: 'https://api.anthropic.com', model: 'claude-3-5-sonnet-latest' },
                    { name: 'Gemini', provider: 'openai' as const, baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', model: 'gemini-2.5-flash' },
                    { name: 'Kimi (月之暗面)', provider: 'openai' as const, baseUrl: 'https://api.moonshot.cn/v1', model: 'moonshot-v1-8k' },
                    { name: 'Ollama (本地)', provider: 'openai' as const, baseUrl: 'http://127.0.0.1:11434/v1', model: 'qwen2.5:7b' },
                  ].map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() =>
                        onUpdateAppSettings({
                          ai: { ...appSettings.ai, provider: preset.provider, baseUrl: preset.baseUrl, model: preset.model },
                        })
                      }
                      className="px-3 py-1.5 rounded-full border border-[var(--border)] bg-[var(--bg)] hover:border-[var(--brand)] cursor-pointer"
                    >
                      {preset.name}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[var(--muted)] mb-1">{zh ? '接口协议' : 'Protocol'}</label>
                <select
                  value={appSettings.ai.provider}
                  onChange={(e) => {
                    const provider = e.target.value as 'openai' | 'claude';
                    onUpdateAppSettings({
                      ai: {
                        ...appSettings.ai,
                        provider,
                        baseUrl: provider === 'claude' ? 'https://api.anthropic.com' : 'https://api.openai.com/v1',
                        model: provider === 'claude' ? 'claude-3-5-sonnet-latest' : 'gpt-4o-mini',
                      },
                    });
                  }}
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)]"
                >
                  <option value="openai">{zh ? 'OpenAI 兼容协议（支持 DeepSeek / Gemini / Kimi / Ollama）' : 'OpenAI Compatible'}</option>
                  <option value="claude">{zh ? '原生 Claude 协议（Anthropic）' : 'Native Claude'}</option>
                </select>
              </div>

              <div>
                <label className="block text-[var(--muted)] mb-1">{zh ? '模型名称' : 'Model'}</label>
                <input
                  value={appSettings.ai.model}
                  onChange={(e) => onUpdateAppSettings({ ai: { ...appSettings.ai, model: e.target.value } })}
                  placeholder="deepseek-chat / gpt-4o-mini"
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)]"
                />
              </div>

              <div>
                <label className="block text-[var(--muted)] mb-1">{zh ? '接口地址（Base URL）' : 'Base URL'}</label>
                <input
                  value={appSettings.ai.baseUrl}
                  onChange={(e) => onUpdateAppSettings({ ai: { ...appSettings.ai, baseUrl: e.target.value } })}
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)]"
                />
              </div>

              <div>
                <label className="block text-[var(--muted)] mb-1">{zh ? '接口密钥（API Key）' : 'API Key'}</label>
                <input
                  type="password"
                  placeholder="sk-..."
                  value={appSettings.ai.apiKey}
                  onChange={(e) => onUpdateAppSettings({ ai: { ...appSettings.ai, apiKey: e.target.value } })}
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)]"
                />
              </div>
            </div>
          </div>
        </>
      )}

      {/* 6b. AI 配置教程文档页 */}
      {subPage === 'ai_doc' && (
        <>
          {renderSubHeader(zh ? 'AI 阅读助手配置教程' : 'AI Configuration Guide')}
          <div className="flex-1 overflow-y-auto p-4 md:p-7 space-y-4 max-w-2xl text-xs leading-relaxed">
            <div className="p-5 rounded-2xl bg-[var(--surface)] border border-[var(--border)] space-y-3">
              <h2 className="font-semibold text-sm text-[var(--brand)]">一、DeepSeek（国内直连推荐 · 性价比最高）</h2>
              <ol className="list-decimal pl-5 space-y-1.5">
                <li>访问 DeepSeek 开放平台 <code>https://platform.deepseek.com</code> 注册并登录。</li>
                <li>进入左侧「API Keys」菜单，点击「创建 API Key」并复制生成的 <code>sk-...</code> 密钥。</li>
                <li>回到 Reeden 的「AI 阅读助手」页面，点击顶部的 <strong>DeepSeek</strong> 预设按钮（会自动填入协议为 OpenAI 兼容、地址 <code>https://api.deepseek.com/v1</code>、模型 <code>deepseek-chat</code>）。</li>
                <li>粘贴你的 API Key 即可立即在阅读器内使用章节总结、人物图谱、AI 校准角色性别与划词翻译。</li>
              </ol>
            </div>

            <div className="p-5 rounded-2xl bg-[var(--surface)] border border-[var(--border)] space-y-3">
              <h2 className="font-semibold text-sm text-[var(--brand)]">二、Kimi（月之暗面 · 国内直连）</h2>
              <ol className="list-decimal pl-5 space-y-1.5">
                <li>访问 <code>https://platform.moonshot.cn</code> 控制台创建 API Key。</li>
                <li>点击 Reeden 中的 <strong>Kimi (月之暗面)</strong> 预设按钮，填入密钥即可（模型可填 <code>moonshot-v1-8k</code> 或 <code>moonshot-v1-32k</code>）。</li>
              </ol>
            </div>

            <div className="p-5 rounded-2xl bg-[var(--surface)] border border-[var(--border)] space-y-3">
              <h2 className="font-semibold text-sm text-[var(--brand)]">三、OpenAI / Gemini / Claude / 中转接口</h2>
              <ul className="list-disc pl-5 space-y-1.5">
                <li><strong>OpenAI 或第三方中转站</strong>：协议选「OpenAI 兼容协议」，接口地址填中转站提供的以 <code>/v1</code> 结尾的地址（如 <code>https://你的中转域名/v1</code>），填入对应模型名和 Key。</li>
                <li><strong>Google Gemini</strong>：前往 Google AI Studio 获取 API Key，点击 <strong>Gemini</strong> 预设按钮后填入 Key 即可。</li>
                <li><strong>Anthropic Claude</strong>：若使用官方 Key，协议选「原生 Claude 协议」，地址填 <code>https://api.anthropic.com</code>；若走第三方 OpenAI 格式中转，协议选「OpenAI 兼容协议」。</li>
                <li><strong>电脑本地 Ollama</strong>：在电脑运行 <code>ollama run qwen2.5:7b</code>，点击 <strong>Ollama (本地)</strong> 预设，API Key 随便填任意字符（如 <code>ollama</code>）即可免费离线使用。</li>
              </ul>
            </div>
          </div>
        </>
      )}

      {/* 7. 听书 / 朗读引擎 + 教程文档入口 */}
      {subPage === 'tts' && (
        <>
          {renderSubHeader(
            zh ? '听书与朗读引擎' : 'TTS & Voice Models',
            <button
              onClick={() => onChangeSubPage('tts_doc')}
              className="px-3 py-1.5 rounded-full text-xs font-semibold bg-[var(--brand)]/15 text-[var(--brand)] inline-flex items-center gap-1 cursor-pointer"
            >
              <BookOpen size={13} />
              {zh ? '各渠道配置教程' : 'Engine Guide'}
            </button>
          )}
          <div className="flex-1 overflow-y-auto p-4 md:p-7 space-y-5 max-w-2xl text-xs">
            {/* Engine Selector */}
            <div className="p-4 rounded-2xl bg-[var(--surface)] border border-[var(--border)] space-y-3">
              <label className="block font-semibold text-sm">{zh ? '当前朗读引擎' : 'Active TTS Engine'}</label>
              <select
                value={effectiveTtsProvider}
                onChange={(e) => updateTts({ provider: e.target.value as TtsEngineProvider })}
                className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)]"
              >
                <option value="offline_neural">
                  {zh ? '内置真人神经网络语音模型（朝文/华妍 · 免联网 · 推荐）' : 'Built-in Offline VITS Neural Models'}
                </option>
                <option value="azure">{zh ? '微软 Azure Speech 神经网络语音' : 'Microsoft Azure Speech'}</option>
                <option value="volcengine">{zh ? '火山引擎（豆包大模型语音 TTS）' : 'Volcengine TTS'}</option>
                <option value="aliyun">{zh ? '阿里云智能语音交互（NLS）' : 'Alibaba Cloud NLS'}</option>
                <option value="aws_polly">AWS Polly</option>
                <option value="openai_http">{zh ? 'OpenAI / DeepSeek / 自定义 HTTP 语音接口' : 'OpenAI / Custom HTTP'}</option>
                <option value="system">{zh ? '系统自带离线语音（仅作兜底）' : 'OS System Speech'}</option>
              </select>

              {effectiveTtsProvider === 'offline_neural' && (
                <div className="space-y-2.5 pt-1">
                  <div className="text-[var(--muted)]">
                    {zh
                      ? '安装包已直接内置以下 2 套高清晰开源 VITS 普通话真人神经网络语音模型（完全脱离手机系统机械音，搭配三次样条无损变调驱动全角色声线）：'
                      : '2 HD Mandarin VITS ONNX neural voice models are pre-bundled inside the app:'}
                  </div>
                  <div className="space-y-1.5">
                    {BUNDLED_NEURAL_MODELS.map((m) => (
                      <div
                        key={m.id}
                        className="px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold truncate">{m.name}</div>
                          <div className="text-[11px] text-[var(--muted)] truncate">{m.desc}</div>
                        </div>
                        <span className="shrink-0 text-[11px] font-semibold text-[#4E8A5E] inline-flex items-center gap-1">
                          <Check size={12} /> {zh ? '已内置' : 'Ready'}
                        </span>
                      </div>
                    ))}
                    {customModels.map((cm) => (
                      <div
                        key={cm.id}
                        className="px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] flex items-center justify-between gap-2"
                      >
                        <span className="font-semibold truncate">{cm.name}（自定义导入）</span>
                        <button
                          onClick={async () => {
                            await deleteCustomOnnxModel(cm.id);
                            setCustomModels(await listCustomOnnxModels());
                          }}
                          className="text-red-500 cursor-pointer"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Import Extra Custom .onnx + .onnx.json Voice Pack */}
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => onnxInputRef.current?.click()}
                      className="px-3.5 py-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] font-medium inline-flex items-center gap-1.5 cursor-pointer hover:border-[var(--brand)]"
                    >
                      <Upload size={13} />
                      {zh ? '导入外部神经网络语音包（同时选中 .onnx 与 .onnx.json）' : 'Import .onnx + .onnx.json'}
                    </button>
                    <input
                      ref={onnxInputRef}
                      type="file"
                      multiple
                      accept=".onnx,.json"
                      className="hidden"
                      onChange={async (e) => {
                        const files = Array.from(e.target.files || []);
                        const onnxFile = files.find((f) => f.name.endsWith('.onnx'));
                        const jsonFile = files.find((f) => f.name.endsWith('.json'));
                        if (!onnxFile || !jsonFile) {
                          setTtsErrorMsg(zh ? '请同时选中模型的 .onnx 文件与对应的 .onnx.json 配置文件！' : 'Select both .onnx and .onnx.json files.');
                          return;
                        }
                        const onnxBytes = new Uint8Array(await onnxFile.arrayBuffer());
                        const configJson = await jsonFile.text();
                        const id = onnxFile.name.replace(/\.onnx$/, '');
                        await saveCustomOnnxModel({ id, name: id, configJson, onnxBytes });
                        setCustomModels(await listCustomOnnxModels());
                        setTtsErrorMsg(zh ? `已成功导入离线语音模型：${id}` : `Imported: ${id}`);
                        e.target.value = '';
                      }}
                    />
                  </div>
                </div>
              )}

              {effectiveTtsProvider !== 'offline_neural' && effectiveTtsProvider !== 'system' && (
                <div className="space-y-3 pt-2 border-t border-[var(--border)]">
                  {(effectiveTtsProvider === 'azure' || effectiveTtsProvider === 'aws_polly') && (
                    <div>
                      <label className="block text-[var(--muted)] mb-1">{zh ? '服务区域（Region）' : 'Region'}</label>
                      <input
                        value={ttsConfig.region || ''}
                        onChange={(e) => updateTts({ region: e.target.value })}
                        placeholder={effectiveTtsProvider === 'azure' ? 'eastasia / eastus' : 'us-east-1'}
                        className="w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--bg)]"
                      />
                    </div>
                  )}
                  {(effectiveTtsProvider === 'volcengine' || effectiveTtsProvider === 'aliyun') && (
                    <div>
                      <label className="block text-[var(--muted)] mb-1">{zh ? '应用标识（AppID / AppKey）' : 'AppID / AppKey'}</label>
                      <input
                        value={ttsConfig.appId || ''}
                        onChange={(e) => updateTts({ appId: e.target.value })}
                        placeholder="AppID / AppKey"
                        className="w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--bg)]"
                      />
                    </div>
                  )}
                  {effectiveTtsProvider === 'openai_http' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[var(--muted)] mb-1">{zh ? '接口地址' : 'Endpoint URL'}</label>
                        <input
                          value={ttsConfig.endpoint || ''}
                          onChange={(e) => updateTts({ endpoint: e.target.value })}
                          placeholder="https://api.openai.com/v1/audio/speech"
                          className="w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--bg)]"
                        />
                      </div>
                      <div>
                        <label className="block text-[var(--muted)] mb-1">{zh ? '模型名称' : 'Model'}</label>
                        <input
                          value={ttsConfig.model || ''}
                          onChange={(e) => updateTts({ model: e.target.value })}
                          placeholder="tts-1"
                          className="w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--bg)]"
                        />
                      </div>
                    </div>
                  )}
                  <div>
                    <label className="block text-[var(--muted)] mb-1">{zh ? '密钥 / 访问令牌（API Key / Token）' : 'API Key / Token'}</label>
                    <input
                      type="password"
                      value={ttsConfig.apiKey}
                      onChange={(e) => updateTts({ apiKey: e.target.value })}
                      placeholder="Key / Token"
                      className="w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--bg)]"
                    />
                  </div>
                </div>
              )}
            </div>

            {ttsErrorMsg && (
              <div className="p-3 rounded-xl bg-[var(--surface)] border border-[var(--brand)]/40 text-xs">{ttsErrorMsg}</div>
            )}

            {/* Voice Library with Current Engine vs All Engines Toggle */}
            {(() => {
              const ENGINE_META: Record<
                TtsEngineProvider,
                { label: string; isConfigured: boolean; getVoiceCode: (vp: (typeof VOICE_PRESETS)[number]) => string }
              > = {
                offline_neural: {
                  label: zh ? '内置神经网络' : 'Built-in Neural',
                  isConfigured: true,
                  getVoiceCode: (vp) => vp.neuralModelId,
                },
                azure: {
                  label: zh ? '微软 Azure' : 'Azure',
                  isConfigured: Boolean(ttsConfig.apiKey?.trim() && ttsConfig.region?.trim()),
                  getVoiceCode: (vp) => vp.azureVoice,
                },
                volcengine: {
                  label: zh ? '火山引擎' : 'Volcengine',
                  isConfigured: Boolean(ttsConfig.apiKey?.trim() && ttsConfig.appId?.trim()),
                  getVoiceCode: (vp) => vp.volcVoice,
                },
                aliyun: {
                  label: zh ? '阿里云 NLS' : 'Aliyun NLS',
                  isConfigured: Boolean(ttsConfig.apiKey?.trim() && ttsConfig.appId?.trim()),
                  getVoiceCode: (vp) => vp.aliyunVoice,
                },
                aws_polly: {
                  label: 'AWS Polly',
                  isConfigured: Boolean(ttsConfig.apiKey?.trim() && ttsConfig.region?.trim()),
                  getVoiceCode: (vp) => vp.pollyVoice,
                },
                openai_http: {
                  label: 'OpenAI / HTTP',
                  isConfigured: Boolean(ttsConfig.apiKey?.trim() && ttsConfig.endpoint?.trim()),
                  getVoiceCode: (vp) => vp.openaiVoice,
                },
                system: {
                  label: zh ? '系统语音' : 'System',
                  isConfigured: true,
                  getVoiceCode: () => 'zh-CN (系统普通话)',
                },
              };

              const currentMeta = ENGINE_META[effectiveTtsProvider];

              // Build list of displayable voice cards based on scope ('current' vs 'all')
              const providersToShow: TtsEngineProvider[] =
                voiceScope === 'current'
                  ? currentMeta.isConfigured
                    ? [effectiveTtsProvider]
                    : []
                  : (Object.keys(ENGINE_META) as TtsEngineProvider[]).filter((p) => ENGINE_META[p].isConfigured);

              const voiceCards = providersToShow.flatMap((providerKey) =>
                VOICE_PRESETS.map((vp) => ({
                  key: `${providerKey}::${vp.id}`,
                  provider: providerKey,
                  providerLabel: ENGINE_META[providerKey].label,
                  voiceCode: ENGINE_META[providerKey].getVoiceCode(vp),
                  vp,
                }))
              );

              return (
                <div className="p-4 rounded-2xl bg-[var(--surface)] border border-[var(--border)] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex rounded-full bg-[var(--bg)] border border-[var(--border)] p-0.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setVoiceScope('current')}
                        className={`px-3 py-1 rounded-full cursor-pointer ${
                          voiceScope === 'current'
                            ? 'bg-[var(--active-pill)] text-[var(--active-pill-fg)] font-semibold'
                            : 'text-[var(--muted)]'
                        }`}
                      >
                        {zh ? '当前引擎音色' : 'Current Engine'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setVoiceScope('all')}
                        className={`px-3 py-1 rounded-full cursor-pointer ${
                          voiceScope === 'all'
                            ? 'bg-[var(--active-pill)] text-[var(--active-pill-fg)] font-semibold'
                            : 'text-[var(--muted)]'
                        }`}
                      >
                        {zh ? '全部可用音色' : 'All Available'}
                      </button>
                    </div>

                    <label className="inline-flex items-center gap-1.5 cursor-pointer text-xs">
                      <input
                        type="checkbox"
                        checked={ttsConfig.multiRoleEnabled}
                        onChange={(e) => updateTts({ multiRoleEnabled: e.target.checked })}
                      />
                      <span>{zh ? '开启多角色分声朗读' : 'Multi-Role'}</span>
                    </label>
                  </div>

                  {voiceCards.length === 0 ? (
                    <div className="py-8 px-4 rounded-xl border border-dashed border-[var(--border)] text-center text-[var(--muted)] space-y-1">
                      <div className="font-semibold text-[var(--fg)]">
                        {zh ? `「${currentMeta.label}」尚未完成配置` : `${currentMeta.label} not configured`}
                      </div>
                      <div>
                        {zh
                          ? '请先在上方填写该朗读引擎的密钥与必填参数，配置完成后此处将自动显示该引擎专属音色库；或切换至「全部可用音色」查看已就绪的音色。'
                          : 'Configure the API key and required fields above to display voices for this engine.'}
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {voiceCards.map((card) => {
                        const active =
                          ttsConfig.defaultVoiceId === card.vp.id && effectiveTtsProvider === card.provider;
                        const isBusy = testingVoiceId === card.key;
                        return (
                          <div
                            key={card.key}
                            onClick={() => updateTts({ provider: card.provider, defaultVoiceId: card.vp.id })}
                            className={`p-3 rounded-xl border flex items-center justify-between gap-2 cursor-pointer ${
                              active ? 'border-[var(--brand)] bg-[var(--brand)]/10' : 'border-[var(--border)] bg-[var(--bg)]'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="font-semibold text-xs truncate">
                                {zh ? card.vp.label : card.vp.labelEn}
                              </div>
                              <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--secondary)] text-[var(--fg)]/80 font-medium">
                                  {card.providerLabel}
                                </span>
                                <span className="text-[10px] text-[var(--muted)] truncate">{card.voiceCode}</span>
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={async (e) => {
                                e.stopPropagation();
                                unlockAudioOnUserGesture();
                                stopAllTtsPlayback();
                                setTtsErrorMsg('');
                                setTestingVoiceId(card.key);
                                try {
                                  await playTtsSegment(
                                    `你好，我是${card.vp.label.split('·')[0].trim()}，很高兴为你朗读这本小说。`,
                                    card.vp,
                                    { ...ttsConfig, provider: card.provider },
                                    1.0,
                                    window.speechSynthesis?.getVoices() || []
                                  );
                                } catch (err: any) {
                                  setTtsErrorMsg(`试听失败：${err?.message || '语音合成异常'}`);
                                } finally {
                                  setTestingVoiceId(null);
                                }
                              }}
                              className="px-3 py-1.5 rounded-full text-xs font-medium bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--brand)] shrink-0 cursor-pointer inline-flex items-center gap-1"
                            >
                              {isBusy ? (
                                <>
                                  <Loader2 size={12} className="animate-spin" />
                                  {zh ? '合成中' : '...'}
                                </>
                              ) : (
                                <>
                                  <Volume2 size={12} />
                                  {zh ? '试听' : 'Test'}
                                </>
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        </>
      )}

      {/* 7b. 朗读引擎各渠道配置教程文档页 */}
      {subPage === 'tts_doc' && (
        <>
          {renderSubHeader(zh ? '朗读引擎各渠道配置教程' : 'TTS Engine Setup Guide')}
          <div className="flex-1 overflow-y-auto p-4 md:p-7 space-y-4 max-w-2xl text-xs leading-relaxed">
            <div className="p-5 rounded-2xl bg-[var(--surface)] border border-[var(--border)] space-y-2.5">
              <h2 className="font-semibold text-sm text-[var(--brand)]">一、内置真人神经网络模型（默认免配置 · 离线可用）</h2>
              <p>
                Reeden 安装包已直接内置 <strong>朝文（纯正男声）</strong> 与 <strong>华妍（高清女声/少女/童声）</strong> 两套高清晰开源 Piper VITS 神经网络中文模型，完全不依赖系统自带机械语音，并通过三次样条变调与稳态声学参数驱动全部 12 种男女老少角色声线。首次点击「试听」需要约 1–2 秒加载神经网络权重到内存，随后即可极速流畅合成。
              </p>
              <p>
                <strong>导入更多外部离线语音包</strong>：你可以前往 <code>https://hf-mirror.com/rhasspy/piper-voices/tree/main/zh/zh_CN</code> 下载任意其它 <code>.onnx</code> 模型及同名 <code>.onnx.json</code> 配置文件，在上一页点击「导入外部神经网络语音包」同时选中这两个文件即可导入。
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-[var(--surface)] border border-[var(--border)] space-y-2.5">
              <h2 className="font-semibold text-sm text-[var(--brand)]">二、微软 Azure Speech 神经网络语音</h2>
              <ol className="list-decimal pl-5 space-y-1">
                <li>登录 Azure 门户 <code>https://portal.azure.com</code>，创建「语音服务（Speech）」资源（免费层 F0 每月含 50 万字符神经网络语音免费额度）。</li>
                <li>在资源的「密钥和终结点」页面复制 <strong>密钥 1</strong> 和 <strong>位置/区域</strong>（例如 <code>eastasia</code> 或 <code>southeastasia</code>）。</li>
                <li>在 Reeden 朗读引擎中选择「微软 Azure Speech」，填入区域与密钥即可驱动云端晓晓、云希、云健、晓伊、晓双等超拟真情感音色。</li>
              </ol>
            </div>

            <div className="p-5 rounded-2xl bg-[var(--surface)] border border-[var(--border)] space-y-2.5">
              <h2 className="font-semibold text-sm text-[var(--brand)]">三、火山引擎（字节豆包语音） / 阿里云 NLS / AWS Polly</h2>
              <ul className="list-disc pl-5 space-y-1.5">
                <li><strong>火山引擎（豆包语音）</strong>：前往火山引擎控制台开通「语音技术 → 语音合成」，获取 <code>AppID</code> 与 <code>Access Token</code> 填入对应输入框。</li>
                <li><strong>阿里云智能语音（NLS）</strong>：前往阿里云智能语音交互控制台创建项目获取 <code>AppKey</code> 与访问 <code>Token</code> 填入。</li>
                <li><strong>AWS Polly</strong>：在 AWS 控制台开通 Amazon Polly，填写区域（如 <code>ap-east-1</code>）及访问凭证。</li>
              </ul>
            </div>

            <div className="p-5 rounded-2xl bg-[var(--surface)] border border-[var(--border)] space-y-2.5">
              <h2 className="font-semibold text-sm text-[var(--brand)]">四、OpenAI / 自建 Edge-TTS HTTP 兼容接口</h2>
              <p>
                如果你使用 OpenAI 官方 TTS 或自己在服务器/Docker 部署了开源的 <code>openai-edge-tts</code> 服务（接口格式形如 <code>https://你的域名/v1/audio/speech</code>），选择「OpenAI / 自定义 HTTP 语音接口」，填入接口地址、模型名（如 <code>tts-1</code>）和 API Key 即可。
              </p>
            </div>
          </div>
        </>
      )}

      {/* 8. 阅读目标与提醒 */}
      {subPage === 'goals' && (
        <>
          {renderSubHeader(zh ? '阅读目标与提醒' : 'Reading Goals & Reminder')}
          <div className="flex-1 overflow-y-auto p-4 md:p-7 space-y-4 max-w-md text-xs">
            <div className="p-4 rounded-2xl bg-[var(--surface)] border border-[var(--border)] space-y-4">
              <div>
                <label className="block text-[var(--muted)] mb-1">{zh ? '每日阅读目标（分钟）' : 'Daily Goal (min)'}</label>
                <input
                  type="number"
                  value={appSettings.dailyGoalMinutes}
                  onChange={(e) => onUpdateAppSettings({ dailyGoalMinutes: Number(e.target.value) || 30 })}
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)]"
                />
              </div>
              <div>
                <label className="block text-[var(--muted)] mb-1">{zh ? '年度读书目标（本）' : 'Yearly Goal (books)'}</label>
                <input
                  type="number"
                  value={appSettings.yearlyGoalBooks}
                  onChange={(e) => onUpdateAppSettings({ yearlyGoalBooks: Number(e.target.value) || 24 })}
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)]"
                />
              </div>
              <div>
                <label className="block text-[var(--muted)] mb-1">{zh ? '每日阅读提醒时间' : 'Daily Reminder'}</label>
                <div className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={!!appSettings.readingReminderEnabled}
                    onChange={(e) => onUpdateAppSettings({ readingReminderEnabled: e.target.checked })}
                  />
                  <input
                    type="time"
                    value={appSettings.readingReminderTime || '21:30'}
                    onChange={(e) => onUpdateAppSettings({ readingReminderTime: e.target.value })}
                    className="flex-1 px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--bg)]"
                  />
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* 9. MCP 服务 */}
      {subPage === 'mcp' && (
        <>
          {renderSubHeader(zh ? 'MCP 本地服务' : 'MCP Local Server')}
          <div className="flex-1 overflow-y-auto p-4 md:p-7 space-y-4 max-w-xl text-xs">
            {!window.reedenAPI ? (
              <div className="p-4 rounded-2xl bg-[var(--surface)] border border-[var(--border)] text-[var(--muted)]">
                {zh ? '本地 HTTP MCP 服务端仅在 macOS / Windows 桌面端提供，供电脑上的 Claude Desktop / Cursor 等外部 AI 客户端连接查询你的本地书库。' : 'MCP Server is a desktop-only feature.'}
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-[var(--surface)] border border-[var(--border)] space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-semibold text-sm">{zh ? 'Streamable HTTP MCP 服务' : 'MCP Server'}</div>
                    <div className="text-[var(--muted)] font-mono mt-0.5">{mcpEndpoint}</div>
                  </div>
                  <button
                    onClick={async () => {
                      if (mcpRunning) {
                        await window.reedenAPI?.mcpStop();
                        setMcpRunning(false);
                        onUpdateAppSettings({ mcpEnabled: false });
                      } else {
                        const res = await window.reedenAPI?.mcpStart(appSettings.mcpPort, appSettings.mcpAllowLan);
                        if (res) {
                          setMcpRunning(res.running);
                          setMcpEndpoint(res.endpoint);
                          onUpdateAppSettings({ mcpEnabled: res.running });
                        }
                      }
                    }}
                    className={`px-4 py-2 rounded-xl font-semibold cursor-pointer ${
                      mcpRunning ? 'bg-red-500/15 text-red-600' : 'bg-[var(--active-pill)] text-[var(--active-pill-fg)]'
                    }`}
                  >
                    {mcpRunning ? (zh ? '停止服务' : 'Stop') : zh ? '启动服务' : 'Start'}
                  </button>
                </div>
                <pre className="p-3 rounded-xl bg-black/85 text-[#ECE6DA] font-mono text-[11px] overflow-x-auto">
{`{
  "mcpServers": {
    "reeden": {
      "url": "${mcpEndpoint}"
    }
  }
}`}
                </pre>
              </div>
            )}
          </div>
        </>
      )}

      {/* 10. 应用外观与语言 */}
      {subPage === 'appearance' && (
        <>
          {renderSubHeader(zh ? '应用外观与语言' : 'App Appearance')}
          <div className="flex-1 overflow-y-auto p-4 md:p-7 space-y-4 max-w-md text-xs">
            <div className="p-4 rounded-2xl bg-[var(--surface)] border border-[var(--border)] space-y-4">
              <div>
                <label className="block text-[var(--muted)] mb-1">{zh ? '界面主题模式' : 'Appearance'}</label>
                <select
                  value={appSettings.appearance}
                  onChange={(e) => onUpdateAppSettings({ appearance: e.target.value as any })}
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)]"
                >
                  <option value="light">{zh ? '浅色暖纸' : 'Light Paper'}</option>
                  <option value="dark">{zh ? '暗夜曜石' : 'Obsidian Dark'}</option>
                </select>
              </div>
              <div>
                <label className="block text-[var(--muted)] mb-1">{zh ? '界面语言' : 'Language'}</label>
                <select
                  value={appSettings.language}
                  onChange={(e) => onUpdateAppSettings({ language: e.target.value as 'zh' | 'en' })}
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)]"
                >
                  <option value="zh">简体中文</option>
                  <option value="en">English</option>
                </select>
              </div>
            </div>
          </div>
        </>
      )}

      {/* 11. 阅读主题 */}
      {subPage === 'themes' && (
        <>
          {renderSubHeader(zh ? '阅读主题配色' : 'Reader Themes')}
          <div className="flex-1 overflow-y-auto p-4 md:p-7 max-w-2xl">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {READER_THEMES.map((th) => {
                const active = readerSettings.themeId === th.id;
                return (
                  <button
                    key={th.id}
                    onClick={() => onUpdateReaderSettings({ themeId: th.id })}
                    className="p-4 rounded-2xl border text-left cursor-pointer transition hover:scale-[1.01]"
                    style={{
                      backgroundColor: th.bg,
                      color: th.text,
                      borderColor: active ? th.accent : th.border,
                      boxShadow: active ? `0 0 0 2px ${th.accent}` : undefined,
                    }}
                  >
                    <div className="font-semibold text-xs">{zh ? th.nameZh : th.name}</div>
                    <div className="font-editorial text-sm mt-2">天地玄黄，宇宙洪荒。</div>
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}

      {/* 12. 字体管理 */}
      {subPage === 'fonts' && (
        <>
          {renderSubHeader(zh ? '字体管理' : 'Custom Fonts')}
          <div className="flex-1 overflow-y-auto p-4 md:p-7 space-y-4 max-w-xl text-xs">
            <div className="p-4 rounded-2xl bg-[var(--surface)] border border-[var(--border)] flex items-center justify-between gap-3">
              <div>
                <div className="font-semibold text-sm">{zh ? '导入本地字体文件' : 'Import Local Fonts'}</div>
                <div className="text-[var(--muted)] mt-0.5">
                  {zh ? '支持导入 .ttf / .otf / .woff2 字体用于阅读器正文排版' : 'Supports .ttf, .otf, .woff2'}
                </div>
              </div>
              <button
                onClick={onImportFonts}
                className="px-4 py-2 rounded-xl bg-[var(--active-pill)] text-[var(--active-pill-fg)] font-semibold cursor-pointer shrink-0"
              >
                {zh ? '导入字体' : 'Import'}
              </button>
            </div>
            {customFonts.length > 0 && (
              <div className="space-y-2">
                {customFonts.map((f) => (
                  <div key={f.fileName} className="p-3.5 rounded-xl bg-[var(--surface)] border border-[var(--border)] font-medium">
                    {f.name}
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
