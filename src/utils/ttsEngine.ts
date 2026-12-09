import { AIConfig, BookCharacterVoice, ChapterItem, TtsEngineConfig } from '../types';
import { mobileAiChat } from './mobileStorage';
import {
  BundledNeuralModelId,
  playBlobWithSharedAudio,
  stopSharedAudio,
  synthesizeOfflineNeuralWav,
  unlockAudioOnUserGesture,
} from './offlineNeuralTts';

export interface VoicePreset {
  id: string;
  label: string;
  labelEn: string;
  roleType: BookCharacterVoice['roleType'];
  neuralModelId: BundledNeuralModelId;
  neuralPitchRatio: number;
  expressiveness: number;
  pitch: number;
  edgePitch: string;
  rateFactor: number;
  lang: string;
  azureVoice: string;
  volcVoice: string;
  aliyunVoice: string;
  pollyVoice: string;
  openaiVoice: string;
}

/** 12 Built-in Offline VITS Neural Mandarin Voice Presets (powered by Chaowen + Huayan + Xiaoya neural models) */
export const VOICE_PRESETS: VoicePreset[] = [
  {
    id: 'narrator_warm',
    label: '女声旁白 · 华妍（温润自然普通话）',
    labelEn: 'Narrator · Huayan',
    roleType: 'narrator',
    neuralModelId: 'zh_CN-huayan-medium',
    neuralPitchRatio: 1.0,
    expressiveness: 1.05,
    pitch: 1.0,
    edgePitch: '+0Hz',
    rateFactor: 1.0,
    lang: 'zh-CN',
    azureVoice: 'zh-CN-XiaochenNeural',
    volcVoice: 'BV700_V2_streaming',
    aliyunVoice: 'zhifeng_emo',
    pollyVoice: 'Zhiyu',
    openaiVoice: 'nova',
  },
  {
    id: 'female_narrator',
    label: '男声旁白 · 朝文（沉稳书声普通话）',
    labelEn: 'Male Narrator · Chaowen',
    roleType: 'narrator',
    neuralModelId: 'zh_CN-chaowen-medium',
    neuralPitchRatio: 1.0,
    expressiveness: 0.6,
    pitch: 0.96,
    edgePitch: '+0Hz',
    rateFactor: 0.98,
    lang: 'zh-CN',
    azureVoice: 'zh-CN-YunyangNeural',
    volcVoice: 'BV700_V2_streaming',
    aliyunVoice: 'zhifeng_emo',
    pollyVoice: 'Zhiyu',
    openaiVoice: 'onyx',
  },
  {
    id: 'male_young',
    label: '青年男声 · 朝文（阳光清朗）',
    labelEn: 'Young Male · Chaowen',
    roleType: 'male',
    neuralModelId: 'zh_CN-chaowen-medium',
    neuralPitchRatio: 1.0,
    expressiveness: 0.64,
    pitch: 0.96,
    edgePitch: '+0Hz',
    rateFactor: 1.02,
    lang: 'zh-CN',
    azureVoice: 'zh-CN-YunxiNeural',
    volcVoice: 'BV002_streaming',
    aliyunVoice: 'zhishuo',
    pollyVoice: 'Matthew',
    openaiVoice: 'echo',
  },
  {
    id: 'male_deep',
    label: '大叔/霸总 · 朝文深沉（低沉浑厚）',
    labelEn: 'Deep Male · Chaowen Deep',
    roleType: 'deep_male',
    neuralModelId: 'zh_CN-chaowen-medium',
    neuralPitchRatio: 0.93,
    expressiveness: 0.56,
    pitch: 0.85,
    edgePitch: '-6Hz',
    rateFactor: 0.95,
    lang: 'zh-CN',
    azureVoice: 'zh-CN-YunjianNeural',
    volcVoice: 'BV051_streaming',
    aliyunVoice: 'zhide',
    pollyVoice: 'Matthew',
    openaiVoice: 'onyx',
  },
  {
    id: 'male_boy',
    label: '少年男声 · 朝文少年（清朗朝气）',
    labelEn: 'Teen Boy · Chaowen Youth',
    roleType: 'boy',
    neuralModelId: 'zh_CN-chaowen-medium',
    neuralPitchRatio: 1.06,
    expressiveness: 0.62,
    pitch: 1.08,
    edgePitch: '+6Hz',
    rateFactor: 1.05,
    lang: 'zh-CN',
    azureVoice: 'zh-CN-YunxiaNeural',
    volcVoice: 'BV064_streaming',
    aliyunVoice: 'zhijie',
    pollyVoice: 'Justin',
    openaiVoice: 'fable',
  },
  {
    id: 'female_gentle',
    label: '温柔女声 · 华妍（知性情感女主）',
    labelEn: 'Gentle Female · Huayan',
    roleType: 'female',
    neuralModelId: 'zh_CN-huayan-medium',
    neuralPitchRatio: 1.03,
    expressiveness: 1.1,
    pitch: 1.04,
    edgePitch: '+0Hz',
    rateFactor: 1.0,
    lang: 'zh-CN',
    azureVoice: 'zh-CN-XiaoxiaoNeural',
    volcVoice: 'BV001_streaming',
    aliyunVoice: 'zhixiaoxia',
    pollyVoice: 'Zhiyu',
    openaiVoice: 'nova',
  },
  {
    id: 'female_mature',
    label: '御姐女声 · 华妍清冷（知性干练）',
    labelEn: 'Mature Female · Huayan Cool',
    roleType: 'mature_female',
    neuralModelId: 'zh_CN-huayan-medium',
    neuralPitchRatio: 0.94,
    expressiveness: 1.04,
    pitch: 0.98,
    edgePitch: '-3Hz',
    rateFactor: 0.98,
    lang: 'zh-CN',
    azureVoice: 'zh-CN-XiaohanNeural',
    volcVoice: 'BV115_streaming',
    aliyunVoice: 'zhimiao_emo',
    pollyVoice: 'Joanna',
    openaiVoice: 'shimmer',
  },
  {
    id: 'female_woman',
    label: '热心妇女 · 华妍爽朗（真实接地气）',
    labelEn: 'Middle-Aged Woman',
    roleType: 'woman',
    neuralModelId: 'zh_CN-huayan-medium',
    neuralPitchRatio: 0.97,
    expressiveness: 1.12,
    pitch: 1.0,
    edgePitch: '-2Hz',
    rateFactor: 1.04,
    lang: 'zh-CN',
    azureVoice: 'zh-CN-XiaomoNeural',
    volcVoice: 'BV033_streaming',
    aliyunVoice: 'aiqi',
    pollyVoice: 'Zhiyu',
    openaiVoice: 'alloy',
  },
  {
    id: 'female_loli',
    label: '甜美少女/萝莉 · 华妍少女（软萌清脆）',
    labelEn: 'Sweet Girl / Loli · Huayan Youth',
    roleType: 'loli',
    neuralModelId: 'zh_CN-huayan-medium',
    neuralPitchRatio: 1.09,
    expressiveness: 0.65,
    pitch: 1.18,
    edgePitch: '+10Hz',
    rateFactor: 1.04,
    lang: 'zh-CN',
    azureVoice: 'zh-CN-XiaoyiNeural',
    volcVoice: 'BV061_streaming',
    aliyunVoice: 'zhimi_emo',
    pollyVoice: 'Ivy',
    openaiVoice: 'nova',
  },
  {
    id: 'child_cute',
    label: '可爱小孩 · 华妍童声（童真活泼）',
    labelEn: 'Cute Child · Huayan Kid',
    roleType: 'child',
    neuralModelId: 'zh_CN-huayan-medium',
    neuralPitchRatio: 1.17,
    expressiveness: 0.65,
    pitch: 1.24,
    edgePitch: '+14Hz',
    rateFactor: 1.07,
    lang: 'zh-CN',
    azureVoice: 'zh-CN-XiaoshuangNeural',
    volcVoice: 'BV051_streaming',
    aliyunVoice: 'jielidou',
    pollyVoice: 'Ivy',
    openaiVoice: 'shimmer',
  },
  {
    id: 'elder_grandpa',
    label: '慈祥老爷爷 · 朝文老者（沧桑稳重）',
    labelEn: 'Grandpa · Elder Male',
    roleType: 'elder_male',
    neuralModelId: 'zh_CN-chaowen-medium',
    neuralPitchRatio: 0.88,
    expressiveness: 0.52,
    pitch: 0.78,
    edgePitch: '-12Hz',
    rateFactor: 0.88,
    lang: 'zh-CN',
    azureVoice: 'zh-CN-YunzeNeural',
    volcVoice: 'BV158_streaming',
    aliyunVoice: 'laotie',
    pollyVoice: 'Matthew',
    openaiVoice: 'onyx',
  },
  {
    id: 'elder_grandma',
    label: '和蔼老婆婆 · 华妍老妪（柔和舒缓）',
    labelEn: 'Grandma · Elder Female',
    roleType: 'elder_female',
    neuralModelId: 'zh_CN-huayan-medium',
    neuralPitchRatio: 0.88,
    expressiveness: 1.02,
    pitch: 0.9,
    edgePitch: '-8Hz',
    rateFactor: 0.86,
    lang: 'zh-CN',
    azureVoice: 'zh-CN-XiaoruiNeural',
    volcVoice: 'BV157_streaming',
    aliyunVoice: 'aishuo',
    pollyVoice: 'Zhiyu',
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

export const ROLE_TYPE_LABELS: Record<BookCharacterVoice['roleType'], string> = {
  narrator: '旁白',
  male: '青年男',
  deep_male: '中年/大叔男',
  boy: '少年男',
  female: '青年女',
  mature_female: '御姐女',
  woman: '中年妇女',
  loli: '少女/萝莉',
  child: '小孩',
  elder_male: '老爷爷',
  elder_female: '老婆婆',
};

// Top 220 Chinese Surnames (百家姓) for high-precision real-name verification
const SURNAMES = new Set(
  '李王张刘陈杨黄赵周吴徐孙马朱胡郭何高林罗郑梁谢宋唐许韩冯邓曹彭曾肖田董袁潘于蒋蔡余杜叶程苏魏吕丁任沈姚卢姜崔钟谭陆汪范金石廖贾夏韦付方白邹孟熊秦邱江尹薛闫段雷侯龙史陶黎贺顾毛郝龚邵万钱严覃武戴莫孔向汤常康易乔赖文施洪牛樊葛邢安齐伍庄聂章鲁岳翟殷詹申欧耿关兰焦俞左柳甘祝包宁尚符舒阮柯纪梅童凌毕单季裴霍涂成苗谷盛曲翁冉骆蓝路游辛靳欧阳司马慕容上官诸葛皇甫令狐独孤南宫东方西门长孙宇文夏侯轩辕'.split(
    ''
  )
);

const COMPOUND_SURNAMES = [
  '欧阳', '司马', '慕容', '上官', '诸葛', '皇甫', '令狐', '独孤', '南宫', '东方', '西门', '长孙', '宇文', '夏侯', '轩辕',
];

// High-frequency Chinese transliteration syllables for foreign names (史蒂夫, 里德, 爱丽丝, 罗切斯特, 克莱恩, 奥黛丽, 伊丽莎白, 达西, 哈利·波特...)
const TRANSLIT_CHARS = new Set(
  '阿艾爱安奥巴芭贝本彼宾波博布查察达戴丹德迪蒂丁多朵尔法菲芬佛弗福盖格根古哈海汉赫亨霍基吉加杰金卡凯坎康克肯科库拉莱兰朗劳雷勒丽利莉利亚林琳灵伦罗洛玛马麦曼梅蒙米莫姆穆纳娜内尼妮诺欧帕佩皮普奇乔琼瑞萨塞桑森莎珊瑟沙史斯丝苏索塔泰特提托瓦万威维温文沃乌西希夏肖谢辛欣修休亚雅娅伊依约赞泽詹珍兹佐黛芙蕾露洁简爱达西波特赫敏罗恩艾伦阿尔托莉雅'.split(
    ''
  )
);

// Characters that almost NEVER appear in a real Chinese person's name (self-check rejection filter)
const BAD_NAME_CHARS =
  /[不没很太最都也就才却又再还要会能想看听说笑哭叹怒怕担心头手眼嘴脸声话事物人们的了着过吗呢吧啊呀这那哪什么怎为因所虽但而且与和或被把将向往从在到给对比让叫使由自微轻重快慢多少高低长短好坏新旧真假空满冷热明暗早晚前后左右上下内外中间里边旁处时候日月年天地风雨水火村家门房屋床桌椅灯火光影色气味音息马立连急忽突渐终刚已正曾将欲敢肯愿须该应必须竟然居然果然既然虽然突然马上立刻连忙急忙不由不禁微微轻轻冷冷淡淡默默静静悄悄暗暗缓缓慢慢]/;

const TITLE_ANCHOR_RE = /(爷爷|奶奶|婆婆|太爷|太婆|老太|老爷|老汉|老头|阿公|阿婆|大爷|大娘|大婶|婶子|大叔|阿姨|夫人|小姐|公子|少爷|道长|大师|师父|先生|姑娘|丫头|嫂子|老板|村长|掌柜|捕头|将军|大人|王爷|公主|皇后|皇上)$/;

const TRAILING_ADVERB_RE =
  /(马上|立刻|连忙|急忙|忽然|突然|轻轻|冷冷|微微|淡淡|默默|不由|不禁|还是|已经|正要|起身|转身|抬头|低头|笑着|哭着|点点头|摇摇头|皱眉|叹气|开口|沉声|低声|轻声|冷声|大声|怒声|笑道|说道|问道)$/;

const HARD_STOP_WORDS = new Set([
  '微笑', '冷笑', '苦笑', '大笑', '轻笑', '叹息', '叹气', '点头', '摇头', '皱眉', '沉默', '犹豫',
  '不用担心', '不由担心', '不用客气', '没关系', '不知道', '不明白', '不可能', '不应该', '忍不住',
  '众人', '大家', '村民', '有人', '那人', '此人', '来人', '旁人', '外人', '自己', '对方', '声音',
  '心里', '心中', '脑海', '目光', '眼神', '脸色', '神色', '表情', '声音', '话音', '此时', '这时',
  '下一刻', '片刻', '半晌', '良久', '随后', '接着', '然后', '于是', '不过', '但是', '虽然', '因为',
]);

function isTransliteratedForeignName(name: string): boolean {
  // Foreign names with middle dot like "简·爱", "哈利·波特", "克莱恩·莫雷蒂"
  if (/^[\u4e00-\u9fff]{1,4}[·•][\u4e00-\u9fff]{1,4}$/.test(name)) {
    const clean = name.replace(/[·•]/g, '');
    return !BAD_NAME_CHARS.test(clean);
  }
  if (name.length < 2 || name.length > 6) return false;
  if (BAD_NAME_CHARS.test(name)) return false;
  let hits = 0;
  for (const ch of name) {
    if (TRANSLIT_CHARS.has(ch)) hits++;
  }
  // 2-char foreign names (里德, 达西, 艾伦, 简爱) require 100% transliteration chars; 3-6 char (史蒂夫, 罗切斯特, 伊丽莎白) require >= 75%
  return name.length === 2 ? hits === 2 : hits / name.length >= 0.75;
}

function isValidChineseCharacterName(name: string): boolean {
  if (!name || name.length < 2 || name.length > 7) return false;
  if (HARD_STOP_WORDS.has(name)) return false;
  if (/^[一二三四五六七八九十百千第章节回]/.test(name)) return false;

  // 1. Transliterated foreign names (e.g. 史蒂夫, 里德, 罗切斯特, 简·爱, 克莱恩·莫雷蒂)
  if (isTransliteratedForeignName(name)) return true;

  if (name.length > 4) return false;

  // 2. Allow explicit title/kinship names like "李大爷", "王婆婆", "张道长", "老李头"
  if (TITLE_ANCHOR_RE.test(name)) {
    const prefix = name.replace(TITLE_ANCHOR_RE, '');
    if (!prefix || prefix.length <= 2) return true;
  }
  if (/^[老小阿大][李王张刘陈杨黄赵周吴徐孙马朱胡郭何高林罗郑梁谢宋唐许韩冯邓曹彭曾肖田董袁潘于蒋蔡余杜叶程苏魏吕丁任沈姚卢姜崔钟谭陆汪范金石廖贾夏韦付方白邹孟熊秦邱江尹薛闫段雷侯龙史陶黎贺顾毛郝龚邵万钱严覃武戴莫孔向汤]/.test(name)) {
    return true;
  }

  // 3. Reject any candidate containing common non-name verbs/adverbs/particles
  if (BAD_NAME_CHARS.test(name)) return false;

  // 4. Must start with a recognized Chinese surname (2-char compound or 1-char surname)
  const hasCompound = COMPOUND_SURNAMES.some((cs) => name.startsWith(cs));
  if (hasCompound && name.length >= 3) return true;
  if (SURNAMES.has(name[0]) && (name.length === 2 || name.length === 3)) return true;

  return false;
}

interface CandidateStats {
  name: string;
  speechHits: number;
  actionHits: number;
  maleScore: number;
  femaleScore: number;
  elderMaleScore: number;
  elderFemaleScore: number;
  womanScore: number;
  loliScore: number;
  childScore: number;
  boyScore: number;
  deepMaleScore: number;
}

function scoreContext(stats: CandidateStats, ctx: string, afterText: string) {
  // 1. Nearest pronoun after character name (strongest gender signal!)
  const firstHe = afterText.indexOf('他');
  const firstShe = afterText.indexOf('她');
  if (firstHe !== -1 && (firstShe === -1 || firstHe < firstShe) && firstHe < 28) {
    stats.maleScore += 5;
  } else if (firstShe !== -1 && (firstHe === -1 || firstShe < firstHe) && firstShe < 28) {
    stats.femaleScore += 5;
  }

  // 2. Age & Role cues from surrounding ±45 char window
  if (/老爷子|老汉|老头|老者|老先生|老夫|老丈|爷爷|太爷|阿公|白须|白胡子/.test(ctx)) {
    stats.elderMaleScore += 8;
    stats.maleScore += 4;
  }
  if (/老太太|婆婆|奶奶|阿婆|太婆|老妇|老妪|白发老妇/.test(ctx)) {
    stats.elderFemaleScore += 8;
    stats.femaleScore += 4;
  }
  if (/大婶|婶子|大娘|嫂子|夫人|太太|阿姨|妇女|妇人|妻子|媳妇|亲妈|母亲|娘亲/.test(ctx)) {
    stats.womanScore += 6;
    stats.femaleScore += 4;
  }
  if (/丫头|姑娘|少女|小姑娘|小女孩|萝莉|妹妹|娇声|脆生生|甜美/.test(ctx)) {
    stats.loliScore += 6;
    stats.femaleScore += 4;
  }
  if (/小孩|男童|小男孩|小娃|娃娃|幼童|孩童|奶声奶气|童声/.test(ctx)) {
    stats.childScore += 7;
  }
  if (/少年|少爷|公子|小伙|小哥|师弟|年轻人/.test(ctx)) {
    stats.boyScore += 5;
    stats.maleScore += 3;
  }
  if (/大叔|汉子|壮汉|大汉|男子|男人|大哥|兄弟|掌门|宗主|将军|老爷|胡须|胡子|喉结|魁梧|粗犷|沉声/.test(ctx)) {
    stats.deepMaleScore += 4;
    stats.maleScore += 4;
  }
  if (/女子|女人|女孩|姐姐|师姐|长发|秀发|裙|娇躯|俏脸|纤手|美眸|红唇|妩媚|秀美|漂亮|温柔/.test(ctx)) {
    stats.femaleScore += 5;
  }
}

function decideRoleType(s: CandidateStats): BookCharacterVoice['roleType'] {
  // Explicit name-based title overrides
  if (/爷爷|老爷子|老汉|老头|太爷|阿公|老丈/.test(s.name)) return 'elder_male';
  if (/婆婆|奶奶|老太|阿婆|太婆/.test(s.name)) return 'elder_female';
  if (/大婶|婶|大娘|嫂|夫人|妈|娘|姨|妇女/.test(s.name)) return 'woman';
  if (/丫头|姑娘|小姐|妹妹|萝莉/.test(s.name)) return 'loli';
  if (/小孩|男童|小娃|娃娃/.test(s.name)) return 'child';

  // Weak Chinese & transliterated foreign name prior as tie-breaker only
  const given = s.name.slice(1);
  let fScore = s.femaleScore;
  let mScore = s.maleScore;
  if (/[莲英芳秀兰梅菊琴雪霜月婉瑶琳静婷娜薇妮嫣柔蓉菁雯倩桂翠花娟娥娇丽美萍莉莎娅黛芙蕾露丝]/.test(given)) {
    fScore += 3;
  }
  if (/[强伟刚军勇猛虎龙涛江海山峰磊鹏辉豪杰建国维汉三江铁柱夫德克尔特斯雷森]/.test(given)) {
    mScore += 2;
  }

  const isFemale = fScore > mScore;

  if (s.childScore >= 14 && s.childScore > s.elderMaleScore && s.childScore > s.elderFemaleScore) {
    return 'child';
  }
  if (isFemale) {
    if (s.elderFemaleScore >= 12) return 'elder_female';
    if (s.womanScore >= 12) return 'woman';
    if (s.loliScore >= 10) return 'loli';
    if (s.speechHits > 15 && s.womanScore >= 6) return 'mature_female';
    return 'female';
  } else {
    if (s.elderMaleScore >= 12) return 'elder_male';
    if (s.boyScore >= 12 && s.boyScore > s.deepMaleScore) return 'boy';
    if (s.deepMaleScore >= 12) return 'deep_male';
    return 'male';
  }
}

export interface AnalysisProgress {
  currentChapter: number;
  totalChapters: number;
  stage: string;
  foundCount: number;
}

/**
 * Batched Full-Book Character Analyzer with Self-Check, Alias Merging & Context Gender Inference.
 * Scans ALL chapters in batches of 50 chapters so even 1,000-chapter novels are analyzed accurately without freezing UI.
 */
export async function analyzeBookCharacters(
  chapters: ChapterItem[],
  aiConfig: AIConfig,
  onProgress?: (p: AnalysisProgress) => void
): Promise<{ characters: BookCharacterVoice[]; usedAI: boolean }> {
  const total = chapters.length;
  const BATCH_SIZE = 50;
  const candidates = new Map<string, CandidateStats>();

  const getOrCreate = (name: string): CandidateStats => {
    let s = candidates.get(name);
    if (!s) {
      s = {
        name,
        speechHits: 0,
        actionHits: 0,
        maleScore: 0,
        femaleScore: 0,
        elderMaleScore: 0,
        elderFemaleScore: 0,
        womanScore: 0,
        loliScore: 0,
        childScore: 0,
        boyScore: 0,
        deepMaleScore: 0,
      };
      candidates.set(name, s);
    }
    return s;
  };

  // Speech attribution pattern: matches 2-7 CJK/dot chars (Chinese names & foreign transliterations like 史蒂夫/里德/简·爱/罗切斯特)
  const speechRe =
    /([\u4e00-\u9fff·•]{2,7})(?:马上|立刻|连忙|急忙|忽然|突然|轻轻|冷冷|微微|低声|轻声|沉声|笑着|哭着)?(?:说道|笑道|问道|答道|喊道|叫道|叹道|怒道|冷道|喝道|忙道|急道|回道|接道|冷笑道|微笑道|开口道|点头道|摇头道|哼道|骂道|哭道|解释道|嘱咐道|说道：|问道：|道：|说：|问：)/g;

  // Subject action pattern for cross-verification (proves candidate is an actual acting person!)
  const actionRe =
    /([\u4e00-\u9fff·•]{2,7})(?:点了点头|摇了摇头|皱了皱眉|叹了口气|站起身|转过身|抬起头|低下头|看了看|走过来|走进来|笑了笑|愣了一下|心里一惊|心中一动)/g;

  // English dialogue pattern
  const enRe = /\b((?:Mr\.|Mrs\.|Miss|Dr\.)?\s*[A-Z][a-z]{2,15})\s+(?:said|replied|asked|cried|whispered|answered|exclaimed|returned)\b/g;

  // Pass 1: Batched scan across ALL chapters
  for (let start = 0; start < total; start += BATCH_SIZE) {
    const end = Math.min(total, start + BATCH_SIZE);
    onProgress?.({
      currentChapter: end,
      totalChapters: total,
      stage: `正在扫描第 ${start + 1}–${end} / ${total} 章…`,
      foundCount: candidates.size,
    });

    for (let i = start; i < end; i++) {
      const text = chapters[i].plainText || '';
      if (!text) continue;

      let m: RegExpExecArray | null;
      speechRe.lastIndex = 0;
      while ((m = speechRe.exec(text)) !== null) {
        let name = m[1].replace(TRAILING_ADVERB_RE, '').trim();
        if (!isValidChineseCharacterName(name)) continue;
        const st = getOrCreate(name);
        st.speechHits += 1;
        const ctx = text.slice(Math.max(0, m.index - 45), Math.min(text.length, m.index + 55));
        const after = text.slice(m.index + name.length, Math.min(text.length, m.index + name.length + 40));
        scoreContext(st, ctx, after);
      }

      actionRe.lastIndex = 0;
      while ((m = actionRe.exec(text)) !== null) {
        let name = m[1].replace(TRAILING_ADVERB_RE, '').trim();
        if (!isValidChineseCharacterName(name)) continue;
        const st = getOrCreate(name);
        st.actionHits += 1;
        const ctx = text.slice(Math.max(0, m.index - 40), Math.min(text.length, m.index + 50));
        const after = text.slice(m.index + name.length, Math.min(text.length, m.index + name.length + 35));
        scoreContext(st, ctx, after);
      }

      enRe.lastIndex = 0;
      while ((m = enRe.exec(text)) !== null) {
        const name = m[1].trim();
        if (HARD_STOP_WORDS.has(name)) continue;
        const st = getOrCreate(name);
        st.speechHits += 1;
        const after = text.slice(m.index + name.length, Math.min(text.length, m.index + name.length + 45));
        if (/\b(she|her|hers)\b/i.test(after)) st.femaleScore += 5;
        if (/\b(he|him|his)\b/i.test(after)) st.maleScore += 5;
        if (/^(Mrs\.|Miss)/i.test(name)) st.femaleScore += 10;
        if (/^Mr\./i.test(name)) st.maleScore += 10;
      }
    }

    // Yield to browser UI thread so progress bar renders smoothly
    await new Promise((r) => window.setTimeout(r, 0));
  }

  // Pass 2: Self-Check & Alias Merging (e.g., merge "追远" into "李追远", remove low-confidence noise)
  onProgress?.({
    currentChapter: total,
    totalChapters: total,
    stage: '自检去伪、合并别名与性别年龄判定中…',
    foundCount: candidates.size,
  });

  const allStats = Array.from(candidates.values());
  const fullNames = allStats.filter(
    (s) => (s.name.length === 3 || s.name.includes('·') || s.name.includes('•')) && s.speechHits + s.actionHits >= 2
  );
  const mergedDrop = new Set<string>();

  for (const shortSt of allStats) {
    if (shortSt.name.includes('·') || shortSt.name.includes('•')) continue;
    // Merge Chinese given-name suffix ("追远" -> "李追远") OR foreign first-name prefix ("克莱恩" -> "克莱恩·莫雷蒂")
    const fullMatch = fullNames.find(
      (full) =>
        full.name !== shortSt.name &&
        ((shortSt.name.length === 2 && full.name.length === 3 && full.name.endsWith(shortSt.name)) ||
          ((full.name.includes('·') || full.name.includes('•')) &&
            (full.name.startsWith(`${shortSt.name}·`) || full.name.startsWith(`${shortSt.name}•`))))
    );
    if (fullMatch) {
      fullMatch.speechHits += shortSt.speechHits;
      fullMatch.actionHits += shortSt.actionHits;
      fullMatch.maleScore += shortSt.maleScore;
      fullMatch.femaleScore += shortSt.femaleScore;
      fullMatch.elderMaleScore += shortSt.elderMaleScore;
      fullMatch.elderFemaleScore += shortSt.elderFemaleScore;
      fullMatch.womanScore += shortSt.womanScore;
      fullMatch.loliScore += shortSt.loliScore;
      fullMatch.childScore += shortSt.childScore;
      fullMatch.boyScore += shortSt.boyScore;
      fullMatch.deepMaleScore += shortSt.deepMaleScore;
      mergedDrop.add(shortSt.name);
    }
  }

  // Minimum threshold scales slightly with book length to keep precision high
  const minTotalHits = total > 80 ? 3 : total > 15 ? 2 : 1;
  const verified = allStats
    .filter((s) => !mergedDrop.has(s.name))
    .filter((s) => s.speechHits >= 1 && s.speechHits + s.actionHits >= minTotalHits)
    .sort((a, b) => b.speechHits * 2 + b.actionHits - (a.speechHits * 2 + a.actionHits))
    .slice(0, 45);

  const malePool = ['male_young', 'male_deep', 'male_boy'];
  const femalePool = ['female_gentle', 'female_mature', 'female_woman', 'female_loli'];
  let mIdx = 0;
  let fIdx = 0;

  let finalList: BookCharacterVoice[] = [
    {
      name: '旁白 (Narrator)',
      roleType: 'narrator',
      voicePresetId: 'narrator_warm',
      mentions: chapters.length,
    },
  ];

  for (const st of verified) {
    const roleType = decideRoleType(st);
    let voicePresetId = roleTypeToDefaultPreset(roleType);
    if (roleType === 'male') {
      voicePresetId = malePool[mIdx % malePool.length];
      mIdx++;
    } else if (roleType === 'female') {
      voicePresetId = femalePool[fIdx % femalePool.length];
      fIdx++;
    }
    finalList.push({
      name: st.name,
      roleType,
      voicePresetId,
      mentions: st.speechHits + st.actionHits,
    });
  }

  // Pass 3: Optional AI Self-Check Pass (verifies real person names + refines exact gender/age)
  let usedAI = false;
  if (aiConfig.apiKey && verified.length > 0) {
    onProgress?.({
      currentChapter: total,
      totalChapters: total,
      stage: 'AI 自检角色真伪与性别校准中…',
      foundCount: finalList.length - 1,
    });
    try {
      const candidateListText = verified.map((v) => `${v.name}(出现${v.speechHits + v.actionHits}次)`).join('、');
      const prompt = `以下是从小说全文提取的候选角色列表：${candidateListText}。\n请自检过滤掉所有非人名词语（如动词、副词、代词、非角色词），只保留真实人物角色，并判断每位角色最准确的性别与年龄类型（仅限：male, deep_male, boy, female, mature_female, woman, loli, child, elder_male, elder_female）。仅返回 JSON 数组：[{"name":"角色名","roleType":"male"}]`;
      const params = {
        ...aiConfig,
        messages: [
          { role: 'system', content: '你是专业的小说人物校对助手。只输出合法 JSON 数组，不要多余解释。' },
          { role: 'user', content: prompt },
        ],
      };
      const res = window.reedenAPI ? await window.reedenAPI.aiChat(params) : await mobileAiChat(params);
      if (res.ok && res.content) {
        const jsonMatch = res.content.match(/\[[\s\S]*\]/);
        if (jsonMatch) {
          const arr = JSON.parse(jsonMatch[0]);
          if (Array.isArray(arr) && arr.length > 0) {
            const aiChecked: BookCharacterVoice[] = [finalList[0]];
            for (const item of arr) {
              if (!item?.name) continue;
              const orig = verified.find((v) => v.name === item.name);
              const rt = (item.roleType || 'male') as BookCharacterVoice['roleType'];
              aiChecked.push({
                name: String(item.name),
                roleType: rt,
                voicePresetId: roleTypeToDefaultPreset(rt),
                mentions: orig ? orig.speechHits + orig.actionHits : 1,
              });
            }
            finalList = aiChecked;
            usedAI = true;
          }
        }
      }
    } catch {
      // Keep verified offline result
    }
  }

  return { characters: finalList, usedAI };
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
    let matchedChar: BookCharacterVoice | null = null;
    for (const ch of namedChars) {
      if (para.includes(ch.name) || (ch.name.length === 3 && para.includes(ch.name.slice(1)))) {
        matchedChar = ch;
        break;
      }
    }
    if (matchedChar) lastSpeaker = matchedChar;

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

// Strict Standard Mandarin (zh-CN) Offline Voice Picker — explicitly blacklists Cantonese (zh-HK/Sinji), Taiwan (zh-TW/Meijia), and robotic novelty voices!
const BLOCKED_SYSTEM_VOICES =
  /sinji|meijia|zh-hk|zh_hk|zh-tw|zh_tw|cantonese|eddy|flo|reed|rocko|sandy|shelley|grandpa|grandma|bells|boing|bubbles|cellos|whisper|zarvox|trinoids|albert|bad news|bahh|deranged|good news|hysterical|jester|organ|superstar|wobble/i;

export function pickStrictMandarinSystemVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  const cleanZhCn = voices.filter(
    (v) =>
      (v.lang.toLowerCase() === 'zh-cn' || v.lang.toLowerCase() === 'zh_cn') &&
      !BLOCKED_SYSTEM_VOICES.test(`${v.name} ${v.lang}`)
  );
  // Prefer high-quality neural / enhanced Mandarin voices (Tingting / Siri / Xiaoxiao / Yunxi / Li-mu / Yu-shu)
  const preferred = cleanZhCn.find((v) => /tingting|siri|xiaoxiao|yunxi|yunjian|li-mu|yu-shu|enhanced|premium/i.test(v.name));
  return preferred || cleanZhCn[0] || null;
}

export function stopAllTtsPlayback() {
  window.speechSynthesis?.cancel();
  stopSharedAudio();
}

export { unlockAudioOnUserGesture };

/**
 * Synthesize & play a single segment using configured engine:
 * 1. offline_neural (Pre-bundled 3 HD VITS Mandarin Neural ONNX Models — Chaowen, Huayan, Xiaoya — 100% offline, zero OS robot voice!)
 * 2. azure (Official Azure Speech Neural REST API)
 * 3. openai_http (OpenAI / DeepSeek / Custom HTTP TTS)
 * 4. system (Strict zh-CN Standard Mandarin offline fallback)
 */
export async function playTtsSegment(
  text: string,
  preset: VoicePreset,
  ttsConfig: TtsEngineConfig,
  rateMultiplier: number,
  systemVoices: SpeechSynthesisVoice[]
): Promise<void> {
  const cleanText = text.trim();
  if (!cleanText) return;

  const ratePct = Math.round((rateMultiplier * preset.rateFactor - 1) * 100);
  const rateStr = `${ratePct >= 0 ? '+' : ''}${ratePct}%`;

  const effectiveProvider =
    !ttsConfig.provider || (ttsConfig.provider as string) === 'edge_neural'
      ? 'offline_neural'
      : ttsConfig.provider;

  // 1. Pre-bundled Offline VITS Neural Mandarin Models (Default!)
  if (effectiveProvider === 'offline_neural') {
    const wavBlob = await synthesizeOfflineNeuralWav({
      text: cleanText,
      modelId: preset.neuralModelId,
      rateMultiplier: rateMultiplier * preset.rateFactor,
      pitchRatio: preset.neuralPitchRatio,
      expressiveness: preset.expressiveness,
    });
    await playBlobWithSharedAudio(wavBlob);
    return;
  }

  // 2. Microsoft Azure Speech TTS
  if (effectiveProvider === 'azure' && ttsConfig.apiKey && ttsConfig.region) {
    const ssml = `<speak version='1.0' xml:lang='zh-CN'><voice name='${preset.azureVoice}'><prosody rate='${rateStr}' pitch='${preset.edgePitch}'>${cleanText.replace(/[<>&]/g, '')}</prosody></voice></speak>`;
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
      await playBlobWithSharedAudio(blob);
      return;
    }
  }

  // 3. OpenAI / DeepSeek / Custom HTTP TTS
  if (effectiveProvider === 'openai_http' && ttsConfig.apiKey && ttsConfig.endpoint) {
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
      await playBlobWithSharedAudio(blob);
      return;
    }
  }

  // 4. Strict zh-CN Standard Mandarin System Fallback (only if explicitly selected)
  await new Promise<void>((resolve) => {
    if (!window.speechSynthesis) {
      resolve();
      return;
    }
    const utter = new SpeechSynthesisUtterance(cleanText);
    const mandarinVoice = pickStrictMandarinSystemVoice(systemVoices);
    if (mandarinVoice) utter.voice = mandarinVoice;
    utter.lang = 'zh-CN';
    utter.pitch = preset.pitch;
    utter.rate = Math.max(0.5, Math.min(2.0, rateMultiplier * preset.rateFactor));
    utter.onend = () => resolve();
    utter.onerror = () => resolve();
    window.speechSynthesis.speak(utter);
  });
}
