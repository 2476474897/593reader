import React, { useEffect, useRef, useState } from 'react';
import { X, Cloud, Sparkles, Server, Globe, Sliders, Check, Download, RefreshCw, Type, Archive, Upload, Volume2 } from 'lucide-react';
import { AppSettings, CustomFont, LibraryState, TtsEngineConfig, TtsEngineProvider } from '../types';
import { exportFullBackupZip, importFullBackupZip } from '../utils/backupZip';
import { getVoicePreset, playTtsSegment, stopAllTtsPlayback, VOICE_PRESETS } from '../utils/ttsEngine';

interface SettingsModalProps {
  initialTab?: 'general' | 'sync' | 'ai' | 'tts' | 'mcp' | 'opds';
  appSettings: AppSettings;
  customFonts: CustomFont[];
  fullState: LibraryState;
  onUpdateAppSettings: (patch: Partial<AppSettings>) => void;
  onImportFonts: () => void;
  onMergeSyncedState: (remote: Partial<LibraryState>) => void;
  onDownloadOpdsBook: (url: string, title: string) => Promise<void>;
  onClose: () => void;
}

interface OpdsEntry {
  title: string;
  author: string;
  downloadUrl?: string;
  navUrl?: string;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  initialTab = 'general',
  appSettings,
  customFonts,
  fullState,
  onUpdateAppSettings,
  onImportFonts,
  onMergeSyncedState,
  onDownloadOpdsBook,
  onClose,
}) => {
  const [tab, setTab] = useState<'general' | 'sync' | 'ai' | 'tts' | 'mcp' | 'opds'>(initialTab);
  const [syncMsg, setSyncMsg] = useState('');
  const [syncBusy, setSyncBusy] = useState(false);
  const [mcpRunning, setMcpRunning] = useState(false);
  const [mcpEndpoint, setMcpEndpoint] = useState(`http://127.0.0.1:${appSettings.mcpPort}/mcp`);
  const [opdsUrl, setOpdsUrl] = useState(appSettings.opdsCatalogs[0]?.url || 'https://standardebooks.org/feeds/opds');
  const [opdsEntries, setOpdsEntries] = useState<OpdsEntry[]>([]);
  const [opdsLoading, setOpdsLoading] = useState(false);
  const [opdsError, setOpdsError] = useState('');
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  const lang = appSettings.language;

  useEffect(() => {
    window.reedenAPI?.mcpStatus().then((st) => {
      setMcpRunning(st.running);
      setMcpEndpoint(st.endpoint);
    });
  }, []);

  const handleToggleMcp = async () => {
    if (!window.reedenAPI) return;
    if (mcpRunning) {
      await window.reedenAPI.mcpStop();
      setMcpRunning(false);
      onUpdateAppSettings({ mcpEnabled: false });
    } else {
      const res = await window.reedenAPI.mcpStart(appSettings.mcpPort, appSettings.mcpAllowLan);
      setMcpRunning(res.running);
      setMcpEndpoint(res.endpoint);
      onUpdateAppSettings({ mcpEnabled: res.running });
    }
  };

  const handleFetchOpds = async (urlToFetch: string) => {
    setOpdsLoading(true);
    setOpdsError('');
    try {
      const res = await window.reedenAPI?.opdsFetch(urlToFetch);
      if (!res?.ok || !res.xml) {
        setOpdsError(res?.error || 'Failed to load OPDS feed');
        return;
      }
      const doc = new DOMParser().parseFromString(res.xml, 'application/xml');
      const entries = Array.from(doc.querySelectorAll('entry')).map((el) => {
        const title = el.querySelector('title')?.textContent?.trim() || 'Untitled';
        const author = el.querySelector('author > name')?.textContent?.trim() || '';
        const links = Array.from(el.querySelectorAll('link'));
        const epubLink = links.find((l) => (l.getAttribute('type') || '').includes('epub'));
        const navLink = links.find((l) => (l.getAttribute('type') || '').includes('atom+xml'));
        const resolveUrl = (href?: string | null) => {
          if (!href) return undefined;
          try {
            return new URL(href, urlToFetch).toString();
          } catch {
            return href;
          }
        };
        return {
          title,
          author,
          downloadUrl: resolveUrl(epubLink?.getAttribute('href')),
          navUrl: resolveUrl(navLink?.getAttribute('href')),
        };
      });
      setOpdsEntries(entries);
    } catch (e: any) {
      setOpdsError(e.message);
    } finally {
      setOpdsLoading(false);
    }
  };

  const tabs = [
    { id: 'general', label: lang === 'zh' ? '通用与字体' : 'General', icon: Sliders },
    { id: 'sync', label: lang === 'zh' ? '多端云同步' : 'Sync', icon: Cloud },
    { id: 'tts', label: lang === 'zh' ? '朗读引擎' : 'TTS Engine', icon: Volume2 },
    { id: 'ai', label: lang === 'zh' ? 'AI 阅读助手' : 'AI', icon: Sparkles },
    { id: 'mcp', label: lang === 'zh' ? 'MCP 服务' : 'MCP', icon: Server },
    { id: 'opds', label: lang === 'zh' ? 'OPDS 书库' : 'OPDS', icon: Globe },
  ] as const;

  const ttsConfig: TtsEngineConfig = appSettings.tts || {
    provider: 'edge_neural',
    apiKey: '',
    region: 'eastasia',
    appId: '',
    endpoint: 'https://api.openai.com/v1/audio/speech',
    model: 'tts-1',
    defaultVoiceId: 'narrator_warm',
    multiRoleEnabled: true,
  };

  const updateTts = (patch: Partial<TtsEngineConfig>) => {
    onUpdateAppSettings({ tts: { ...ttsConfig, ...patch } });
  };

  return (
    <div className="fixed inset-0 z-50 bg-[var(--surface)] md:bg-black/50 md:backdrop-blur-xs flex items-center justify-center md:p-6">
      <div className="w-full h-full md:max-w-3xl md:h-[82vh] md:rounded-2xl bg-[var(--surface)] md:border border-[var(--border)] md:shadow-2xl flex flex-col md:flex-row overflow-hidden">
        {/* Mobile Top Header + Horizontal Tabs */}
        <div
          className="md:hidden border-b border-[var(--border)] bg-[var(--sidebar)] shrink-0"
          style={{ paddingTop: 'env(safe-area-inset-top)' }}
        >
          <div className="px-4 py-3 flex items-center justify-between">
            <div className="font-editorial text-lg font-semibold">
              {lang === 'zh' ? '设置中心' : 'Settings'}
            </div>
            <button onClick={onClose} className="p-2 rounded-lg hover:bg-[var(--secondary)] cursor-pointer">
              <X size={18} />
            </button>
          </div>
          <div className="px-3 pb-2.5 flex items-center gap-1.5 overflow-x-auto">
            {tabs.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer ${
                    tab === item.id
                      ? 'bg-[var(--active-pill)] text-[var(--active-pill-fg)]'
                      : 'bg-[var(--surface)] border border-[var(--border)] text-[var(--fg)]/80'
                  }`}
                >
                  <Icon size={13} />
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Desktop Left Settings Nav */}
        <div className="hidden md:flex w-52 border-r border-[var(--border)] bg-[var(--sidebar)] p-4 flex-col justify-between shrink-0">
          <div className="space-y-1">
            <div className="px-2.5 pb-2 text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
              {lang === 'zh' ? '设置中心' : 'Settings'}
            </div>
            {tabs.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium cursor-pointer ${
                    tab === item.id
                      ? 'bg-[var(--active-pill)] text-[var(--active-pill-fg)]'
                      : 'text-[var(--fg)]/80 hover:bg-[var(--secondary)]'
                  }`}
                >
                  <Icon size={14} />
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="p-3 rounded-xl bg-[var(--brand)]/10 border border-[var(--brand)]/25 text-[11px]">
            <div className="font-bold text-[var(--brand)] flex items-center gap-1">
              <Check size={12} /> Lifetime Pro Active
            </div>
            <div className="text-[var(--muted)] mt-0.5">
              {lang === 'zh' ? '已解锁全部高级排版、PDF 重排、同步、AI 与 MCP 功能' : 'All Pro features unlocked locally.'}
            </div>
          </div>
        </div>

        {/* Right Content */}
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="hidden md:flex px-6 py-4 border-b border-[var(--border)] items-center justify-between">
            <h2 className="font-editorial text-lg font-semibold capitalize">{tab}</h2>
            <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-[var(--secondary)] cursor-pointer">
              <X size={16} />
            </button>
          </div>

          <div
            className="flex-1 overflow-y-auto p-4 md:p-6 space-y-5 text-sm md:text-xs"
            style={{ paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))' }}
          >
            {tab === 'general' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[var(--muted)] mb-1">{lang === 'zh' ? '界面语言' : 'Language'}</label>
                    <select
                      value={appSettings.language}
                      onChange={(e) => onUpdateAppSettings({ language: e.target.value as 'zh' | 'en' })}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg)]"
                    >
                      <option value="zh">简体中文</option>
                      <option value="en">English</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[var(--muted)] mb-1">{lang === 'zh' ? '应用外观' : 'Appearance'}</label>
                    <select
                      value={appSettings.appearance}
                      onChange={(e) => onUpdateAppSettings({ appearance: e.target.value as any })}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg)]"
                    >
                      <option value="light">Light Paper</option>
                      <option value="dark">Obsidian Dark</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[var(--muted)] mb-1">
                      {lang === 'zh' ? '每日阅读目标 (分钟)' : 'Daily Goal (minutes)'}
                    </label>
                    <input
                      type="number"
                      value={appSettings.dailyGoalMinutes}
                      onChange={(e) => onUpdateAppSettings({ dailyGoalMinutes: Number(e.target.value) || 30 })}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[var(--muted)] mb-1">
                      {lang === 'zh' ? '年度阅读目标 (本)' : 'Yearly Goal (books)'}
                    </label>
                    <input
                      type="number"
                      value={appSettings.yearlyGoalBooks}
                      onChange={(e) => onUpdateAppSettings({ yearlyGoalBooks: Number(e.target.value) || 24 })}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[var(--muted)] mb-1">
                      {lang === 'zh' ? '私密书架密码 (PIN)' : 'Private Bookshelf PIN'}
                    </label>
                    <input
                      type="text"
                      value={appSettings.privatePin}
                      onChange={(e) => onUpdateAppSettings({ privatePin: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[var(--muted)] mb-1">
                      {lang === 'zh' ? '每日阅读提醒' : 'Daily Reading Reminder'}
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={!!appSettings.readingReminderEnabled}
                        onChange={(e) => onUpdateAppSettings({ readingReminderEnabled: e.target.checked })}
                      />
                      <input
                        type="time"
                        value={appSettings.readingReminderTime || '21:30'}
                        onChange={(e) => onUpdateAppSettings({ readingReminderTime: e.target.value })}
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg)]"
                      />
                    </div>
                  </div>
                </div>

                {/* Custom Fonts Import (Pro) */}
                <div className="p-4 rounded-xl border border-[var(--border)] bg-[var(--bg)]/50 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-semibold flex items-center gap-1.5">
                        <Type size={14} className="text-[var(--brand)]" />
                        {lang === 'zh' ? '自定义字体导入 (Pro)' : 'Custom Fonts (Pro)'}
                      </div>
                      <div className="text-[var(--muted)] mt-0.5">
                        {lang === 'zh' ? '支持导入本地 .ttf / .otf / .woff2 字体用于排版阅读' : 'Import .ttf / .otf / .woff2 fonts for the reader.'}
                      </div>
                    </div>
                    <button
                      onClick={onImportFonts}
                      className="px-3 py-1.5 rounded-lg bg-[var(--active-pill)] text-[var(--active-pill-fg)] font-semibold cursor-pointer"
                    >
                      {lang === 'zh' ? '导入字体' : 'Import Font'}
                    </button>
                  </div>
                  {customFonts.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {customFonts.map((f) => (
                        <span key={f.fileName} className="px-2.5 py-1 rounded-full bg-[var(--surface)] border border-[var(--border)]">
                          {f.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}

            {tab === 'sync' && (
              <div className="space-y-4">
                {/* Full ZIP Backup Export & Import (All 4 Platforms) */}
                <div className="p-4 rounded-xl bg-[var(--bg)] border border-[var(--brand)]/35 space-y-3">
                  <div className="flex items-center gap-2 font-semibold text-sm">
                    <Archive size={16} className="text-[var(--brand)]" />
                    {lang === 'zh' ? '完整备份包导入 / 导出（.zip）' : 'Full Backup Package (.zip)'}
                  </div>
                  <p className="text-xs text-[var(--muted)] leading-relaxed">
                    {lang === 'zh'
                      ? '将全部小说文件、阅读进度、书架分类标签、排版主题、AI 配置与统计数据打包成一个 .zip 文件；在任意设备（Mac / Windows / iPhone / 安卓）导入即可一键自动还原。'
                      : 'Exports all book files, reading progress, tags, themes, AI config & stats into a single .zip file for 1-click restore on any device.'}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      disabled={syncBusy}
                      onClick={async () => {
                        setSyncBusy(true);
                        const res = await exportFullBackupZip(fullState);
                        setSyncMsg(res.message);
                        setSyncBusy(false);
                      }}
                      className="px-4 py-2 rounded-lg bg-[var(--active-pill)] text-[var(--active-pill-fg)] font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download size={13} />
                      {lang === 'zh' ? '导出完整备份 (.zip)' : 'Export Backup (.zip)'}
                    </button>
                    <button
                      disabled={syncBusy}
                      onClick={() => backupInputRef.current?.click()}
                      className="px-4 py-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Upload size={13} />
                      {lang === 'zh' ? '导入备份恢复 (.zip)' : 'Import Backup (.zip)'}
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
                        if (res.ok && res.state) {
                          onMergeSyncedState(res.state);
                        }
                        e.target.value = '';
                        setSyncBusy(false);
                      }}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[var(--muted)] mb-1">Sync Provider</label>
                  <select
                    value={appSettings.sync.provider}
                    onChange={(e) =>
                      onUpdateAppSettings({ sync: { ...appSettings.sync, provider: e.target.value as any } })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg)]"
                  >
                    <option value="icloud">iCloud Drive (macOS)</option>
                    <option value="webdav">WebDAV (坚果云 / Nextcloud / Synology)</option>
                    <option value="local">Local / Dropbox / OneDrive Folder</option>
                  </select>
                </div>

                {appSettings.sync.provider === 'webdav' ? (
                  <div className="space-y-3">
                    <input
                      placeholder="WebDAV URL (e.g. https://dav.jianguoyun.com/dav/)"
                      value={appSettings.sync.url}
                      onChange={(e) => onUpdateAppSettings({ sync: { ...appSettings.sync, url: e.target.value } })}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg)]"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        placeholder="Username"
                        value={appSettings.sync.username}
                        onChange={(e) =>
                          onUpdateAppSettings({ sync: { ...appSettings.sync, username: e.target.value } })
                        }
                        className="px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg)]"
                      />
                      <input
                        type="password"
                        placeholder="App Password"
                        value={appSettings.sync.password}
                        onChange={(e) =>
                          onUpdateAppSettings({ sync: { ...appSettings.sync, password: e.target.value } })
                        }
                        className="px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg)]"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <input
                      placeholder="/Users/.../Library/Mobile Documents/com~apple~CloudDocs/Reeden"
                      value={appSettings.sync.localFolder}
                      onChange={(e) =>
                        onUpdateAppSettings({ sync: { ...appSettings.sync, localFolder: e.target.value } })
                      }
                      className="flex-1 px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg)]"
                    />
                    <button
                      onClick={async () => {
                        const folder =
                          appSettings.sync.provider === 'icloud'
                            ? await window.reedenAPI?.getICloudPath()
                            : await window.reedenAPI?.openFolderDialog();
                        if (folder) onUpdateAppSettings({ sync: { ...appSettings.sync, localFolder: folder } });
                      }}
                      className="px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] cursor-pointer"
                    >
                      {appSettings.sync.provider === 'icloud' ? 'Use iCloud' : 'Browse'}
                    </button>
                  </div>
                )}

                <div className="flex items-center gap-2 pt-2">
                  <button
                    disabled={syncBusy}
                    onClick={async () => {
                      setSyncBusy(true);
                      const res = await window.reedenAPI?.syncTest(appSettings.sync);
                      setSyncMsg(res?.message || 'Done');
                      setSyncBusy(false);
                    }}
                    className="px-3.5 py-2 rounded-lg border border-[var(--border)] cursor-pointer"
                  >
                    Test Connection
                  </button>
                  <button
                    disabled={syncBusy}
                    onClick={async () => {
                      setSyncBusy(true);
                      const res = await window.reedenAPI?.syncPush(appSettings.sync, fullState);
                      setSyncMsg(res?.message || 'Pushed');
                      if (res?.ok) {
                        onUpdateAppSettings({ sync: { ...appSettings.sync, lastSyncedAt: res.timestamp } });
                      }
                      setSyncBusy(false);
                    }}
                    className="px-3.5 py-2 rounded-lg bg-[var(--active-pill)] text-[var(--active-pill-fg)] font-semibold cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <RefreshCw size={12} /> Push Now
                  </button>
                  <button
                    disabled={syncBusy}
                    onClick={async () => {
                      setSyncBusy(true);
                      const res = await window.reedenAPI?.syncPull(appSettings.sync);
                      setSyncMsg(res?.message || 'Pulled');
                      if (res?.ok && res.data) onMergeSyncedState(res.data);
                      setSyncBusy(false);
                    }}
                    className="px-3.5 py-2 rounded-lg border border-[var(--border)] cursor-pointer"
                  >
                    Pull & Merge
                  </button>
                </div>
                {syncMsg && <div className="p-3 rounded-lg bg-[var(--bg)] border border-[var(--border)]">{syncMsg}</div>}
              </div>
            )}

            {tab === 'tts' && (
              <div className="space-y-4">
                <p className="text-[var(--muted)]">
                  {lang === 'zh'
                    ? '支持配置微软 Azure、火山引擎、阿里云、AWS Polly、OpenAI/DeepSeek/HTTP 朗读引擎；即使不配置外部密钥，也已内置 12 种角色音色（男女老少/老人/小孩/老婆婆/老爷爷/妇女/萝莉）离线可用。'
                    : 'Configure Azure, Volcengine, Aliyun, AWS Polly, or OpenAI/HTTP TTS engines, or use 12 built-in offline character voice presets.'}
                </p>

                <div>
                  <label className="block text-[var(--muted)] mb-1">{lang === 'zh' ? '朗读引擎' : 'TTS Engine'}</label>
                  <select
                    value={ttsConfig.provider}
                    onChange={(e) => updateTts({ provider: e.target.value as TtsEngineProvider })}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg)]"
                  >
                    <option value="edge_neural">微软 Edge 真人情感神经语音（免费免 Key · 纯正普通话 · 推荐）</option>
                    <option value="system">纯离线系统普通话语音（自动屏蔽粤语/机械音）</option>
                    <option value="azure">微软 Azure Speech Neural TTS</option>
                    <option value="volcengine">火山引擎（豆包语音 TTS）</option>
                    <option value="aliyun">阿里云智能语音（NLS）</option>
                    <option value="aws_polly">AWS Polly</option>
                    <option value="openai_http">OpenAI / DeepSeek / 自定义 HTTP TTS</option>
                  </select>
                </div>

                {ttsConfig.provider !== 'system' && ttsConfig.provider !== 'edge_neural' && (
                  <div className="space-y-3 p-4 rounded-xl bg-[var(--bg)] border border-[var(--border)]">
                    {(ttsConfig.provider === 'azure' || ttsConfig.provider === 'aws_polly') && (
                      <div>
                        <label className="block text-[var(--muted)] mb-1">Region</label>
                        <input
                          value={ttsConfig.region || ''}
                          onChange={(e) => updateTts({ region: e.target.value })}
                          placeholder={ttsConfig.provider === 'azure' ? 'eastasia / eastus' : 'us-east-1'}
                          className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--surface)]"
                        />
                      </div>
                    )}
                    {(ttsConfig.provider === 'volcengine' || ttsConfig.provider === 'aliyun') && (
                      <div>
                        <label className="block text-[var(--muted)] mb-1">AppID / AppKey</label>
                        <input
                          value={ttsConfig.appId || ''}
                          onChange={(e) => updateTts({ appId: e.target.value })}
                          placeholder="AppID / AppKey"
                          className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--surface)]"
                        />
                      </div>
                    )}
                    {ttsConfig.provider === 'openai_http' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[var(--muted)] mb-1">Endpoint URL</label>
                          <input
                            value={ttsConfig.endpoint || ''}
                            onChange={(e) => updateTts({ endpoint: e.target.value })}
                            placeholder="https://api.openai.com/v1/audio/speech"
                            className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--surface)]"
                          />
                        </div>
                        <div>
                          <label className="block text-[var(--muted)] mb-1">Model</label>
                          <input
                            value={ttsConfig.model || ''}
                            onChange={(e) => updateTts({ model: e.target.value })}
                            placeholder="tts-1"
                            className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--surface)]"
                          />
                        </div>
                      </div>
                    )}
                    <div>
                      <label className="block text-[var(--muted)] mb-1">API Key / Access Token</label>
                      <input
                        type="password"
                        value={ttsConfig.apiKey}
                        onChange={(e) => updateTts({ apiKey: e.target.value })}
                        placeholder="Key / Token"
                        className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--surface)]"
                      />
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-[var(--muted)]">{lang === 'zh' ? '内置预置音色库（点击试听）' : 'Built-in Voice Presets'}</label>
                    <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={ttsConfig.multiRoleEnabled}
                        onChange={(e) => updateTts({ multiRoleEnabled: e.target.checked })}
                      />
                      {lang === 'zh' ? '开启多角色分声朗读' : 'Multi-Role Dialogue'}
                    </label>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {VOICE_PRESETS.map((vp) => {
                      const active = ttsConfig.defaultVoiceId === vp.id;
                      return (
                        <div
                          key={vp.id}
                          onClick={() => updateTts({ defaultVoiceId: vp.id })}
                          className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 cursor-pointer ${
                            active ? 'border-[var(--brand)] bg-[var(--brand)]/10' : 'border-[var(--border)] bg-[var(--bg)]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="font-medium text-xs truncate">{lang === 'zh' ? vp.label : vp.labelEn}</div>
                            <div className="text-[10px] text-[var(--muted)] truncate">{vp.azureVoice}</div>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              stopAllTtsPlayback();
                              playTtsSegment(
                                vp.lang.startsWith('en')
                                  ? 'Hello, welcome to Reeden audiobook reader.'
                                  : `你好，我是${vp.label.split('·')[0].trim()}，很高兴为你朗读这本小说。`,
                                vp,
                                ttsConfig,
                                1.0,
                                window.speechSynthesis?.getVoices() || []
                              );
                            }}
                            className="px-2.5 py-1 rounded-full text-[11px] bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--brand)] shrink-0 cursor-pointer"
                          >
                            {lang === 'zh' ? '试听' : 'Test'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {tab === 'ai' && (
              <div className="space-y-4">
                <p className="text-[var(--muted)]">
                  {lang === 'zh'
                    ? '配置第三方 OpenAI 兼容或原生 Claude API 密钥，即可在阅读器中使用 AI 问答、章节无剧透总结、人物图谱、划词翻译与双语对照。'
                    : 'Bring your own OpenAI-compatible or native Claude API key for in-reader Q&A, spoiler-free summaries, character graphs, and translation.'}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { name: 'OpenAI', provider: 'openai' as const, baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
                    { name: 'Claude', provider: 'claude' as const, baseUrl: 'https://api.anthropic.com', model: 'claude-3-5-sonnet-latest' },
                    { name: 'DeepSeek', provider: 'openai' as const, baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
                    { name: 'Gemini', provider: 'openai' as const, baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', model: 'gemini-2.5-flash' },
                    { name: 'Kimi', provider: 'openai' as const, baseUrl: 'https://api.moonshot.cn/v1', model: 'moonshot-v1-8k' },
                    { name: 'Ollama', provider: 'openai' as const, baseUrl: 'http://127.0.0.1:11434/v1', model: 'qwen2.5:7b' },
                  ].map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() =>
                        onUpdateAppSettings({
                          ai: { ...appSettings.ai, provider: preset.provider, baseUrl: preset.baseUrl, model: preset.model },
                        })
                      }
                      className="px-2.5 py-1 rounded-full border border-[var(--border)] bg-[var(--bg)] hover:border-[var(--brand)] text-[11px] cursor-pointer"
                    >
                      {preset.name}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[var(--muted)] mb-1">Protocol</label>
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
                      className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg)]"
                    >
                      <option value="openai">OpenAI Compatible (GPT / DeepSeek / Ollama)</option>
                      <option value="claude">Native Claude (Anthropic)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[var(--muted)] mb-1">Model</label>
                    <input
                      value={appSettings.ai.model}
                      onChange={(e) => onUpdateAppSettings({ ai: { ...appSettings.ai, model: e.target.value } })}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg)]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[var(--muted)] mb-1">Base URL</label>
                  <input
                    value={appSettings.ai.baseUrl}
                    onChange={(e) => onUpdateAppSettings({ ai: { ...appSettings.ai, baseUrl: e.target.value } })}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg)]"
                  />
                </div>
                <div>
                  <label className="block text-[var(--muted)] mb-1">API Key</label>
                  <input
                    type="password"
                    placeholder="sk-..."
                    value={appSettings.ai.apiKey}
                    onChange={(e) => onUpdateAppSettings({ ai: { ...appSettings.ai, apiKey: e.target.value } })}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg)]"
                  />
                </div>
              </div>
            )}

            {tab === 'mcp' && (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-[var(--bg)] border border-[var(--border)] flex items-center justify-between">
                  <div>
                    <div className="font-semibold">Streamable HTTP MCP Server</div>
                    <div className="text-[var(--muted)] mt-0.5 font-mono">{mcpEndpoint}</div>
                  </div>
                  <button
                    onClick={handleToggleMcp}
                    className={`px-4 py-2 rounded-lg font-semibold cursor-pointer ${
                      mcpRunning ? 'bg-red-500/15 text-red-600' : 'bg-[var(--active-pill)] text-[var(--active-pill-fg)]'
                    }`}
                  >
                    {mcpRunning ? 'Stop Server' : 'Start Server'}
                  </button>
                </div>
                <div className="space-y-1.5">
                  <div className="font-semibold">Exposed Tools</div>
                  <ul className="list-disc pl-5 text-[var(--muted)] space-y-1">
                    <li><code>list_books</code> — Query local shelf, status, progress, tags</li>
                    <li><code>search_library</code> — Search books & annotations by keyword</li>
                    <li><code>get_book_notes</code> — Retrieve highlights and notes</li>
                    <li><code>get_reading_stats</code> — Export reading analytics & sessions</li>
                  </ul>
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

            {tab === 'opds' && (
              <div className="space-y-4">
                <div className="flex gap-2">
                  <input
                    value={opdsUrl}
                    onChange={(e) => setOpdsUrl(e.target.value)}
                    placeholder="https://standardebooks.org/feeds/opds"
                    className="flex-1 px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg)]"
                  />
                  <button
                    onClick={() => handleFetchOpds(opdsUrl)}
                    disabled={opdsLoading}
                    className="px-4 py-2 rounded-lg bg-[var(--active-pill)] text-[var(--active-pill-fg)] font-semibold cursor-pointer"
                  >
                    {opdsLoading ? 'Loading...' : 'Browse'}
                  </button>
                </div>
                <div className="flex gap-2 flex-wrap">
                  {appSettings.opdsCatalogs.map((cat) => (
                    <button
                      key={cat.id}
                      onClick={() => {
                        setOpdsUrl(cat.url);
                        handleFetchOpds(cat.url);
                      }}
                      className="px-2.5 py-1 rounded-full bg-[var(--secondary)] hover:opacity-80 cursor-pointer"
                    >
                      {cat.name}
                    </button>
                  ))}
                </div>
                {opdsError && <div className="text-red-500">{opdsError}</div>}
                <div className="space-y-2">
                  {opdsEntries.map((e, i) => (
                    <div
                      key={i}
                      className="p-3 rounded-xl bg-[var(--bg)] border border-[var(--border)] flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold truncate">{e.title}</div>
                        {e.author && <div className="text-[var(--muted)] truncate">{e.author}</div>}
                      </div>
                      <div className="flex gap-2 shrink-0">
                        {e.navUrl && (
                          <button
                            onClick={() => {
                              setOpdsUrl(e.navUrl!);
                              handleFetchOpds(e.navUrl!);
                            }}
                            className="px-2.5 py-1 rounded-lg border border-[var(--border)] cursor-pointer"
                          >
                            Open
                          </button>
                        )}
                        {e.downloadUrl && (
                          <button
                            onClick={() => onDownloadOpdsBook(e.downloadUrl!, e.title)}
                            className="px-2.5 py-1 rounded-lg bg-[var(--brand)] text-white inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Download size={12} /> Import
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
