import { AIConfig, BookCharacterVoice, ChapterItem, TtsEngineConfig } from '../types';
import { mobileAiChat } from './mobileStorage';

export interface VoicePreset {
  id: string;
  label: string;
  labelEn: string;
  roleType: BookCharacterVoice['roleType'];
  pitch: number;
  rateFactor: number;
  lang: string;
  preferredSystemVoices: string[];
  azureVoice: string;
  volcVoice: string;
  aliyunVoice: string;
  pollyVoice: string;
  openaiVoice: string;
}

export const VOICE_PRESETS: VoicePreset[] = [
  {
    id: 'narrator_warm',
    label: '旁白 · 沉稳书声',
    labelEn: 'Narrator · Warm',
    roleType: 'narrator',
    pitch: 0.98,
    rateFactor: 1.0,
    lang: 'zh-CN',
    preferredSystemVoices: ['Tingting', 'Yunjian', 'Yunyang', 'Sinji', 'Meijia', 'zh-CN'],
    azureVoice: 'zh-CN-YunyangNeural',
    volcVoice: 'BV700_V2_streaming',
    aliyunVoice: 'zhifeng_emo',
    pollyVoice: 'Zhiyu',
    openaiVoice: 'onyx',
  },
  {
    id: 'male_young',
    label: '青年男声 · 磁性清朗',
    labelEn: 'Young Male',
    roleType: 'male',
    pitch: 0.88,
    rateFactor: 1.02,
    lang: 'zh-CN',
    preferredSystemVoices: ['Yunxi', 'Eddy', 'Daniel', 'zh-CN'],
    azureVoice: 'zh-CN-YunxiNeural',
    volcVoice: 'BV002_streaming',
    aliyunVoice: 'zhishuo',
    pollyVoice: 'Matthew',
    openaiVoice: 'echo',
  },
  {
    id: 'male_deep',
    label: '大叔/霸总 · 低沉浑厚',
    labelEn: 'Deep Male',
    roleType: 'deep_male',
    pitch: 0.74,
    rateFactor: 0.94,
    lang: 'zh-CN',
    preferredSystemVoices: ['Yunjian', 'Reed', 'Rocko', 'Daniel', 'zh-CN'],
    azureVoice: 'zh-CN-YunjianNeural',
    volcVoice: 'BV051_streaming',
    aliyunVoice: 'zhide',
    pollyVoice: 'Matthew',
    openaiVoice: 'onyx',
  },
  {
    id: 'male_boy',
    label: '少年男声 · 阳光朝气',
    labelEn: 'Teen Boy',
    roleType: 'boy',
    pitch: 1.08,
    rateFactor: 1.06,
    lang: 'zh-CN',
    preferredSystemVoices: ['Yunxia', 'Eddy', 'zh-CN'],
    azureVoice: 'zh-CN-YunxiaNeural',
    volcVoice: 'BV064_streaming',
    aliyunVoice: 'zhijie',
    pollyVoice: 'Justin',
    openaiVoice: 'fable',
  },
  {
    id: 'female_gentle',
    label: '温柔女声 · 知性甜美',
    labelEn: 'Gentle Female',
    roleType: 'female',
    pitch: 1.1,
    rateFactor: 1.0,
    lang: 'zh-CN',
    preferredSystemVoices: ['Tingting', 'Meijia', 'Xiaoxiao', 'Samantha', 'zh-CN'],
    azureVoice: 'zh-CN-XiaoxiaoNeural',
    volcVoice: 'BV001_streaming',
    aliyunVoice: 'zhixiaoxia',
    pollyVoice: 'Zhiyu',
    openaiVoice: 'nova',
  },
  {
    id: 'female_mature',
    label: '御姐女声 · 清冷干练',
    labelEn: 'Mature Female',
    roleType: 'mature_female',
    pitch: 0.96,
    rateFactor: 0.98,
    lang: 'zh-CN',
    preferredSystemVoices: ['Sinji', 'Xiaohan', 'Shelley', 'zh-CN'],
    azureVoice: 'zh-CN-XiaohanNeural',
    volcVoice: 'BV115_streaming',
    aliyunVoice: 'zhimiao_emo',
    pollyVoice: 'Joanna',
    openaiVoice: 'shimmer',
  },
  {
    id: 'female_woman',
    label: '热心妇女 · 爽朗接地气',
    labelEn: 'Middle-Aged Woman',
    roleType: 'woman',
    pitch: 1.02,
    rateFactor: 1.04,
    lang: 'zh-CN',
    preferredSystemVoices: ['Meijia', 'Flo', 'Sandy', 'zh-CN'],
    azureVoice: 'zh-CN-XiaoruiNeural',
    volcVoice: 'BV033_streaming',
    aliyunVoice: 'aiqi',
    pollyVoice: 'Zhiyu',
    openaiVoice: 'alloy',
  },
  {
    id: 'female_loli',
    label: '甜美萝莉 · 软萌清脆',
    labelEn: 'Sweet Loli',
    roleType: 'loli',
    pitch: 1.38,
    rateFactor: 1.08,
    lang: 'zh-CN',
    preferredSystemVoices: ['Xiaoyi', 'Tingting', 'zh-CN'],
    azureVoice: 'zh-CN-XiaoyiNeural',
    volcVoice: 'BV061_streaming',
    aliyunVoice: 'zhimi_emo',
    pollyVoice: 'Ivy',
    openaiVoice: 'nova',
  },
  {
    id: 'child_cute',
    label: '可爱小孩 · 童真活泼',
    labelEn: 'Cute Child',
    roleType: 'child',
    pitch: 1.46,
    rateFactor: 1.1,
    lang: 'zh-CN',
    preferredSystemVoices: ['Xiaoshuang', 'Tingting', 'zh-CN'],
    azureVoice: 'zh-CN-XiaoshuangNeural',
    volcVoice: 'BV051_streaming',
    aliyunVoice: 'jielidou',
    pollyVoice: 'Ivy',
    openaiVoice: 'shimmer',
  },
  {
    id: 'elder_grandpa',
    label: '慈祥老爷爷 · 沧桑稳重',
    labelEn: 'Grandpa / Elder Male',
    roleType: 'elder_male',
    pitch: 0.66,
    rateFactor: 0.85,
    lang: 'zh-CN',
    preferredSystemVoices: ['Grandpa', 'Yunze', 'zh-CN'],
    azureVoice: 'zh-CN-YunzeNeural',
    volcVoice: 'BV158_streaming',
    aliyunVoice: 'laotie',
    pollyVoice: 'Matthew',
    openaiVoice: 'onyx',
  },
  {
    id: 'elder_grandma',
    label: '和蔼老婆婆 · 柔和舒缓',
    labelEn: 'Grandma / Elder Female',
    roleType: 'elder_female',
    pitch: 0.86,
    rateFactor: 0.84,
    lang: 'zh-CN',
    preferredSystemVoices: ['Grandma', 'Xiaorui', 'zh-CN'],
    azureVoice: 'zh-CN-XiaoruiNeural',
    volcVoice: 'BV157_streaming',
    aliyunVoice: 'aishuo',
    pollyVoice: 'Zhiyu',
    openaiVoice: 'alloy',
  },
  {
    id: 'en_narrator',
    label: '英文旁白 · Classic English',
    labelEn: 'Classic English',
    roleType: 'narrator',
    pitch: 1.0,
    rateFactor: 1.0,
    lang: 'en-US',
    preferredSystemVoices: ['Samantha', 'Daniel', 'Karen', 'en-US', 'en-GB'],
    azureVoice: 'en-US-JennyNeural',
    volcVoice: 'BV503_streaming',
    aliyunVoice: 'wendy',
    pollyVoice: 'Joanna',
    openaiVoice: 'alloy',
  },
];

export function getVoicePreset(id?: string): VoicePreset {
  return VOICE_PRESETS.find((v) => v.id === id) || VOICE_PRESETS[0];
}

export function roleTypeToDefaultPreset(roleType: BookCharacterVoice['roleType']): string {
  const map: Record<BookCharacterVoice['roleType'], string> = {
    narrator: 'narrator_warm',
    male: 'male_young',
    deep_male: 'male_deep',
    boy: 'male_boy',
    female: 'female_gentle',
    mature_female: 'female_mature',
    woman: 'female_woman',
    loli: 'female_loli',
    child: 'child_cute',
    elder_male: 'elder_grandpa',
    elder_female: 'elder_grandma',
  };
  return map[roleType] || 'narrator_warm';
}

const STOP_NAMES = new Set([
  '什么', '怎么', '这个', '那个', '我们', '你们', '他们', '她们', '自己', '大家', '众人', '有人',
  '此时', '这时', '忽然', '突然', '然后', '接着', '随后', '只见', '闻言', '见状', '心中', '心里',
  '不过', '但是', '虽然', '如果', '因为', '所以', '已经', '还是', '可以', '没有', '不是', '就是',
  '一边', '一面', '连忙', '急忙', '顿时', '立刻', '马上', '于是', '便', '却', '又', '也', '都',
  '说着', '笑道', '问道', '说道', '回答', '开口', '低声', '轻声', '冷声', '大声', '沉声', '笑着',
  'The', 'And', 'But', 'Then', 'When', 'She', 'Her', 'His', 'They', 'This', 'That',
]);

function inferRoleType(name: string, context: string): BookCharacterVoice['roleType'] {
  if (/爷爷|老爷|老汉|老头|老者|老先生|老夫|老丈|阿公|太公/.test(name)) return 'elder_male';
  if (/婆婆|奶奶|老太|阿婆|太婆|老妇|老妈子/.test(name)) return 'elder_female';
  if (/大婶|婶|姨|夫人|娘|妈|婆|嫂|姑|妇女|大娘/.test(name)) return 'woman';
  if (/萝莉|丫头|小妹|妹妹|少女|姑娘|小姐|仙子|妮子/.test(name)) return 'loli';
  if (/小孩|男童|女童|孩童|小娃|娃娃|小宝|小男孩|小女孩|幼童/.test(name)) return 'child';
  if (/少年|少爷|公子|小伙|小哥|师弟/.test(name)) return 'boy';
  if (/师姐|女王|皇后|女帝|姐姐|御姐/.test(name)) return 'mature_female';
  if (/将军|皇帝|大王|老爷|掌门|宗主|大叔|叔|伯|霸总|总裁/.test(name)) return 'deep_male';

  // Infer from nearby pronouns / female-leaning characters in Chinese names
  if (/[莲英芳秀兰梅菊琴雪霜月婉瑶琳静婷娜薇妮嫣柔蓉菁雯倩]/.test(name)) return 'female';
  const sheCount = (context.match(/她/g) || []).length;
  const heCount = (context.match(/他/g) || []).length;
  if (sheCount > heCount) return 'female';
  return 'male';
}

/** Fast offline full-book character extractor */
export function extractBookCharactersOffline(chapters: ChapterItem[]): BookCharacterVoice[] {
  const fullText = chapters.map((c) => c.plainText || '').join('\n');
  const counts = new Map<string, { count: number; sampleCtx: string }>();

  // Chinese speech verb patterns: "李三江说道" / "崔桂英笑道" / "王莲问道"
  const zhRegex =
    /([\u4e00-\u9fff]{2,4})(?:说道|笑道|问道|答道|喊道|叫道|叹道|怒道|冷道|喝道|忙道|急道|回道|接道|低声道|轻声道|沉声道|冷笑道|微笑道|开口道|点头道|摇头道|哼道|骂道|哭道|嘱咐道|解释道|问道：|说道：|道：|说：|问：|笑：)/g;
  let m: RegExpExecArray | null;
  while ((m = zhRegex.exec(fullText)) !== null) {
    const raw = m[1].trim();
    if (STOP_NAMES.has(raw) || /^[一二三四五六七八九十第章节回]/.test(raw)) continue;
    const prev = counts.get(raw);
    const ctx = fullText.slice(Math.max(0, m.index - 20), Math.min(fullText.length, m.index + 40));
    if (prev) {
      prev.count += 1;
    } else {
      counts.set(raw, { count: 1, sampleCtx: ctx });
    }
    if (counts.size > 400) break;
  }

  // English dialogue patterns: "said Elizabeth", "Mr. Bennet replied"
  const enRegex = /\b((?:Mr\.|Mrs\.|Miss|Dr\.)?\s*[A-Z][a-z]{2,15})\s+(?:said|replied|asked|cried|whispered|answered|exclaimed|returned)\b/g;
  while ((m = enRegex.exec(fullText)) !== null) {
    const raw = m[1].trim();
    if (STOP_NAMES.has(raw)) continue;
    const prev = counts.get(raw);
    const ctx = fullText.slice(Math.max(0, m.index - 20), Math.min(fullText.length, m.index + 40));
    if (prev) prev.count += 1;
    else counts.set(raw, { count: 1, sampleCtx: ctx });
  }

  const sorted = Array.from(counts.entries())
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, 20);

  const malePool = ['male_young', 'male_deep', 'male_boy'];
  const femalePool = ['female_gentle', 'female_mature', 'female_woman', 'female_loli'];
  let mIdx = 0;
  let fIdx = 0;

  const list: BookCharacterVoice[] = [
    {
      name: '旁白 (Narrator)',
      roleType: 'narrator',
      voicePresetId: 'narrator_warm',
      mentions: chapters.length,
    },
  ];

  for (const [name, info] of sorted) {
    const roleType = inferRoleType(name, info.sampleCtx);
    let presetId = roleTypeToDefaultPreset(roleType);
    if (roleType === 'male') {
      presetId = malePool[mIdx % malePool.length];
      mIdx++;
    } else if (roleType === 'female') {
      presetId = femalePool[fIdx % femalePool.length];
      fIdx++;
    }
    list.push({
      name,
      roleType,
      voicePresetId: presetId,
      mentions: info.count,
    });
  }

  return list;
}

/** Optional AI-enhanced character extraction (falls back to offline extractor seamlessly) */
export async function analyzeBookCharacters(
  chapters: ChapterItem[],
  aiConfig: AIConfig
): Promise<{ characters: BookCharacterVoice[]; usedAI: boolean }> {
  const offline = extractBookCharactersOffline(chapters);
  if (!aiConfig.apiKey) {
    return { characters: offline, usedAI: false };
  }

  try {
    const sample = chapters
      .slice(0, 12)
      .map((c) => c.plainText.slice(0, 800))
      .join('\n')
      .slice(0, 6000);
    const prompt = `Extract the main speaking characters from this novel excerpt. Return ONLY a JSON array of objects: [{"name":"角色名","roleType":"male|deep_male|boy|female|mature_female|woman|loli|child|elder_male|elder_female"}]. Max 15 characters.\n\nText:\n${sample}`;
    const params = {
      ...aiConfig,
      messages: [
        { role: 'system', content: 'You are a literary character analyst. Output valid JSON array only.' },
        { role: 'user', content: prompt },
      ],
    };
    const res = window.reedenAPI ? await window.reedenAPI.aiChat(params) : await mobileAiChat(params);
    if (res.ok && res.content) {
      const jsonMatch = res.content.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        const arr = JSON.parse(jsonMatch[0]);
        if (Array.isArray(arr) && arr.length > 0) {
          const merged: BookCharacterVoice[] = [
            { name: '旁白 (Narrator)', roleType: 'narrator', voicePresetId: 'narrator_warm', mentions: chapters.length },
          ];
          for (const item of arr) {
            if (!item?.name) continue;
            const rt = (item.roleType || 'male') as BookCharacterVoice['roleType'];
            merged.push({
              name: String(item.name),
              roleType: rt,
              voicePresetId: roleTypeToDefaultPreset(rt),
              mentions: 1,
            });
          }
          return { characters: merged, usedAI: true };
        }
      }
    }
  } catch {
    // fallback to offline
  }
  return { characters: offline, usedAI: false };
}

export interface TtsSegment {
  text: string;
  speaker: string;
  voicePresetId: string;
}

/** Splits chapter text into Narrator vs Character Dialogue segments for Multi-Role playback */
export function segmentChapterForMultiRole(
  plainText: string,
  characterVoices: BookCharacterVoice[],
  defaultVoiceId: string,
  multiRoleEnabled: boolean
): TtsSegment[] {
  const paragraphs = plainText
    .split(/\n+/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);

  const narratorPreset =
    characterVoices.find((c) => c.roleType === 'narrator')?.voicePresetId || defaultVoiceId || 'narrator_warm';
  const namedChars = characterVoices.filter((c) => c.roleType !== 'narrator');

  if (!multiRoleEnabled || namedChars.length === 0) {
    return paragraphs.map((p) => ({ text: p, speaker: '旁白', voicePresetId: narratorPreset }));
  }

  const segments: TtsSegment[] = [];
  let lastSpeaker: BookCharacterVoice | null = null;

  for (const para of paragraphs) {
    // Identify if a known character is mentioned in this paragraph
    let matchedChar: BookCharacterVoice | null = null;
    for (const ch of namedChars) {
      if (para.includes(ch.name)) {
        matchedChar = ch;
        break;
      }
    }
    if (matchedChar) lastSpeaker = matchedChar;

    // Split quotes (“...”) from narration
    const quoteParts = para.split(/(“[^”]+”|"[^"]+"|「[^」]+」)/g).filter((s) => s.trim());
    for (const part of quoteParts) {
      const isQuote = /^[“"「]/.test(part);
      if (isQuote && (matchedChar || lastSpeaker)) {
        const sp = matchedChar || lastSpeaker!;
        segments.push({
          text: part.replace(/^[“"「]|[”"」]$/g, ''),
          speaker: sp.name,
          voicePresetId: sp.voicePresetId,
        });
      } else {
        segments.push({
          text: part,
          speaker: '旁白',
          voicePresetId: narratorPreset,
        });
      }
    }
  }

  return segments;
}

/** Picks the best available OS SpeechSynthesisVoice matching a preset */
export function pickSystemVoice(preset: VoicePreset, voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  for (const kw of preset.preferredSystemVoices) {
    const found = voices.find(
      (v) => v.name.toLowerCase().includes(kw.toLowerCase()) || v.lang.toLowerCase().includes(kw.toLowerCase())
    );
    if (found) return found;
  }
  const langMatch = voices.find((v) => v.lang.toLowerCase().startsWith(preset.lang.slice(0, 2).toLowerCase()));
  return langMatch || voices[0];
}

let activeAudioEl: HTMLAudioElement | null = null;

export function stopAllTtsPlayback() {
  window.speechSynthesis?.cancel();
  if (activeAudioEl) {
    activeAudioEl.pause();
    activeAudioEl.src = '';
    activeAudioEl = null;
  }
}

/** Synthesize & play a single segment using configured engine (System / Azure / OpenAI HTTP) */
export async function playTtsSegment(
  text: string,
  preset: VoicePreset,
  ttsConfig: TtsEngineConfig,
  rateMultiplier: number,
  systemVoices: SpeechSynthesisVoice[]
): Promise<void> {
  const cleanText = text.trim();
  if (!cleanText) return;

  // 1. Microsoft Azure Speech TTS
  if (ttsConfig.provider === 'azure' && ttsConfig.apiKey && ttsConfig.region) {
    const ssml = `<speak version='1.0' xml:lang='${preset.lang}'><voice name='${preset.azureVoice}'><prosody rate='${Math.round(
      (rateMultiplier * preset.rateFactor - 1) * 100
    )}%'>${cleanText.replace(/[<>&]/g, '')}</prosody></voice></speak>`;
    const res = await fetch(`https://${ttsConfig.region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
      method: 'POST',
      headers: {
        'Ocp-Apim-Subscription-Key': ttsConfig.apiKey,
        'Content-Type': 'application/ssml+xml',
        'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3',
      },
      body: ssml,
    });
    if (res.ok) {
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      await playAudioUrl(url);
      URL.revokeObjectURL(url);
      return;
    }
  }

  // 2. OpenAI / DeepSeek / Custom HTTP TTS
  if (ttsConfig.provider === 'openai_http' && ttsConfig.apiKey && ttsConfig.endpoint) {
    const res = await fetch(ttsConfig.endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${ttsConfig.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: ttsConfig.model || 'tts-1',
        input: cleanText,
        voice: preset.openaiVoice,
        speed: Math.max(0.5, Math.min(2.0, rateMultiplier * preset.rateFactor)),
      }),
    });
    if (res.ok) {
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      await playAudioUrl(url);
      URL.revokeObjectURL(url);
      return;
    }
  }

  // 3. System / Offline Multi-Role SpeechSynthesis (works 100% offline on macOS, Windows, iOS, Android)
  await new Promise<void>((resolve) => {
    if (!window.speechSynthesis) {
      resolve();
      return;
    }
    const utter = new SpeechSynthesisUtterance(cleanText);
    const voice = pickSystemVoice(preset, systemVoices);
    if (voice) utter.voice = voice;
    utter.lang = preset.lang;
    utter.pitch = preset.pitch;
    utter.rate = Math.max(0.5, Math.min(2.0, rateMultiplier * preset.rateFactor));
    utter.onend = () => resolve();
    utter.onerror = () => resolve();
    window.speechSynthesis.speak(utter);
  });
}

function playAudioUrl(url: string): Promise<void> {
  return new Promise((resolve) => {
    const audio = new Audio(url);
    activeAudioEl = audio;
    audio.onended = () => resolve();
    audio.onerror = () => resolve();
    audio.play().catch(() => resolve());
  });
}
