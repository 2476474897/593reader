import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Headphones,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Square,
  Trash2,
  Users,
  Volume2,
} from 'lucide-react';
import '../src/index.css';
import { AIConfig, BookCharacterVoice, ChapterItem, TtsEngineConfig } from '../src/types';
import {
  analyzeBookCharacters,
  cancelPendingTtsSynthesis,
  getVoicePreset,
  isNeuralModelReady,
  MOOD_LABELS,
  playPreparedTtsBlob,
  prepareTtsSegmentAudio,
  prewarmTtsModelsForSegments,
  ROLE_TYPE_LABELS,
  roleTypeToDefaultPreset,
  segmentChapterForMultiRole,
  SentenceMood,
  setTtsTelemetryListener,
  speakWithSystemMandarinFallback,
  stopAllTtsPlayback,
  TtsSegment,
  TtsTelemetryEvent,
  unlockAudioOnUserGesture,
  VOICE_PRESETS,
  playTtsSegment,
} from '../src/utils/ttsEngine';

const CHAPTER_101_TEXT = `第一百零一章
查完房，回到自己值班室，范树林医生背靠椅子伸了个大大的懒腰。

“啊~困死了。”

昨晚同学聚会，散场后又和曾经俩关系最好的同学单独开了个小场，本想小唠一下就各自回家，谁知其中一个忽然眼眶红了说起自己的情感不顺，自己和另一人就只能一边倾听一边帮着分析。

仨人聊到天快亮，弄得他现在值夜班很没精神。

范树林拉出办公桌最下层抽屉，揭开上面覆着的报纸，取出一本封面暴露的杂志。

看着看着，

嗯，

精神了。

“哆哆哆！”

敲门声响起。

“来了！”

范树林打开门，瞅见来人后就是一愣，然后他几乎是习惯性地移动视线，看向来人背后，果然，背着一个。

天杀的，这里只是医务室啊，不是市人民医院也不是省院。

“范哥，还是你值夜班啊，看来你的领导很重视培养你。”

“送去大医院，这里是校医务室！”

“别介啊，范哥你妙手回春、当世华佗，有个头疼脑热的，咱就肯定奔你来了。”

“你哪次送来的是头疼脑热？”

“他头被磕了，还发着烧呢。”

“治出了事，我负不了这个责任。”

“我范哥真是谦虚，虚怀若谷。”

范树林叹了口气，他知道自己拗不过眼前这家伙，毕竟前两次他都失败了，这次，他都有些懒得挣扎了。

“去隔壁。”

“要嘚。”

林书友被谭文彬放手术台上，范树林开始做伤口处理。

第一次他很惶恐，第二次他很忐忑，第三次也就是当下，他居然发现自己还挺平静。

主要是这家伙送来的俩人，都挺能扛的，那么重的伤，处理之后第二天就能明显回过气，三天后就能自己下地。

范树林：“咱们学校现在有几个帮派？”

谭文彬：“哟，这可不少呢，要不然哪能这么频繁地火拼。”

“那你们帮不行啊，老是有人受这么重的伤，动不动就送到医务室，别的帮就没人送来过。”

“因为它们没就医的必要了。”

“那还是你们帮狠啊。”

“那是，每次我们帮主带我们出征，都是奔着灭户口本去的。”

范树林笑了起来，他觉得自己开了一个很有趣的玩笑。

谭文彬也跟着笑了笑。

处理完伤口，谭文彬将林书友推入病房。

范树林过来挂点滴时，谭文彬拿出钱，放入范树林的白大褂，然后轻轻拍了拍。

“辛苦了，范哥。”

“有事，没事叫我。”

年轻的小医生每次收红包时，都会感到不安和局促，有些语无伦次。

等医生离开后，谭文彬仔细观察了一下林书友的状态，见其面色已呈现出红润，就放下心来靠在陪护椅上，闭上眼开始睡觉。

他做了一个梦，梦里自己站在河边，不断捡起石头打水漂，河边石头太多，丢不完，根本就丢不完。

也不知道丢了多久，谭文彬醒来了，扫了一眼病房墙壁上的挂钟，上午九点，自己其实也没睡多久。

床头柜上放着豆浆油条，有些冷了，但还能吃。

谭文彬知道这是范医生下班前送来的。

后头还放着一小袋枣，应该是他自个儿放值班室里的零食。

刚吃完早餐，谭文彬就看见林书友醒了，正侧过头来看着自己。

“对不起，我……”

“想尿尿了？”

谭文彬弯下腰，将床底下的痰盂拿了出来。

“不是，我是……”

“你这次伤得更重，恢复得却比上次还要快。”

林书友听到这话，忽然像是想到了什么，伸手去掀自己的病号服，同时尽力抬起自己的头往下看。

“哎哎哎，你等等，我给你把上。”

谭文彬再次端起痰盂。

“怎么可能，这脸谱，为什么完整了？”

谭文彬眉毛一挑，马上抓住了关键：“这脸谱是你自己弄破的？”

“嗯。”

“你干嘛要这么做？”

“我报了金陵的大学，就是想离家远一点。”

“和家里闹矛盾了？”

“也不算吧，只是和我师父有些意见不合，我爷爷还站我师父。”

“以前怎么没听你说过？”

“又不是断绝关系，寒假还是要回家的，就觉得没必要说。”

“哦。”

谭文彬拿起一颗枣，咬了一口，还挺甜。

“他们总觉得我长不大，想管我。

离家上大学时，我还特意当着师父和爷爷的面，把这脸谱给破了，放出话，我成年了，不用他们继续看管我了。

没想到这次还是得靠家里。”

谭文彬语重心长道：“就你这脑子，还是由家里人管管好，要不然到外面，容易被人卖了还帮人数钱。”

“彬彬哥，还是你对我好。”

“乖，吃枣。”

“彬彬哥，昨晚我昏迷了后，好像听到你在为我哭泣。”

“嗯，我当时以为你死了，在给你号丧呢。”

“抱歉，让哥你伤心了。”

“伤心个屁，我就走个流程，你死了也就死了呗，多大点事。”

“哥，你说得对，为正道事业而死，死而无憾，是荣耀，你该为我高兴。”

“不至于不至于，那就有些变态了。”

“哥，下次再有这样的事，我们再一起，和你们一起除魔卫道，真好。”

“我记得你就算起乩了，也是能保留部分记忆和意识的吧？”

谭文彬可还记得上次学校操场上，他对自己的蛋下留情。

“不完整，但能记得一些，像迷迷糊糊做梦一样。”

“那你记得我拿针插你么？”

“记得，哥，你太厉害了，这招真有用！”

“额……”

“当时要是放童子大人离开了，那还怎么追那个余婆婆？对这种操弄人伦亲情的邪祟，就该不惜一切代价，把她弄死！

对了，哥，这种符针，你那里还有没有？”

“你想干嘛？”

“我知道这种符很珍贵，但我真想要一点，带回去给我师父和爷爷他们用。”

“阿友，你真的太孝顺了。”

“三根问路香燃尽后，我们就维系不了扶乩状态了，大人们也要走了。

有这种符针的话，相当于又多了一轮，能继续做很多事情，这对我们官将首来说，太重要了！”

“我明白了，但这个副作用很大，很容易把自己玩废。”

林书友诧异道：“什么东西没副作用，它既然有效果，那有副作用不是应该的么？”

“其实，是有些循序渐进，副作用没那么大的方式的。”

谭文彬记得小远哥那里原本准备了一整套的，但当时小远哥不在，自己能使的，就只有最粗糙简单的这一种方法。

“真的？”林书友激动地再次从床上坐起，因此牵扯到伤口，嘴角疼得一阵抽搐，“真的有么。”

“有的。”

“哥，你能不能教我？”

“你这也太抬举哥了。”

“是小远哥会？我……我以为小远哥会的，哥你也会的。”

“你这也太侮辱我小远哥了。”

“哥，你说我需要怎么做，才能让小远哥把那些方法教给我？”

“你只需站着别动，我远子哥自会帮你体验。”

“那怎么好意思！”

“客气了，应该的，应该的。”

“哥，你和小远哥，对我真的太好了，这么珍贵的东西，说教我就教我。”

“是你自个儿拿命换的。”

“是啊，这些东西，都是珍贵到值得拿命来换的啊。”

“喂，我指的是，会用在你身上。”

“不仅愿意教我，还愿意帮我亲身体验、演示？”

谭文彬终于忍不住了，站起身，伸手摸了摸林书友的额头，嘀咕道：

“已经退烧了呀，难道是脑子昨天磕坏了？”

谭文彬觉得，林书友有些在说胡话的感觉，不是不好交流，而是好交流到有些不真实。

自家远子哥把他当工具人，结果他自己居然写了篇《工具人的自我修养》，贴在寝室门口开始背诵。

其实，这是因为谭文彬入行时间比较短，而且他自入行时起，就有李追远不时给他丢一些书看。

他现在寝室书桌上还放着的《江湖志怪录》和《正道伏魔录》，随便往外一丢，那都是能引起同行眼睛发红拼了命疯抢的宝物。

简而言之，谭文彬其实是有些“何不食肉糜”了。

对传承年代并不是特别久远的宗门家族来说，想要将本门已有的传承继承下来就已很是不易，而想要将传承进一步研究、拓展、发散，那更是难上加难。

这不仅需要本门一代代人丁兴旺、时间沉淀，更需要门里忽然蹦出个天才，以极短的时间完全掌握现有传承后，将传承体系进一步拔高，打开上限。

这种天才，真的太稀有了。

看看阴家就知道了，一个自东汉起就传承至今的家族，两千年，也就出了一个阴长生。

换个角度来说，就是阴长生一个人的贡献，就让后世子孙啃了两千年的老本。

柳玉梅在见识到李追远的这种天赋后，不惜打破一切规矩，让李追远秦柳两家一肩挑。

就是因为这价值实在是太大了，哪怕是龙王家，也无法拒绝传承中出现一位阴长生的强大诱惑。

李追远本人也是入行时，就拥有了李三江家地下室的藏书。

入行一年后，就直接进了秦柳两家的门。

他自己也没察觉到，自己只是为了让工具人更好发挥，从而临时琢磨出的这些方法，对于人家而言，意味着什么。

在人家眼里，那真的是值得拿命去换的东西。

相当于一个新兴乡镇企业，其所生产出的产品，能被送到国家级实验室去进行分析、检验与升级，指引出未来新的发展方向。

这已经不是愿意为此付出多少代价的问题了，而是正常情况下，根本就不可能发生的事。

林书友也就恰好赶上了，李追远这边润生不在的这个空档期。`;

const TEST_CHAPTERS: ChapterItem[] = [
  {
    id: 'ch_101',
    title: '第一百零一章',
    contentHtml: CHAPTER_101_TEXT.split(/\n+/)
      .filter((l) => l.trim())
      .map((l) => `<p>${l.trim()}</p>`)
      .join('\n'),
    plainText: CHAPTER_101_TEXT,
  },
];

const DEFAULT_AI_CONFIG: AIConfig = {
  provider: 'openai',
  baseUrl: '',
  apiKey: '',
  model: '',
  temperature: 0.3,
};

const DEFAULT_TTS_CONFIG: TtsEngineConfig = {
  provider: 'offline_neural',
  apiKey: '',
  defaultVoiceId: 'narrator_warm',
  multiRoleEnabled: true,
};

const MOOD_COLORS: Record<SentenceMood, string> = {
  angry: '#DC2626',
  urgent: '#EA580C',
  excited: '#D97706',
  happy: '#16A34A',
  question: '#2563EB',
  sad: '#6366F1',
  tender: '#DB2777',
  whisper: '#7C3AED',
  tense: '#0F766E',
  cold: '#475569',
  neutral: '#78716C',
};

interface TestLogEntry {
  ts: number;
  event: string;
  [key: string]: any;
}

function formatShortTime(ts: number): string {
  const d = new Date(ts);
  const pad = (n: number, len = 2) => String(n).padStart(len, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${pad(d.getMilliseconds(), 3)}`;
}

function isStallEntry(e: TestLogEntry): boolean {
  return (
    Boolean(e.isStall) ||
    (typeof e.gapMs === 'number' && e.gapMs > 300) ||
    (typeof e.waitMs === 'number' && e.waitMs > 300)
  );
}

function formatLogSummary(e: TestLogEntry): string {
  const parts: string[] = [];
  for (const [k, v] of Object.entries(e)) {
    if (k === 'ts' || k === 'event' || v === undefined || v === null || v === '') continue;
    parts.push(`${k}=${typeof v === 'string' ? v.slice(0, 36) : v}`);
  }
  return parts.join(' ');
}

function inferRoleTypeFromName(name: string): BookCharacterVoice['roleType'] {
  if (/奶|婆|太婆|老妪|老太/.test(name)) return 'elder_female';
  if (/爷|太爷|老汉|老头|老者|老丈/.test(name)) return 'elder_male';
  if (/婶|大娘|嫂|夫人|太太|姨|妈|妇女/.test(name)) return 'woman';
  if (/姐|玉梅/.test(name)) return 'mature_female';
  if (/妹|丫头|姑娘|萝莉|小姐/.test(name)) return 'loli';
  if (/小宝|娃娃|童/.test(name)) return 'child';
  if (/大叔|掌门|宗主|将军|老爷|村长|道长|师父|师傅/.test(name)) return 'deep_male';
  if (/少爷|公子|师弟|小哥|追远/.test(name)) return 'boy';
  return 'male';
}

function TtsTestApp() {
  const [charVoices, setCharVoices] = useState<BookCharacterVoice[]>([]);
  const [multiRoleEnabled, setMultiRoleEnabled] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [newCharName, setNewCharName] = useState('');
  const [testingCharName, setTestingCharName] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'debug' | 'clean'>('debug');

  const [ttsPlaying, setTtsPlaying] = useState(false);
  const [ttsPaused, setTtsPaused] = useState(false);
  const [activeSegIdx, setActiveSegIdx] = useState<number | null>(null);
  const [ttsRate, setTtsRate] = useState(1.0);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [currentSpeakerLabel, setCurrentSpeakerLabel] = useState('准备就绪');
  const [currentMood, setCurrentMood] = useState<SentenceMood>('neutral');
  const [statusHint, setStatusHint] = useState('');

  // Telemetry metrics & auto file logging
  const [modelReady, setModelReady] = useState(isNeuralModelReady());
  const [lastSynthMs, setLastSynthMs] = useState<number | null>(null);
  const [lastGapMs, setLastGapMs] = useState<number | null>(null);
  const [prefetchReadyCount, setPrefetchReadyCount] = useState(0);
  const [logSessionFile, setLogSessionFile] = useState('latest');
  const [logCount, setLogCount] = useState(0);
  const [stallCount, setStallCount] = useState(0);
  const [recentLogs, setRecentLogs] = useState<TestLogEntry[]>([]);

  const ttsAbortRef = useRef(false);
  const ttsSessionIdRef = useRef(0);
  const ttsRateRef = useRef(ttsRate);
  const segElRefs = useRef<Array<HTMLDivElement | null>>([]);
  const lastAudioEndedAtRef = useRef<number | null>(null);
  const logSessionFileRef = useRef('latest');
  const pendingLogsRef = useRef<TestLogEntry[]>([]);
  const allLogsRef = useRef<TestLogEntry[]>([]);
  const flushTimerRef = useRef<number | null>(null);
  const didInitSessionRef = useRef(false);

  const flushLogsNow = (useBeacon = false) => {
    if (flushTimerRef.current !== null) {
      window.clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
    if (pendingLogsRef.current.length === 0) return;
    const batch = pendingLogsRef.current.splice(0, pendingLogsRef.current.length);
    const payload = JSON.stringify({ file: logSessionFileRef.current, entries: batch });
    if (useBeacon && typeof navigator !== 'undefined' && navigator.sendBeacon) {
      navigator.sendBeacon('/__tts-log', new Blob([payload], { type: 'text/plain' }));
      return;
    }
    void fetch('/__tts-log', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
    }).catch(() => {});
  };

  const pushLog = (event: string, data?: Record<string, any>) => {
    const entry: TestLogEntry = { ts: Date.now(), event, ...data };
    allLogsRef.current.push(entry);
    pendingLogsRef.current.push(entry);
    setLogCount(allLogsRef.current.length);
    if (isStallEntry(entry)) {
      setStallCount((c) => c + 1);
    }
    setRecentLogs((prev) => [...prev.slice(-29), entry]);
    if (flushTimerRef.current === null) {
      flushTimerRef.current = window.setTimeout(() => flushLogsNow(false), 300);
    }
  };

  const resetLogSession = async () => {
    if (flushTimerRef.current !== null) {
      window.clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
    pendingLogsRef.current = [];
    allLogsRef.current = [];
    setLogCount(0);
    setStallCount(0);
    setRecentLogs([]);
    try {
      const res = await fetch('/__tts-log/reset', { method: 'POST' });
      if (res.ok) {
        const json = await res.json();
        if (json?.sessionFile) {
          logSessionFileRef.current = json.sessionFile;
          setLogSessionFile(json.sessionFile);
        }
      }
    } catch {
      // ignore reset failure
    }
    pushLog('log_session_ready', { sessionFile: logSessionFileRef.current });
  };

  const downloadJsonlLogs = () => {
    const lines = allLogsRef.current.map((e) => JSON.stringify(e)).join('\n');
    const blob = new Blob([lines], { type: 'application/x-ndjson' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${logSessionFileRef.current || 'tts-test'}.jsonl`;
    a.click();
    URL.revokeObjectURL(url);
  };

  useEffect(() => {
    ttsRateRef.current = ttsRate;
  }, [ttsRate]);

  useEffect(() => {
    const loadVoices = () => setVoices(window.speechSynthesis?.getVoices() || []);
    loadVoices();
    window.speechSynthesis?.addEventListener?.('voiceschanged', loadVoices);
    return () => window.speechSynthesis?.removeEventListener?.('voiceschanged', loadVoices);
  }, []);

  const runCharacterAnalysis = async () => {
    setAnalyzing(true);
    try {
      const res = await analyzeBookCharacters(TEST_CHAPTERS, DEFAULT_AI_CONFIG);
      setCharVoices(res.characters);
    } finally {
      setAnalyzing(false);
    }
  };

  useEffect(() => {
    if (!didInitSessionRef.current) {
      didInitSessionRef.current = true;
      void resetLogSession();
      void runCharacterAnalysis();
    }
    setTtsTelemetryListener((ev: TtsTelemetryEvent) => {
      pushLog(ev.event, ev);
    });
    const onPageHide = () => flushLogsNow(true);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      setTtsTelemetryListener(null);
      flushLogsNow(true);
      stopAllTtsPlayback();
    };
  }, []);

  const segments = useMemo<TtsSegment[]>(() => {
    return segmentChapterForMultiRole(
      CHAPTER_101_TEXT,
      charVoices,
      'narrator_warm',
      multiRoleEnabled && charVoices.length > 1
    );
  }, [charVoices, multiRoleEnabled]);

  const ttsConfig = useMemo<TtsEngineConfig>(
    () => ({ ...DEFAULT_TTS_CONFIG, multiRoleEnabled }),
    [multiRoleEnabled]
  );

  // Periodically reflect neural model readiness while loading
  useEffect(() => {
    const id = window.setInterval(() => {
      setModelReady(isNeuralModelReady());
    }, 350);
    return () => window.clearInterval(id);
  }, []);

  // Silent prewarm & pre-synthesize first 3 clauses on load / character change
  useEffect(() => {
    if (ttsPlaying || segments.length === 0) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        await prewarmTtsModelsForSegments(segments);
        setModelReady(isNeuralModelReady());
        if (cancelled || !isNeuralModelReady()) return;

        const baseIdx = activeSegIdx ?? 0;
        for (let offset = 0; offset < 3; offset++) {
          if (cancelled) break;
          const seg = segments[baseIdx + offset];
          if (!seg) continue;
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
    }, 450);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [segments, ttsPlaying, ttsConfig]);

  // Smooth scroll active segment into center
  useEffect(() => {
    if (activeSegIdx === null) return;
    const el = segElRefs.current[activeSegIdx];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
    }
  }, [activeSegIdx]);

  const runPlaybackFrom = async (startIdx: number) => {
    ttsSessionIdRef.current += 1;
    const sessionId = ttsSessionIdRef.current;
    ttsAbortRef.current = true;
    stopAllTtsPlayback();
    unlockAudioOnUserGesture();
    await new Promise((r) => window.setTimeout(r, 25));
    if (sessionId !== ttsSessionIdRef.current) return;

    ttsAbortRef.current = false;
    setTtsPlaying(true);
    setTtsPaused(false);
    lastAudioEndedAtRef.current = null;
    pushLog('playback_session_start', {
      startIdx,
      totalSegments: segments.length,
      rate: ttsRateRef.current,
      multiRole: multiRoleEnabled,
      modelReady: isNeuralModelReady(),
    });

    const prefetchMap = new Map<number, Promise<Blob | null>>();
    const readySet = new Set<number>();
    let scheduledRate = ttsRateRef.current;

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
      pushLog('prefetch_schedule', {
        segIdx: idx,
        priority,
        chars: seg.text.length,
        speaker: seg.speaker,
      });
      const p = prepareTtsSegmentAudio(
        seg.text,
        preset,
        ttsConfig,
        ttsRateRef.current,
        seg.speaker !== '旁白' || Boolean(seg.contextCue),
        priority,
        seg.contextCue,
        seg.prevMood
      )
        .then((blob) => {
          readySet.add(idx);
          if (sessionId === ttsSessionIdRef.current) {
            setPrefetchReadyCount(readySet.size);
          }
          return blob;
        })
        .catch(() => null);
      prefetchMap.set(idx, p);
    };

    try {
      for (let i = Math.max(0, startIdx); i < segments.length; i++) {
        if (ttsAbortRef.current || sessionId !== ttsSessionIdRef.current) break;
        const seg = segments[i];
        if (!seg.text.trim()) continue;

        if (scheduledRate !== ttsRateRef.current) {
          cancelPendingTtsSynthesis();
          prefetchMap.clear();
          readySet.clear();
          setPrefetchReadyCount(0);
          scheduledRate = ttsRateRef.current;
        }

        const preset = getVoicePreset(seg.voicePresetId);
        setActiveSegIdx(i);
        setCurrentSpeakerLabel(`${seg.speaker} · ${preset.label.split('·')[0].trim()}`);
        setCurrentMood(seg.mood || 'neutral');

        // 8-segment FIFO background prefetch window
        schedulePrefetch(i, 'high');
        for (let ahead = 1; ahead <= 8; ahead++) {
          schedulePrefetch(i + ahead, 'low');
        }
        setPrefetchReadyCount(Array.from(readySet).filter((k) => k > i && k <= i + 8).length);

        const waitStart = performance.now();
        pushLog('segment_wait_start', {
          segIdx: i,
          speaker: seg.speaker,
          mood: seg.mood || 'neutral',
          chars: seg.text.length,
          textPreview: seg.text.slice(0, 20),
        });
        const hintTimer = window.setTimeout(() => {
          if (sessionId === ttsSessionIdRef.current && !ttsAbortRef.current) {
            setStatusHint(!isNeuralModelReady() ? '加载语音模型...' : '合成中...');
          }
        }, 220);

        const blob = await prefetchMap.get(i)!;
        window.clearTimeout(hintTimer);
        prefetchMap.delete(i);
        readySet.delete(i);
        setModelReady(isNeuralModelReady());

        const synthWaitMs = Math.round(performance.now() - waitStart);
        const gapMs =
          lastAudioEndedAtRef.current !== null ? Math.round(performance.now() - lastAudioEndedAtRef.current) : null;
        const readyAfter = Array.from(readySet).filter((k) => k > i && k <= i + 8).length;
        if (sessionId === ttsSessionIdRef.current) {
          setLastSynthMs(synthWaitMs);
          if (gapMs !== null) setLastGapMs(gapMs);
          setPrefetchReadyCount(readyAfter);
          setStatusHint('');
        }
        pushLog('segment_ready', {
          segIdx: i,
          speaker: seg.speaker,
          mood: seg.mood || 'neutral',
          chars: seg.text.length,
          waitMs: synthWaitMs,
          gapMs,
          prefetchReadyCount: readyAfter,
          blobBytes: blob ? blob.size : 0,
          isStall: (gapMs ?? 0) > 300 || synthWaitMs > 300,
        });
        if (ttsAbortRef.current || sessionId !== ttsSessionIdRef.current) break;

        const playStartedAt = performance.now();
        if (blob && blob.size > 44) {
          await playPreparedTtsBlob(blob);
        } else if (blob === null) {
          await speakWithSystemMandarinFallback(seg.text, preset, ttsRateRef.current, voices);
        }
        const playMs = Math.round(performance.now() - playStartedAt);
        pushLog('segment_play_done', { segIdx: i, playMs });
        lastAudioEndedAtRef.current = performance.now();
      }

      if (!ttsAbortRef.current && sessionId === ttsSessionIdRef.current) {
        setTtsPlaying(false);
        setTtsPaused(false);
        setCurrentSpeakerLabel('朗读已完成');
        setCurrentMood('neutral');
        setActiveSegIdx(null);
      }
    } finally {
      prefetchMap.clear();
      if (sessionId === ttsSessionIdRef.current) {
        setStatusHint('');
        setPrefetchReadyCount(0);
      }
    }
  };

  const pausePlayback = () => {
    ttsSessionIdRef.current += 1;
    ttsAbortRef.current = true;
    stopAllTtsPlayback();
    setTtsPlaying(false);
    setTtsPaused(true);
    setStatusHint('');
    pushLog('playback_pause', { activeSegIdx });
    flushLogsNow(false);
  };

  const stopPlayback = () => {
    ttsSessionIdRef.current += 1;
    ttsAbortRef.current = true;
    stopAllTtsPlayback();
    setTtsPlaying(false);
    setTtsPaused(false);
    setActiveSegIdx(null);
    setCurrentSpeakerLabel('已停止');
    setCurrentMood('neutral');
    setStatusHint('');
    pushLog('playback_stop', { activeSegIdx });
    flushLogsNow(false);
  };

  const handleTogglePlay = () => {
    if (ttsPlaying) {
      pausePlayback();
      return;
    }
    void runPlaybackFrom(activeSegIdx ?? 0);
  };

  const handleUpdateCharVoice = (name: string, voicePresetId: string) => {
    setCharVoices((prev) => prev.map((c) => (c.name === name ? { ...c, voicePresetId } : c)));
  };

  const handleRemoveChar = (name: string) => {
    setCharVoices((prev) => prev.filter((c) => c.name !== name));
  };

  const handleAddChar = () => {
    const clean = newCharName.trim();
    if (!clean) return;
    if (charVoices.some((c) => c.name === clean)) {
      setNewCharName('');
      return;
    }
    const roleType = inferRoleTypeFromName(clean);
    setCharVoices((prev) => [
      ...prev,
      { name: clean, roleType, voicePresetId: roleTypeToDefaultPreset(roleType), mentions: 1 },
    ]);
    setNewCharName('');
  };

  const handleTestChar = async (ch: BookCharacterVoice) => {
    stopAllTtsPlayback();
    unlockAudioOnUserGesture();
    setTestingCharName(ch.name);
    pushLog('char_test', { name: ch.name, presetId: ch.voicePresetId });
    try {
      const vp = getVoicePreset(ch.voicePresetId);
      await playTtsSegment(`你好，我是${ch.name}，很高兴为你朗读。`, vp, ttsConfig, ttsRate, voices);
    } finally {
      setTestingCharName(null);
    }
  };

  return (
    <div className="h-full flex flex-col overflow-hidden bg-[#F5EFE6] text-[#2C241E]">
      {/* Header */}
      <header className="shrink-0 z-30 border-b border-[#D8CBB8] bg-[#FAF6EE]/95 backdrop-blur px-4 md:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="w-9 h-9 rounded-xl bg-[#B14530] text-white flex items-center justify-center shadow-xs">
            <Headphones size={18} />
          </span>
          <div>
            <h1 className="text-base font-bold tracking-tight">593Reader 听书引擎在线测试台</h1>
            <p className="text-xs text-[#6B5D50]">
              直连项目真实 <code className="px-1 py-0.5 rounded bg-black/5">ttsEngine</code> + Web Worker 187音色离线神经网络 · 共切分 {segments.length} 个子句
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span
            className={`px-2.5 py-1 rounded-full font-medium flex items-center gap-1.5 ${
              modelReady ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
            }`}
          >
            <Activity size={12} />
            {modelReady ? '模型已就绪' : '后台预热模型中...'}
          </span>

          <div className="inline-flex rounded-lg border border-[#D8CBB8] overflow-hidden bg-white/70">
            <button
              onClick={() => setViewMode('debug')}
              className={`px-3 py-1.5 cursor-pointer font-medium ${
                viewMode === 'debug' ? 'bg-[#B14530] text-white' : 'hover:bg-black/5'
              }`}
            >
              调试视图（角色+情绪）
            </button>
            <button
              onClick={() => setViewMode('clean')}
              className={`px-3 py-1.5 cursor-pointer font-medium ${
                viewMode === 'clean' ? 'bg-[#B14530] text-white' : 'hover:bg-black/5'
              }`}
            >
              纯净阅读视图
            </button>
          </div>

          <button
            onClick={() => void runPlaybackFrom(activeSegIdx ?? 0)}
            className="px-3.5 py-1.5 rounded-lg bg-[#B14530] text-white font-semibold hover:opacity-90 cursor-pointer flex items-center gap-1.5"
          >
            <Play size={13} />
            从头 / 从当前句朗读
          </button>
        </div>
      </header>

      {/* Main Layout */}
      <div className="flex-1 min-h-0 max-w-7xl w-full mx-auto px-4 md:px-6 py-4 grid grid-cols-1 lg:grid-cols-12 gap-5 overflow-y-auto lg:overflow-hidden">
        {/* Left: Chapter Text + Click-to-Play Highlight (Independently Scrollable) */}
        <main className="lg:col-span-8 lg:h-full min-h-0 lg:overflow-y-auto bg-[#FAF6EE] border border-[#DFD3C2] rounded-2xl shadow-xs p-5 md:p-8">
          <div className="flex items-center justify-between border-b border-[#E7DDD0] pb-3 mb-4">
            <div>
              <h2 className="text-lg font-bold">第一百零一章（测试文本）</h2>
              <p className="text-xs text-[#7D6E60] mt-0.5">
                提示：点击正文中的任意一句话即可「从此听」，朗读时会自动高亮并跟随滚动。
              </p>
            </div>
            {activeSegIdx !== null && (
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[#B14530]/12 text-[#B14530]">
                第 {activeSegIdx + 1} / {segments.length} 句
              </span>
            )}
          </div>

          <div className="space-y-2.5">
            {segments.map((seg, idx) => {
              const isActive = activeSegIdx === idx;
              const mood = seg.mood || 'neutral';
              const preset = getVoicePreset(seg.voicePresetId);
              return (
                <div
                  key={`${idx}_${seg.text.slice(0, 8)}`}
                  ref={(el) => {
                    segElRefs.current[idx] = el;
                  }}
                  onClick={() => void runPlaybackFrom(idx)}
                  className={`group rounded-xl px-3.5 py-2.5 cursor-pointer transition-all border ${
                    isActive
                      ? 'bg-[#B14530]/16 border-[#B14530]/50 shadow-xs'
                      : 'border-transparent hover:bg-black/4 hover:border-[#E2D6C5]'
                  }`}
                >
                  {viewMode === 'debug' && (
                    <div className="flex flex-wrap items-center gap-1.5 mb-1 text-[11px]">
                      <span className="text-[#9A8B7A] font-mono">#{idx + 1}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full font-semibold ${
                          seg.speaker === '旁白'
                            ? 'bg-stone-200/80 text-stone-700'
                            : 'bg-[#B14530]/15 text-[#9B3622]'
                        }`}
                      >
                        {seg.speaker} · {preset.label.split('·')[0].trim()}
                      </span>
                      {mood !== 'neutral' && (
                        <span
                          className="px-2 py-0.5 rounded-full font-semibold text-white"
                          style={{ backgroundColor: MOOD_COLORS[mood] }}
                        >
                          {MOOD_LABELS[mood]}
                        </span>
                      )}
                      <span className="text-[#9A8B7A]">{seg.text.length}字</span>
                      {seg.contextCue && (
                        <span className="text-[10px] text-[#7D6E60] truncate max-w-xs" title={seg.contextCue}>
                          语境: {seg.contextCue}
                        </span>
                      )}
                      <span className="ml-auto opacity-0 group-hover:opacity-100 text-[#B14530] font-semibold flex items-center gap-1">
                        <Volume2 size={12} /> 从此听
                      </span>
                    </div>
                  )}
                  <p className="text-[17px] leading-[1.85] font-serif">{seg.text}</p>
                </div>
              );
            })}
          </div>
        </main>

        {/* Right: Fixed Character Allocation & Diagnostics Panel */}
        <aside className="lg:col-span-4 lg:h-full min-h-0 lg:overflow-y-auto space-y-4 pr-1">
          {/* Performance Telemetry Card */}
          <section className="bg-[#FAF6EE] border border-[#DFD3C2] rounded-2xl p-4 shadow-xs">
            <h3 className="text-sm font-bold flex items-center gap-2 mb-3">
              <Activity size={15} className="text-[#B14530]" />
              实时合成耗时监控
            </h3>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-white/75 border border-[#E7DDD0] p-2">
                <div className="text-[11px] text-[#7D6E60]">本句等待</div>
                <div className="text-sm font-bold tabular-nums mt-0.5">
                  {lastSynthMs !== null ? `${lastSynthMs} ms` : '--'}
                </div>
              </div>
              <div className="rounded-xl bg-white/75 border border-[#E7DDD0] p-2">
                <div className="text-[11px] text-[#7D6E60]">句间间隔</div>
                <div className="text-sm font-bold tabular-nums mt-0.5">
                  {lastGapMs !== null ? `${lastGapMs} ms` : '--'}
                </div>
              </div>
              <div className="rounded-xl bg-white/75 border border-[#E7DDD0] p-2">
                <div className="text-[11px] text-[#7D6E60]">预合成就绪</div>
                <div className="text-sm font-bold tabular-nums mt-0.5">{prefetchReadyCount} / 8</div>
              </div>
            </div>
          </section>

          {/* Auto File Logger Card */}
          <section className="bg-[#FAF6EE] border border-[#DFD3C2] rounded-2xl p-4 shadow-xs">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="min-w-0">
                <h3 className="text-sm font-bold flex items-center gap-1.5">
                  <FileText size={14} className="text-[#B14530]" />
                  运行日志 (testHtml/tts-test-log/)
                </h3>
                <div className="text-[10px] text-[#7D6E60] truncate">
                  {logSessionFile}.log · 共 {logCount} 条 · 卡顿 {stallCount} 次
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={() => void resetLogSession()}
                  className="px-2 py-1 rounded-lg border border-[#D8CBB8] bg-white text-[11px] hover:bg-black/5 cursor-pointer"
                  title="新建日志文件"
                >
                  新建日志
                </button>
                <button
                  onClick={downloadJsonlLogs}
                  className="p-1.5 rounded-lg border border-[#D8CBB8] bg-white hover:bg-black/5 cursor-pointer"
                  title="下载 JSONL"
                >
                  <Download size={12} />
                </button>
              </div>
            </div>

            <div className="rounded-xl bg-[#201C18] text-[#EDE5D8] p-2.5 max-h-44 overflow-y-auto font-mono text-[10px] leading-relaxed space-y-1">
              {recentLogs.length === 0 ? (
                <div className="opacity-50">等待事件写入...</div>
              ) : (
                recentLogs.map((entry, idx) => {
                  const stall = isStallEntry(entry);
                  return (
                    <div
                      key={`${entry.ts}_${idx}`}
                      className={`break-all ${stall ? 'text-rose-300 font-semibold' : 'text-[#DFD6C7]'}`}
                    >
                      [{formatShortTime(entry.ts)}] {stall ? '⚠️ ' : ''}[{entry.event}] {formatLogSummary(entry)}
                    </div>
                  );
                })
              )}
            </div>
          </section>

          {/* Character Roles Panel */}
          <section className="bg-[#FAF6EE] border border-[#DFD3C2] rounded-2xl p-4 shadow-xs">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Users size={15} className="text-[#B14530]" />
                本章角色配音（{charVoices.filter((c) => c.roleType !== 'narrator').length} 人）
              </h3>
              <button
                onClick={() => void runCharacterAnalysis()}
                disabled={analyzing}
                className="px-2.5 py-1 rounded-lg bg-[#B14530] text-white text-xs font-medium hover:opacity-90 disabled:opacity-50 cursor-pointer flex items-center gap-1"
              >
                <RefreshCw size={12} className={analyzing ? 'animate-spin' : ''} />
                {analyzing ? '分析中...' : '重新分析'}
              </button>
            </div>

            <label className="flex items-center justify-between text-xs bg-white/70 border border-[#E7DDD0] rounded-xl px-3 py-2 mb-3 cursor-pointer">
              <span className="font-medium">启用多角色自动切换声线</span>
              <input
                type="checkbox"
                checked={multiRoleEnabled}
                onChange={(e) => setMultiRoleEnabled(e.target.checked)}
                className="accent-[#B14530] w-4 h-4"
              />
            </label>

            {/* Manual Add Character */}
            <div className="flex gap-1.5 mb-3">
              <input
                type="text"
                value={newCharName}
                onChange={(e) => setNewCharName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAddChar();
                }}
                placeholder="手动添加角色名（如：润生）"
                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-[#D8CBB8] bg-white text-xs focus:outline-none focus:border-[#B14530]"
              />
              <button
                onClick={handleAddChar}
                className="px-2.5 py-1.5 rounded-lg border border-[#D8CBB8] bg-white hover:bg-black/5 cursor-pointer"
                title="添加角色"
              >
                <Plus size={14} />
              </button>
            </div>

            <div className="space-y-2">
              {charVoices.map((ch) => (
                <div
                  key={ch.name}
                  className="rounded-xl border border-[#E2D6C5] bg-white/80 p-2.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-bold text-xs truncate">{ch.name}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#B14530]/12 text-[#B14530] shrink-0">
                        {ROLE_TYPE_LABELS[ch.roleType] || ch.roleType}
                      </span>
                      {ch.mentions > 0 && ch.roleType !== 'narrator' && (
                        <span className="text-[10px] text-[#8A7B6D]">{ch.mentions}次</span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        disabled={testingCharName === ch.name}
                        onClick={() => void handleTestChar(ch)}
                        className="px-2 py-0.5 rounded-full border border-[#D8CBB8] text-[11px] hover:bg-black/5 cursor-pointer disabled:opacity-50"
                      >
                        {testingCharName === ch.name ? '合成中' : '试听'}
                      </button>
                      {ch.roleType !== 'narrator' && (
                        <button
                          onClick={() => handleRemoveChar(ch.name)}
                          className="text-[#8A7B6D] hover:text-red-600 cursor-pointer"
                          title="移除角色"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </div>

                  <select
                    value={ch.voicePresetId}
                    onChange={(e) => handleUpdateCharVoice(ch.name, e.target.value)}
                    className="w-full px-2 py-1 rounded-lg border border-[#E2D6C5] bg-[#FAF6EE] text-[11px] focus:outline-none focus:border-[#B14530]"
                  >
                    {VOICE_PRESETS.map((vp) => (
                      <option key={vp.id} value={vp.id}>
                        {vp.label}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </section>
        </aside>
      </div>

      {/* Persistent Bottom Mini-Player */}
      <footer className="shrink-0 z-40 border-t border-[#D8CBB8] bg-[#FAF6EE]/95 backdrop-blur px-4 md:px-6 py-2.5 shadow-lg">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <span className="w-8 h-8 rounded-full bg-[#B14530]/15 text-[#B14530] flex items-center justify-center shrink-0">
              <Headphones size={15} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold flex items-center gap-1.5 truncate">
                <span className="truncate">{currentSpeakerLabel}</span>
                {ttsPlaying && currentMood !== 'neutral' && (
                  <span
                    className="px-1.5 py-0.5 rounded-full text-[10px] font-medium text-white shrink-0"
                    style={{ backgroundColor: MOOD_COLORS[currentMood] }}
                  >
                    {MOOD_LABELS[currentMood]}
                  </span>
                )}
                {statusHint && <span className="font-normal text-[#7D6E60] shrink-0">{statusHint}</span>}
              </div>
              <div className="text-[11px] text-[#7D6E60] truncate">
                {activeSegIdx !== null && segments[activeSegIdx]
                  ? `第 ${activeSegIdx + 1}/${segments.length} 句 · ${segments[activeSegIdx].text}`
                  : ttsPaused
                  ? '已暂停，点击播放继续朗读'
                  : '点击左侧任意一句，或直接点击右侧播放按钮开始测试'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              title="上一句"
              disabled={(activeSegIdx ?? 0) <= 0}
              onClick={() => void runPlaybackFrom(Math.max(0, (activeSegIdx ?? 0) - 1))}
              className="p-2 rounded-lg border border-[#D8CBB8] hover:bg-black/5 disabled:opacity-35 cursor-pointer"
            >
              <ChevronLeft size={15} />
            </button>
            <button
              title={ttsPlaying ? '暂停' : '播放'}
              onClick={handleTogglePlay}
              className="w-9 h-9 rounded-full bg-[#B14530] text-white flex items-center justify-center cursor-pointer shadow-xs"
            >
              {ttsPlaying ? <Pause size={16} /> : <Play size={16} className="ml-0.5" />}
            </button>
            <button
              title="下一句"
              disabled={(activeSegIdx ?? -1) >= segments.length - 1}
              onClick={() => void runPlaybackFrom(Math.min(segments.length - 1, (activeSegIdx ?? 0) + 1))}
              className="p-2 rounded-lg border border-[#D8CBB8] hover:bg-black/5 disabled:opacity-35 cursor-pointer"
            >
              <ChevronRight size={15} />
            </button>
            <button
              title="切换语速"
              onClick={() => {
                const presets = [0.6, 0.75, 0.85, 1.0, 1.25, 1.5];
                const idx = presets.findIndex((p) => Math.abs(p - ttsRate) < 0.05);
                const nextRate = presets[(idx + 1) % presets.length];
                pushLog('speed_change', { from: ttsRate, to: nextRate });
                setTtsRate(nextRate);
              }}
              className="px-2.5 py-1.5 rounded-lg border border-[#D8CBB8] text-xs font-semibold tabular-nums hover:bg-black/5 cursor-pointer"
            >
              {Number(ttsRate.toFixed(2))}x
            </button>
            <button
              title="停止"
              onClick={stopPlayback}
              className="p-2 rounded-lg border border-[#D8CBB8] hover:bg-black/5 cursor-pointer text-[#6B5D50]"
            >
              <Square size={13} />
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <TtsTestApp />
  </React.StrictMode>
);
