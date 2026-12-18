import { AIConfig, BookCharacterVoice, ChapterItem, TtsEngineConfig } from '../types';
import { mobileAiChat } from './mobileStorage';
import {
  analyzeSentenceProsody,
  MOOD_LABELS,
  SentenceMood,
} from './ttsDspShared';
import {
  BundledNeuralModelId,
  cancelPendingTtsSynthesis,
  isNeuralModelReady,
  playBlobWithSharedAudio,
  prewarmNeuralModels,
  setTtsTelemetryListener,
  stopSharedAudio,
  synthesizeOfflineNeuralWav,
  TtsTelemetryEvent,
  unlockAudioOnUserGesture,
  VoiceDspProfile,
} from './offlineNeuralTts';

export { analyzeSentenceProsody, isNeuralModelReady, MOOD_LABELS, setTtsTelemetryListener };
export type { SentenceMood, TtsTelemetryEvent };

export interface VoicePreset {
  id: string;
  label: string;
  labelEn: string;
  roleType: BookCharacterVoice['roleType'];
  neuralModelId: BundledNeuralModelId;
  neuralSpeakerId?: number;
  neuralPitchRatio: number;
  expressiveness: number;
  dspProfile?: VoiceDspProfile;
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

/** 12 Built-in Offline VITS Neural Mandarin Voice Presets (powered by Fanchen-187 Multi-Speaker + Huayan 22kHz + Presbyphonia Aging DSP) */
export const VOICE_PRESETS: VoicePreset[] = [
  {
    id: 'narrator_warm',
    label: '女声旁白 · 凡尘清雅（温润自然普通话）',
    labelEn: 'Narrator · Fanchen Warm',
    roleType: 'narrator',
    neuralModelId: 'vits-zh-hf-fanchen-C',
    neuralSpeakerId: 47,
    neuralPitchRatio: 1.0,
    expressiveness: 1.0,
    dspProfile: 'none',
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
    id: 'narrator_huayan',
    label: '女声旁白 · 华妍情感（22kHz 温润故事感）',
    labelEn: 'Narrator · Huayan Expressive',
    roleType: 'narrator',
    neuralModelId: 'zh_CN-huayan-medium',
    neuralPitchRatio: 1.0,
    expressiveness: 1.08,
    dspProfile: 'none',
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
    label: '男声旁白 · 凡尘沉稳（高清标准男声）',
    labelEn: 'Male Narrator · Fanchen',
    roleType: 'narrator',
    neuralModelId: 'vits-zh-hf-fanchen-C',
    neuralSpeakerId: 60,
    neuralPitchRatio: 1.0,
    expressiveness: 0.92,
    dspProfile: 'none',
    pitch: 0.96,
    edgePitch: '+0Hz',
    rateFactor: 0.99,
    lang: 'zh-CN',
    azureVoice: 'zh-CN-YunyangNeural',
    volcVoice: 'BV700_V2_streaming',
    aliyunVoice: 'zhifeng_emo',
    pollyVoice: 'Zhiyu',
    openaiVoice: 'onyx',
  },
  {
    id: 'male_young',
    label: '青年男声 · 凡尘清朗（阳光清晰）',
    labelEn: 'Young Male · Fanchen',
    roleType: 'male',
    neuralModelId: 'vits-zh-hf-fanchen-C',
    neuralSpeakerId: 58,
    neuralPitchRatio: 1.0,
    expressiveness: 1.05,
    dspProfile: 'none',
    pitch: 0.98,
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
    label: '大叔/霸总 · 凡尘低沉（浑厚磁性）',
    labelEn: 'Deep Male · Fanchen Deep',
    roleType: 'deep_male',
    neuralModelId: 'vits-zh-hf-fanchen-C',
    neuralSpeakerId: 69,
    neuralPitchRatio: 0.95,
    expressiveness: 0.9,
    dspProfile: 'deep_male',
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
    label: '少年男声 · 凡尘少年（清朗朝气）',
    labelEn: 'Teen Boy · Fanchen Youth',
    roleType: 'boy',
    neuralModelId: 'vits-zh-hf-fanchen-C',
    neuralSpeakerId: 15,
    neuralPitchRatio: 1.04,
    expressiveness: 1.0,
    dspProfile: 'none',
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
    label: '温柔女声 · 凡尘柔雅（知性情感女主）',
    labelEn: 'Gentle Female · Fanchen',
    roleType: 'female',
    neuralModelId: 'vits-zh-hf-fanchen-C',
    neuralSpeakerId: 77,
    neuralPitchRatio: 1.0,
    expressiveness: 1.06,
    dspProfile: 'none',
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
    label: '御姐女声 · 凡尘清冷（干练高冷独立声线）',
    labelEn: 'Mature Female · Fanchen Cool',
    roleType: 'mature_female',
    neuralModelId: 'vits-zh-hf-fanchen-C',
    neuralSpeakerId: 80,
    neuralPitchRatio: 0.96,
    expressiveness: 0.92,
    dspProfile: 'cool_mature',
    pitch: 0.98,
    edgePitch: '-3Hz',
    rateFactor: 0.95,
    lang: 'zh-CN',
    azureVoice: 'zh-CN-XiaohanNeural',
    volcVoice: 'BV115_streaming',
    aliyunVoice: 'zhimiao_emo',
    pollyVoice: 'Joanna',
    openaiVoice: 'shimmer',
  },
  {
    id: 'female_woman',
    label: '热心妇女 · 凡尘爽朗（热情接地气独立声线）',
    labelEn: 'Warm Woman · Fanchen Lively',
    roleType: 'woman',
    neuralModelId: 'vits-zh-hf-fanchen-C',
    neuralSpeakerId: 57,
    neuralPitchRatio: 1.01,
    expressiveness: 1.12,
    dspProfile: 'warm_lively',
    pitch: 1.0,
    edgePitch: '-2Hz',
    rateFactor: 1.06,
    lang: 'zh-CN',
    azureVoice: 'zh-CN-XiaomoNeural',
    volcVoice: 'BV033_streaming',
    aliyunVoice: 'aiqi',
    pollyVoice: 'Zhiyu',
    openaiVoice: 'alloy',
  },
  {
    id: 'female_loli',
    label: '甜美少女/萝莉 · 凡尘少女（软萌清脆）',
    labelEn: 'Sweet Girl / Loli · Fanchen Youth',
    roleType: 'loli',
    neuralModelId: 'vits-zh-hf-fanchen-C',
    neuralSpeakerId: 6,
    neuralPitchRatio: 1.04,
    expressiveness: 1.08,
    dspProfile: 'none',
    pitch: 1.18,
    edgePitch: '+10Hz',
    rateFactor: 1.05,
    lang: 'zh-CN',
    azureVoice: 'zh-CN-XiaoyiNeural',
    volcVoice: 'BV061_streaming',
    aliyunVoice: 'zhimi_emo',
    pollyVoice: 'Ivy',
    openaiVoice: 'nova',
  },
  {
    id: 'child_cute',
    label: '可爱小孩 · 凡尘童声（童真活泼）',
    labelEn: 'Cute Child · Fanchen Kid',
    roleType: 'child',
    neuralModelId: 'vits-zh-hf-fanchen-C',
    neuralSpeakerId: 6,
    neuralPitchRatio: 1.12,
    expressiveness: 1.04,
    dspProfile: 'none',
    pitch: 1.24,
    edgePitch: '+14Hz',
    rateFactor: 1.05,
    lang: 'zh-CN',
    azureVoice: 'zh-CN-XiaoshuangNeural',
    volcVoice: 'BV051_streaming',
    aliyunVoice: 'jielidou',
    pollyVoice: 'Ivy',
    openaiVoice: 'shimmer',
  },
  {
    id: 'elder_grandpa',
    label: '慈祥老爷爷 · 凡尘老者（苍老沉稳干净）',
    labelEn: 'Grandpa · Elder Male',
    roleType: 'elder_male',
    neuralModelId: 'vits-zh-hf-fanchen-C',
    neuralSpeakerId: 69,
    neuralPitchRatio: 0.93,
    expressiveness: 1.02,
    dspProfile: 'elder_male',
    pitch: 0.78,
    edgePitch: '-12Hz',
    rateFactor: 0.84,
    lang: 'zh-CN',
    azureVoice: 'zh-CN-YunzeNeural',
    volcVoice: 'BV158_streaming',
    aliyunVoice: 'laotie',
    pollyVoice: 'Matthew',
    openaiVoice: 'onyx',
  },
  {
    id: 'elder_grandma',
    label: '和蔼老婆婆 · 凡尘老妪（苍老慈祥干净）',
    labelEn: 'Grandma · Elder Female',
    roleType: 'elder_female',
    neuralModelId: 'vits-zh-hf-fanchen-C',
    neuralSpeakerId: 80,
    neuralPitchRatio: 0.94,
    expressiveness: 1.02,
    dspProfile: 'elder_female',
    pitch: 0.9,
    edgePitch: '-8Hz',
    rateFactor: 0.85,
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

// Characters that almost NEVER appear in a real Chinese person's name (only true particles, pronouns, conjunctions & verbs — NEVER common given-name chars like 明/天/雨/风/大/小/高/长/静/花!)
const BAD_NAME_CHARS =
  /[不没很太最都也就才却又再还要会能想看听说问笑哭叹怒怕这那哪什么怎为因所虽但而且与和或被把将向往从在到给对比让叫使由自了着过吗呢吧啊呀答喊喝骂哼劝站坐走来去拿摆挥点摇皱抬低转起开闭睁眨咬哪谁怎啥咱俺俩]/;

const TITLE_ANCHOR_RE =
  /(爷爷|奶奶|婆婆|太爷|太婆|老太|老爷子|老爷|老汉|老头|阿公|阿婆|大爷|大娘|大婶|婶子|大叔|阿姨|夫人|小姐|公子|少爷|道长|大师|师父|师傅|先生|姑娘|丫头|嫂子|老板|村长|掌柜|捕头|将军|大人|王爷|公主|皇后|皇上|老祖|前辈|长老|宗主|掌门|师兄|师姐|师弟|师妹|队长|局长|所长|警官|医生|大夫|老师|校长|教授|主任|经理|老板娘)$/;

const TRAILING_ADVERB_RE =
  /(马上|立刻|连忙|急忙|忽然|突然|轻轻|冷冷|微微|淡淡|默默|不由|不禁|还是|已经|正要|起身|转身|抬头|低头|笑着|哭着|点点头|摇摇头|皱眉|叹气|开口|沉声|低声|轻声|冷声|大声|怒声|柔声|小声|高声|朗声|厉声|笑道|说道|问道|答道|喊道|叫道|叹道|怒道|冷道|喝道|忙道|急道|回道|接道|哼道|骂道|哭道|解释|提醒|反问|追问|嘀咕|嘟囔|喃喃|感叹|回应|补充|插嘴|调侃|吐槽|打趣|安慰|叮嘱|嘱咐|吩咐|此时|这时|闻言|见状|听罢)$/;

const TRAILING_SINGLE_VERB_RE = /[问说道笑喊叫叹怒冷喝忙急回答接哼骂哭听看想站坐走来去着了过的地得又再也都就才却还便乃遂]$/;

const LEADING_PREP_RE = /^(对|向|朝|给|和|跟|与|被|把|让|叫|见|看|听|问|拉|扶|帮|替|陪|等|找|喊|随|同|冲|望|盯|瞧|瞪|拍|推|拽|抱|牵|领|带|送|迎|追|拦|挡|护|救|杀|打|骂|劝|哄|逗|骗|瞒|躲|避|离|近|随)/;

const HARD_STOP_WORDS = new Set([
  '微笑', '冷笑', '苦笑', '大笑', '轻笑', '叹息', '叹气', '点头', '摇头', '皱眉', '沉默', '犹豫',
  '不用担心', '不由担心', '不用客气', '没关系', '不知道', '不明白', '不可能', '不应该', '忍不住',
  '众人', '大家', '村民', '有人', '那人', '此人', '来人', '旁人', '外人', '自己', '对方', '声音',
  '心里', '心中', '脑海', '目光', '眼神', '脸色', '神色', '表情', '话音', '此时', '这时', '那人',
  '下一刻', '片刻', '半晌', '良久', '随后', '接着', '然后', '于是', '不过', '但是', '虽然', '因为',
  '一个', '两个', '三个', '几个', '众人', '所有人', '每个人', '其他人', '别人', '他们', '她们', '我们',
  '你们', '咱们', '大家伙', '老百姓', '年轻人', '中年人', '老年人', '小孩子', '陌生人', '黑衣人',
  '马上', '立即', '立刻', '同时', '突然', '忽然', '果然', '自然', '本来', '原来', '其实', '确实',
  '方才', '刚才', '刚刚', '急忙', '连忙', '赶紧', '赶忙', '干脆', '何必', '何况', '何时', '何处',
  '何人', '万里', '千年', '百年', '当年', '往常', '平白', '古怪', '奇怪', '安稳', '安静', '安全',
  '容易', '难怪', '简直', '完全', '实在', '究竟', '毕竟', '终究', '索性', '干嘛', '怎么', '为何',
  '无非', '无非是', '林子', '树林', '石子', '石头', '金子', '银子', '钱财', '水里', '水上', '天上',
  '天下', '山上', '山下', '林中', '田里', '田间', '高处', '远处', '近处', '古人', '世人', '常人',
  '凡人', '活人', '死人', '坏人', '好人', '贵人', '美人', '女人', '男人', '老人', '小孩', '少年',
  '青年', '中年', '道士', '和尚', '大夫', '医生',
]);

function isTransliteratedForeignName(name: string): boolean {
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
  return name.length === 2 ? hits === 2 : hits / name.length >= 0.75;
}

const LEADING_DESC_PREFIX_RE =
  /^(?:这个|那个|这名|那名|小男孩|小男生|小女孩|小姑娘|小伙子|老爷子|老太太|老头子|年轻人|中年人|青年人|老太婆|少年|青年|中年|少女|姑娘|丫头|大叔|大婶|大爷|大娘|老汉|老头|老者|老妇|老妪|道长|大师|师父|师傅|先生|小姐|少爷|公子|队长|局长|所长|警官|医生|老板|村长|掌柜|看着|望着|盯着|瞧着|瞪着|对着|向着|朝着|拉着|扶着)/;

function cleanCandidateName(raw: string): string {
  let name = raw.trim();
  // Strip trailing 2-char adverbs/speech verbs repeatedly
  for (let i = 0; i < 3; i++) {
    const next = name.replace(TRAILING_ADVERB_RE, '').trim();
    if (next === name || next.length < 2) break;
    name = next;
  }
  // Strip trailing single-char verb/particle (fixes "赵毅问" -> "赵毅", "李追远说" -> "李追远")
  while (name.length >= 3 && TRAILING_SINGLE_VERB_RE.test(name) && !TITLE_ANCHOR_RE.test(name)) {
    name = name.slice(0, -1);
  }
  // Strip leading descriptor/title/action ("小男孩李追远" -> "李追远", "青年谭文彬" -> "谭文彬")
  if (name.length >= 4 && !TITLE_ANCHOR_RE.test(name)) {
    const stripped = name.replace(LEADING_DESC_PREFIX_RE, '');
    if (
      stripped !== name &&
      (stripped.length === 2 || stripped.length === 3) &&
      (SURNAMES.has(stripped[0]) || COMPOUND_SURNAMES.some((cs) => stripped.startsWith(cs))) &&
      !BAD_NAME_CHARS.test(stripped)
    ) {
      name = stripped;
    }
  }
  // Strip leading preposition/verb when followed by a valid 2-3 char surname name (fixes "对赵毅" -> "赵毅")
  if (name.length >= 3 && LEADING_PREP_RE.test(name) && !TITLE_ANCHOR_RE.test(name)) {
    const stripped = name.slice(1);
    if (
      (stripped.length === 2 || stripped.length === 3) &&
      (SURNAMES.has(stripped[0]) || COMPOUND_SURNAMES.some((cs) => stripped.startsWith(cs))) &&
      !BAD_NAME_CHARS.test(stripped)
    ) {
      name = stripped;
    }
  }
  return name;
}

function isValidChineseCharacterName(name: string): boolean {
  if (!name || name.length < 2 || name.length > 7) return false;
  if (HARD_STOP_WORDS.has(name)) return false;
  if (/^[一二三四五六七八九十百千第章节回]/.test(name)) return false;

  // 1. Transliterated foreign names
  if (isTransliteratedForeignName(name)) return true;

  if (name.length > 4) return false;

  // 2. Explicit title/kinship names like "李大爷", "王婆婆", "张道长", "老李头", "太爷"
  if (TITLE_ANCHOR_RE.test(name)) {
    const prefix = name.replace(TITLE_ANCHOR_RE, '');
    if (!prefix || (prefix.length <= 2 && !BAD_NAME_CHARS.test(prefix))) return true;
  }
  if (
    /^[老小阿大][李王张刘陈杨黄赵周吴徐孙马朱胡郭何高林罗郑梁谢宋唐许韩冯邓曹彭曾肖田董袁潘于蒋蔡余杜叶程苏魏吕丁任沈姚卢姜崔钟谭陆汪范金石廖贾夏韦付方白邹孟熊秦邱江尹薛闫段雷侯龙史陶黎贺顾毛郝龚邵万钱严覃武戴莫孔向汤]/.test(
      name
    )
  ) {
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
  matureFemaleScore: number;
  loliScore: number;
  childScore: number;
  boyScore: number;
  youngMaleScore: number;
  deepMaleScore: number;
  youngerBias: number;
  ageSamples: number[];
}

function parseChineseAge(raw: string): number | null {
  if (/^\d+$/.test(raw)) {
    const n = parseInt(raw, 10);
    return n >= 2 && n <= 120 ? n : null;
  }
  const map: Record<string, number> = {
    一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9,
  };
  if (raw === '十') return 10;
  if (raw.startsWith('十') && raw.length === 2 && map[raw[1]]) return 10 + map[raw[1]];
  if (raw.endsWith('十') && raw.length === 2 && map[raw[0]]) return map[raw[0]] * 10;
  if (raw.length === 3 && raw[1] === '十' && map[raw[0]] && map[raw[2]]) {
    return map[raw[0]] * 10 + map[raw[2]];
  }
  if (raw.length === 1 && map[raw]) return map[raw];
  return null;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * High-precision subject-bound context scorer:
 * - Strictly separates NARRATION from QUOTED DIALOGUE so addressing "太爷/爷爷/婆婆" inside a quote
 *   never misclassifies a young protagonist as an elder!
 * - Extracts exact ages, direct appositives, same-clause pronouns, and speaker self-references.
 */
function scoreContext(
  stats: CandidateStats,
  fullText: string,
  matchIndex: number,
  name: string,
  spokenQuote?: string
) {
  // Extract local sentence/narration around matchIndex, stripping all quoted dialogue!
  const winStart = Math.max(0, matchIndex - 32);
  const winEnd = Math.min(fullText.length, matchIndex + name.length + 42);
  const rawWin = fullText.slice(winStart, winEnd);
  const narrationOnly = rawWin.replace(/“[^”]*”|"[^"]*"|「[^」]*」/g, ' ');

  // Same-clause text right after NAME (stop at sentence boundary or opening quote)
  const rawAfter = fullText.slice(matchIndex + name.length, Math.min(fullText.length, matchIndex + name.length + 30));
  const clauseAfter = rawAfter.split(/[。！？\n“"「]/)[0] || '';
  const clauseBefore = fullText
    .slice(Math.max(0, matchIndex - 20), matchIndex)
    .split(/[。！？\n”"」]/)
    .pop() || '';

  // 1. Immediate same-clause pronoun after NAME (strongest gender signal, zero cross-sentence bleed!)
  const firstHe = clauseAfter.indexOf('他');
  const firstShe = clauseAfter.indexOf('她');
  if (firstHe !== -1 && (firstShe === -1 || firstHe < firstShe) && firstHe < 22) {
    stats.maleScore += 6;
  } else if (firstShe !== -1 && (firstHe === -1 || firstShe < firstHe) && firstShe < 22) {
    stats.femaleScore += 6;
  }

  // 2. Direct appositive descriptors immediately before/after NAME (subject-bound!)
  if (/(小男孩|小男生|小娃|男童|孩童|小孩|幼童|小孩子|娃娃|小学生)$/.test(clauseBefore) || /^(?:这|那|是|还是)?个?(?:小男孩|小男生|小娃|男童|孩童|小孩|幼童|小孩子|娃娃)/.test(clauseAfter)) {
    stats.childScore += 22;
    if (/男孩|男生|男童/.test(clauseBefore + clauseAfter)) stats.maleScore += 8;
  }
  if (/(少年|小伙子?|小哥|高中生|初中生|师弟|少爷|公子)$/.test(clauseBefore) || /^(?:这|那|是)?个?(?:少年|小伙子?|小哥|高中生|初中生|师弟|少爷|公子)/.test(clauseAfter)) {
    stats.boyScore += 18;
    stats.maleScore += 8;
  }
  if (/(青年|年轻人|男青年|小青年|大学生)$/.test(clauseBefore) || /^(?:这|那|是)?个?(?:青年|年轻人|男青年|小青年|大学生)/.test(clauseAfter)) {
    stats.youngMaleScore += 18;
    stats.maleScore += 6;
  }
  if (/(中年男人?|中年男子|大叔|壮汉|大汉|汉子|糙汉)$/.test(clauseBefore) || /^(?:这|那|是)?个?(?:中年男人?|中年男子|大叔|壮汉|大汉|汉子)/.test(clauseAfter)) {
    stats.deepMaleScore += 18;
    stats.maleScore += 8;
  }
  if (/(老爷子|老汉|老头子?|老者|老先生|老丈|老翁|老农|老爷爷|老道|太爷|爷爷)$/.test(clauseBefore) || /^(?:这|那|是)?个?(?:老爷子|老汉|老头子?|老者|老先生|老丈|老翁|老农|老爷爷)/.test(clauseAfter)) {
    stats.elderMaleScore += 22;
    stats.maleScore += 8;
  }
  if (/(老太太|老妇人?|老妪|老婆婆|阿婆|奶奶|太婆)$/.test(clauseBefore) || /^(?:这|那|是)?个?(?:老太太|老妇人?|老妪|老婆婆|阿婆)/.test(clauseAfter)) {
    stats.elderFemaleScore += 22;
    stats.femaleScore += 8;
  }
  if (/(中年妇女|妇女|妇人|大婶|婶子|大娘|嫂子|少妇|阿姨)$/.test(clauseBefore) || /^(?:这|那|是)?个?(?:中年妇女|妇女|妇人|大婶|婶子|大娘|嫂子|少妇|阿姨)/.test(clauseAfter)) {
    stats.womanScore += 18;
    stats.femaleScore += 8;
  }
  if (/(小女孩|小姑娘|小丫头|萝莉|少女|女童|姑娘|丫头)$/.test(clauseBefore) || /^(?:这|那|是)?个?(?:小女孩|小姑娘|小丫头|萝莉|少女|女童|姑娘|丫头)/.test(clauseAfter)) {
    stats.loliScore += 18;
    stats.femaleScore += 8;
  }
  if (/(御姐|女强人|女老板|冷艳女子|成熟女子|知性女子)$/.test(clauseBefore) || /^(?:这|那|是)?个?(?:御姐|女强人|女老板|冷艳女子|成熟女子)/.test(clauseAfter)) {
    stats.matureFemaleScore += 18;
    stats.femaleScore += 8;
  }

  // 3. Exact numeric/Chinese age extraction bound to NAME in narration
  const ageMatch = clauseAfter.match(
    /^[^，。！？\n]{0,10}?(?:今年|年仅|才|刚|不过|约莫|大概|也就|满打满算)?([0-9一二两三四五六七八九十]{1,3})(?:来|多|几|出头)?岁/
  );
  if (ageMatch) {
    const age = parseChineseAge(ageMatch[1]);
    if (age !== null) {
      stats.ageSamples.push(age);
      if (age <= 12) stats.childScore += 32;
      else if (age <= 18) {
        stats.boyScore += 24;
        stats.loliScore += 18;
      } else if (age <= 32) {
        stats.youngMaleScore += 24;
      } else if (age <= 54) {
        stats.deepMaleScore += 22;
        stats.womanScore += 22;
      } else {
        stats.elderMaleScore += 32;
        stats.elderFemaleScore += 32;
      }
    }
  }

  // 4. Close-range narration-only physical/life-stage cues (never from inside quotes!)
  if (/背着书包|上小学|读小学|稚嫩|童声|奶声奶气|小短腿|踮起脚|仰起小脸/.test(clauseAfter)) {
    stats.childScore += 10;
  }
  if (/白发苍苍|满头白发|花白胡须|白胡子|拄着拐杖|佝偻|颤巍巍|步履蹒跚|苍老/.test(clauseAfter)) {
    stats.elderMaleScore += 12;
    stats.elderFemaleScore += 12;
  }
  if (/长发|秀发|裙摆|娇躯|俏脸|纤手|美眸|红唇|妩媚|娇声|秀美/.test(clauseAfter)) {
    stats.femaleScore += 6;
  }
  if (/胡须|胡子|喉结|魁梧|粗犷|宽厚|剑眉|阳刚/.test(clauseAfter)) {
    stats.maleScore += 6;
    if (/胡须|胡子|魁梧|粗犷/.test(clauseAfter)) stats.deepMaleScore += 6;
  }
  if (/小伙|英俊|帅气|阳光|清秀/.test(clauseAfter)) {
    stats.youngMaleScore += 5;
  }
  if (/冷艳|高挑|干练|御姐|气场|高跟鞋|红唇/.test(clauseAfter)) {
    stats.matureFemaleScore += 6;
    stats.femaleScore += 4;
  }

  // 5. Speaker's OWN quoted speech: self-references & kinship direction!
  if (spokenQuote) {
    if (/老夫|老朽|老头子我|老汉我|我这把老骨头/.test(spokenQuote)) {
      stats.elderMaleScore += 22;
      stats.maleScore += 10;
    }
    if (/老婆子|老身|老太太我/.test(spokenQuote)) {
      stats.elderFemaleScore += 22;
      stats.femaleScore += 10;
    }
    if (/本姑娘|小女子|奴家/.test(spokenQuote)) {
      stats.loliScore += 12;
      stats.femaleScore += 10;
    }
    if (/老娘|本小姐/.test(spokenQuote)) {
      stats.matureFemaleScore += 8;
      stats.femaleScore += 8;
    }
    // Calling someone 太爷/爷爷/奶奶/阿公/阿婆/叔/婶/伯/姨 in OWN speech means speaker is YOUNGER!
    if (/太爷|爷爷|奶奶|外公|外婆|阿公|阿婆|太婆/.test(spokenQuote)) {
      stats.youngerBias += 4;
    } else if (/爸|妈|爹|娘|叔叔|阿姨|伯伯|大爷|大娘|大婶|师父|老师/.test(spokenQuote)) {
      stats.youngerBias += 2;
    }
  }

  // Subtle narration cue if narration (outside quotes) mentions gender near NAME
  if (/(?:那名|这位|这个)(?:男子|男人|青年|少年|男孩)/.test(narrationOnly)) {
    stats.maleScore += 3;
  } else if (/(?:那名|这位|这个)(?:女子|女人|女孩|少女|姑娘|妇人)/.test(narrationOnly)) {
    stats.femaleScore += 3;
  }
}

function decideRoleType(s: CandidateStats): BookCharacterVoice['roleType'] {
  // 1. Explicit name-based title overrides (100% certain)
  if (/爷爷|老爷子|老汉|老头|太爷|阿公|老丈|老翁|老道/.test(s.name)) return 'elder_male';
  if (/婆婆|奶奶|老太|阿婆|太婆|老妪/.test(s.name)) return 'elder_female';
  if (/大婶|婶子|大娘|嫂子|夫人|太太|阿姨|老板娘|妇女/.test(s.name)) return 'woman';
  if (/丫头|姑娘|小姐|妹妹|萝莉|师妹/.test(s.name)) return 'loli';
  if (/小孩|男童|小娃|娃娃/.test(s.name)) return 'child';
  if (/大叔|大爷|掌门|宗主|将军|老爷|村长|掌柜|道长|大师|师父|师傅|长老|老祖|前辈/.test(s.name)) {
    return 'deep_male';
  }
  if (/少爷|公子|师弟|小哥/.test(s.name)) return 'boy';
  if (/师姐|姐姐/.test(s.name)) return 'mature_female';

  // 2. Determine gender (pronouns + descriptors + weak given-name prior tie-breaker)
  const given = s.name.slice(1);
  let fScore = s.femaleScore;
  let mScore = s.maleScore;
  if (/[莲英芳秀兰梅菊琴雪霜月婉瑶琳静婷娜薇妮嫣柔蓉菁雯倩桂翠花娟娥娇丽美萍莉莎娅黛芙蕾露丝玉珠莹珍瑶琪]/.test(given)) {
    fScore += 4;
  }
  if (/[强伟刚军勇猛虎龙涛江海山峰磊鹏辉豪杰建国维汉三江铁柱夫德克尔特斯雷森彬毅远平明志博浩宇轩辰铭]/.test(given)) {
    mScore += 3;
  }
  const isFemale = fScore > mScore;

  // 3. Direct median age override if exact ages were extracted from text!
  if (s.ageSamples.length > 0) {
    const sortedAges = [...s.ageSamples].sort((a, b) => a - b);
    const medianAge = sortedAges[Math.floor(sortedAges.length / 2)];
    if (medianAge <= 12) return 'child';
    if (medianAge <= 18) return isFemale ? 'loli' : 'boy';
    if (medianAge <= 33) return isFemale ? 'female' : 'male';
    if (medianAge <= 55) return isFemale ? 'woman' : 'deep_male';
    return isFemale ? 'elder_female' : 'elder_male';
  }

  const totalMentions = Math.max(1, s.speechHits + s.actionHits);
  // Penalize elder score strongly when character frequently addresses elders (太爷/爷爷/奶奶)
  const effectiveElderMale = Math.max(0, s.elderMaleScore - s.youngerBias * 1.5);
  const effectiveElderFemale = Math.max(0, s.elderFemaleScore - s.youngerBias * 1.5);
  const elderMinThreshold = Math.max(18, totalMentions * 0.25);

  if (isFemale) {
    if (s.childScore >= 18 && s.childScore > s.loliScore && s.childScore > s.womanScore && s.childScore > effectiveElderFemale) {
      return 'child';
    }
    if (effectiveElderFemale >= elderMinThreshold && effectiveElderFemale > s.womanScore * 1.4 && effectiveElderFemale > s.loliScore * 1.4) {
      return 'elder_female';
    }
    if (s.womanScore >= 16 && s.womanScore > s.loliScore * 1.2 && s.womanScore > s.matureFemaleScore) {
      return 'woman';
    }
    if (s.matureFemaleScore >= 14 && s.matureFemaleScore >= s.loliScore) {
      return 'mature_female';
    }
    if (s.loliScore >= 14 && s.loliScore > s.womanScore) {
      return 'loli';
    }
    return 'female';
  } else {
    // Child boy vs Teen boy vs Young man vs Deep/Middle-aged man vs Grandpa
    if (s.childScore >= 18 && s.childScore >= s.boyScore && s.childScore > s.deepMaleScore && s.childScore > effectiveElderMale) {
      return 'child';
    }
    if (effectiveElderMale >= elderMinThreshold && effectiveElderMale > s.deepMaleScore * 1.4 && effectiveElderMale > s.youngMaleScore * 1.4 && effectiveElderMale > s.boyScore * 1.4 && effectiveElderMale > s.childScore * 1.4) {
      return 'elder_male';
    }
    if (s.boyScore >= 14 && s.boyScore > s.deepMaleScore && s.boyScore > s.youngMaleScore) {
      return 'boy';
    }
    if (s.deepMaleScore >= 16 && s.deepMaleScore > s.youngMaleScore * 1.3 && s.deepMaleScore > s.boyScore * 1.3 && s.deepMaleScore > s.childScore * 1.3) {
      return 'deep_male';
    }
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
 * Batched Full-Book Character Analyzer with Narration/Quote Separation, Exact Age Extraction,
 * Verb-Contamination Pruning, Alias Merging & Normalized Context Scoring.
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
        matureFemaleScore: 0,
        loliScore: 0,
        childScore: 0,
        boyScore: 0,
        youngMaleScore: 0,
        deepMaleScore: 0,
        youngerBias: 0,
        ageSamples: [],
      };
      candidates.set(name, s);
    }
    return s;
  };

  // Pattern 1: Pre-quote explicit speech attribution (non-greedy name capture prevents "赵毅问" + "道："!)
  const speechRe =
    /(?:^|[，。！？；：、“”"\n\s])([\u4e00-\u9fff·•]{2,6}?)(?:此时|这时|闻言|见状|听罢|马上|立刻|连忙|急忙|忽然|突然|轻轻|冷冷|微微|淡淡|默默|低声|轻声|沉声|冷声|大声|怒声|柔声|小声|笑着|哭着|点点头|摇摇头)?(?:说道|笑道|问道|答道|喊道|叫道|叹道|怒道|冷道|喝道|忙道|急道|回道|接道|冷笑道|微笑道|开口道|点头道|摇头道|哼道|骂道|哭道|解释道|嘱咐道|叮嘱道|吩咐道|提醒道|感叹道|反问道|追问道|喃喃道|嘀咕道|嘟囔道|插嘴道|补充道|回应道|调侃道|吐槽道|打趣道|安慰道|劝道|惊道|喜道|奇道|疑道|怒喝道|低喝道|轻笑道|苦笑道|大笑道|缓缓道|淡淡道|诧异道|愕然道|语重心长道|疑惑道|激动道|无奈道|平静道|严肃道|认真道|幽幽道|迟疑道|脱口道|轻声道|低声道|沉声道|大声道|小声道|冷声道|柔声道|朗声道|厉声道|说道：|问道：|笑道：|开口：|解释：|回应：|提醒：|反问：|追问：|嘀咕：|喃喃：|道：|说：|问：|喊：|叫：)/g;

  // Fallback for adverbial "<Name><1-4字>道：“" when not covered by fixed speechRe list
  const advSpeechQuoteRe =
    /(?:^|[，。！？；：、“”"\n\s])([\u4e00-\u9fff·•]{2,4}?)[\u4e00-\u9fff]{1,4}?道[：:]\s*([“"「][^”"」]{1,120}[”"」])/g;

  // Pattern 2: Direct Colon-Quote attribution (e.g. "赵毅：“……”" or "谭文彬：“……”")
  const colonQuoteRe = /(?:^|[，。！？；\n\s])([\u4e00-\u9fff·•]{2,5}?)[：:]\s*([“"「][^”"」]{1,120}[”"」])/g;

  // Pattern 3: Post-quote attribution (e.g. "“……”李追远开口。" / "“……”谭文彬笑了笑。")
  const postQuoteRe =
    /([“"「][^”"」]{1,120}[”"」])\s*([\u4e00-\u9fff·•]{2,5}?)(?:说道|笑道|问道|答道|开口|解释|提醒|反问|追问|嘀咕|嘟囔|喃喃|感叹|回应|补充|插嘴|笑了笑|点了点头|摇了摇头|叹了口气|哼了一声|冷哼一声|皱了皱眉|说|问|道)(?=[，。！？；\n\s]|$)/g;

  // Pattern 4: Subject action pattern for cross-verification
  const actionRe =
    /(?:^|[，。！？；\n\s])([\u4e00-\u9fff·•]{2,5}?)(?:点了点头|摇了摇头|皱了皱眉|叹了口气|站起身|转过身|抬起头|低下头|看了看|走过来|走进来|笑了笑|愣了一下|心里一惊|心中一动|眯起眼|摆了摆手|撇了撇嘴|醒了|听到这话|坐起|伸手|摸了摸|拿出|打开门|眉毛一挑|放手术台上|推入病房)/g;

  // English dialogue pattern
  const enRe =
    /\b((?:Mr\.|Mrs\.|Miss|Dr\.)?\s*[A-Z][a-z]{2,15})\s+(?:said|replied|asked|cried|whispered|answered|exclaimed|returned)\b/g;

  // Pass 1: Batched scan across ALL chapters
  for (let start = 0; start < total; start += BATCH_SIZE) {
    const end = Math.min(total, start + BATCH_SIZE);
    onProgress?.({
      currentChapter: end,
      totalChapters: total,
      stage: `正在深度扫描第 ${start + 1}–${end} / ${total} 章…`,
      foundCount: candidates.size,
    });

    for (let i = start; i < end; i++) {
      const text = chapters[i].plainText || '';
      if (!text) continue;

      let m: RegExpExecArray | null;
      const speechMatchedStarts = new Set<number>();
      speechRe.lastIndex = 0;
      while ((m = speechRe.exec(text)) !== null) {
        const name = cleanCandidateName(m[1]);
        if (!isValidChineseCharacterName(name)) continue;
        const st = getOrCreate(name);
        st.speechHits += 1;
        const namePos = m.index + m[0].indexOf(name);
        speechMatchedStarts.add(namePos >= 0 ? namePos : m.index);
        // Grab the quote immediately following this speech attribution if present
        const afterVerb = text.slice(m.index + m[0].length, m.index + m[0].length + 140);
        const qm = afterVerb.match(/^\s*[“"「]([^”"」]{1,120})[”"」]/);
        scoreContext(st, text, namePos >= 0 ? namePos : m.index, name, qm?.[1]);
      }

      advSpeechQuoteRe.lastIndex = 0;
      while ((m = advSpeechQuoteRe.exec(text)) !== null) {
        const name = cleanCandidateName(m[1]);
        if (!isValidChineseCharacterName(name)) continue;
        const namePos = m.index + m[0].indexOf(name);
        if (speechMatchedStarts.has(namePos >= 0 ? namePos : m.index)) continue;
        const st = getOrCreate(name);
        st.speechHits += 1;
        scoreContext(st, text, namePos >= 0 ? namePos : m.index, name, m[2]);
      }

      colonQuoteRe.lastIndex = 0;
      while ((m = colonQuoteRe.exec(text)) !== null) {
        const name = cleanCandidateName(m[1]);
        if (!isValidChineseCharacterName(name)) continue;
        const st = getOrCreate(name);
        st.speechHits += 1;
        const namePos = m.index + m[0].indexOf(name);
        scoreContext(st, text, namePos >= 0 ? namePos : m.index, name, m[2]);
      }

      postQuoteRe.lastIndex = 0;
      while ((m = postQuoteRe.exec(text)) !== null) {
        const name = cleanCandidateName(m[2]);
        if (!isValidChineseCharacterName(name)) continue;
        const st = getOrCreate(name);
        st.speechHits += 1;
        const namePos = m.index + m[0].indexOf(name, m[1].length);
        scoreContext(st, text, namePos >= 0 ? namePos : m.index, name, m[1]);
      }

      actionRe.lastIndex = 0;
      while ((m = actionRe.exec(text)) !== null) {
        const name = cleanCandidateName(m[1]);
        if (!isValidChineseCharacterName(name)) continue;
        const st = getOrCreate(name);
        st.actionHits += 1;
        const namePos = m.index + m[0].indexOf(name);
        scoreContext(st, text, namePos >= 0 ? namePos : m.index, name);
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

    await new Promise((r) => window.setTimeout(r, 0));
  }

  // Pass 2: Self-Check, Contamination Pruning & Alias Merging
  onProgress?.({
    currentChapter: total,
    totalChapters: total,
    stage: '自检去伪、清理动词粘连、合并别名与年龄性别校准中…',
    foundCount: candidates.size,
  });

  const mergeStatsInto = (target: CandidateStats, source: CandidateStats) => {
    target.speechHits += source.speechHits;
    target.actionHits += source.actionHits;
    target.maleScore += source.maleScore;
    target.femaleScore += source.femaleScore;
    target.elderMaleScore += source.elderMaleScore;
    target.elderFemaleScore += source.elderFemaleScore;
    target.womanScore += source.womanScore;
    target.matureFemaleScore += source.matureFemaleScore;
    target.loliScore += source.loliScore;
    target.childScore += source.childScore;
    target.boyScore += source.boyScore;
    target.youngMaleScore += source.youngMaleScore;
    target.deepMaleScore += source.deepMaleScore;
    target.youngerBias += source.youngerBias;
    target.ageSamples.push(...source.ageSamples);
  };

  const allStats = Array.from(candidates.values());
  const mergedDrop = new Set<string>();

  const PREFIX_CONTAM_RE =
    /^[左右前后上下内外老小大见听看问叫找等跟和对向给被把让连只就才都也又再还却便则乃因为以于从自在到着了过]/;

  // 2a. Merge verb/adverb-contaminated & prefix-contaminated variants (e.g. "赵毅问" -> "赵毅", "左赵毅" -> "赵毅")
  for (const cand of allStats) {
    if (cand.name.length >= 3 && !TITLE_ANCHOR_RE.test(cand.name)) {
      const candTotal = cand.speechHits + cand.actionHits;

      // Trailing contamination ("赵毅问" -> "赵毅")
      const prefix2 = cand.name.slice(0, 2);
      const base2 = candidates.get(prefix2);
      if (base2 && base2 !== cand && base2.speechHits + base2.actionHits >= Math.max(3, candTotal * 2)) {
        mergeStatsInto(base2, cand);
        mergedDrop.add(cand.name);
        continue;
      }

      // Leading prefix contamination ("左赵毅" -> "赵毅", "见李追远" -> "李追远")
      const suffix2 = cand.name.slice(-2);
      const baseSuffix2 = candidates.get(suffix2);
      if (
        cand.name.length === 3 &&
        baseSuffix2 &&
        baseSuffix2 !== cand &&
        SURNAMES.has(suffix2[0])
      ) {
        const suffixTotal = baseSuffix2.speechHits + baseSuffix2.actionHits;
        if (
          suffixTotal >= Math.max(3, candTotal * 2) ||
          (PREFIX_CONTAM_RE.test(cand.name) && suffixTotal >= candTotal)
        ) {
          mergeStatsInto(baseSuffix2, cand);
          mergedDrop.add(cand.name);
          continue;
        }
      }

      if (cand.name.length >= 4) {
        const prefix3 = cand.name.slice(0, 3);
        const base3 = candidates.get(prefix3);
        if (base3 && base3 !== cand && base3.speechHits + base3.actionHits >= Math.max(3, candTotal * 2)) {
          mergeStatsInto(base3, cand);
          mergedDrop.add(cand.name);
          continue;
        }
        const suffix3 = cand.name.slice(-3);
        const baseSuffix3 = candidates.get(suffix3);
        if (
          baseSuffix3 &&
          baseSuffix3 !== cand &&
          (baseSuffix3.speechHits + baseSuffix3.actionHits >= Math.max(3, candTotal * 2) ||
            (PREFIX_CONTAM_RE.test(cand.name) && baseSuffix3.speechHits + baseSuffix3.actionHits >= candTotal))
        ) {
          mergeStatsInto(baseSuffix3, cand);
          mergedDrop.add(cand.name);
          continue;
        }
      }
    }
  }

  // 2b. Merge Chinese given-name aliases ("追远" -> "李追远") only when the full name has strong independent frequency!
  const fullNames = allStats.filter(
    (s) =>
      !mergedDrop.has(s.name) &&
      (s.name.length === 3 || s.name.includes('·') || s.name.includes('•')) &&
      s.speechHits + s.actionHits >= 2
  );

  for (const shortSt of allStats) {
    if (mergedDrop.has(shortSt.name)) continue;
    if (shortSt.name.includes('·') || shortSt.name.includes('•')) continue;
    const shortTotal = shortSt.speechHits + shortSt.actionHits;
    const fullMatch = fullNames.find((full) => {
      if (full.name === shortSt.name) return false;
      const fullTotal = full.speechHits + full.actionHits;
      if (shortSt.name.length === 2 && full.name.length === 3 && full.name.endsWith(shortSt.name)) {
        // Protect real 2-char names like "赵毅" from being swallowed by rare prefix accidents like "左赵毅"
        return fullTotal >= Math.max(3, Math.ceil(shortTotal * 0.3));
      }
      return (
        (full.name.includes('·') || full.name.includes('•')) &&
        (full.name.startsWith(`${shortSt.name}·`) || full.name.startsWith(`${shortSt.name}•`))
      );
    });
    if (fullMatch) {
      mergeStatsInto(fullMatch, shortSt);
      mergedDrop.add(shortSt.name);
    }
  }

  // 2b-extra: Low-frequency suspect cleanup in long books (drop or merge rare accidental 3-char collisions with high-freq chars)
  if (total > 100) {
    for (const s of allStats) {
      if (mergedDrop.has(s.name)) continue;
      const sTotal = s.speechHits + s.actionHits;
      if (sTotal < 4 && s.name.length >= 3 && !TITLE_ANCHOR_RE.test(s.name)) {
        const highHead = candidates.get(s.name.slice(0, 2));
        const highTail = candidates.get(s.name.slice(-2));
        if (highHead && !mergedDrop.has(highHead.name) && highHead.speechHits + highHead.actionHits >= 10) {
          mergeStatsInto(highHead, s);
          mergedDrop.add(s.name);
        } else if (highTail && !mergedDrop.has(highTail.name) && highTail.speechHits + highTail.actionHits >= 10) {
          mergeStatsInto(highTail, s);
          mergedDrop.add(s.name);
        }
      }
    }
  }

  // Pass 2c: Extra targeted age/gender sweep for top characters across the book (finds ages even in non-dialogue narration!)
  const minTotalHits = total > 200 ? 3 : total > 30 ? 2 : 1;
  const verified = allStats
    .filter((s) => !mergedDrop.has(s.name))
    .filter(
      (s) =>
        (s.speechHits >= 1 && s.speechHits + s.actionHits >= minTotalHits) ||
        (total <= 5 &&
          s.actionHits >= 2 &&
          (s.name.length === 3 || SURNAMES.has(s.name[0]) || COMPOUND_SURNAMES.some((cs) => s.name.startsWith(cs))))
    )
    .sort((a, b) => b.speechHits * 2 + b.actionHits - (a.speechHits * 2 + a.actionHits))
    .slice(0, 180);

  // Quick age/descriptor pass over first 40 chapters (where protagonists' ages & identities are introduced!)
  const topForAgePass = verified.slice(0, 35);
  if (topForAgePass.length > 0) {
    const introChapters = chapters.slice(0, Math.min(total, 60));
    const introText = introChapters.map((c) => c.plainText || '').join('\n');
    const cleanIntro = introText.replace(/“[^”]*”|"[^"]*"|「[^」]*」/g, ' ');
    for (const st of topForAgePass) {
      const esc = escapeRegExp(st.name);
      const ageRe = new RegExp(
        `${esc}[^，。！？\\n]{0,12}?(?:今年|年仅|才|刚|不过|约莫|大概|也就)?([0-9一二两三四五六七八九十]{1,3})(?:来|多|几|出头)?岁`,
        'g'
      );
      let am: RegExpExecArray | null;
      while ((am = ageRe.exec(cleanIntro)) !== null) {
        const age = parseChineseAge(am[1]);
        if (age !== null) st.ageSamples.push(age);
      }
      // Also check direct role definitions in intro narration (e.g. "李追远还是个孩子", "谭文彬是个年轻人")
      const defRe = new RegExp(
        `${esc}[^，。！？\\n]{0,8}?(?:是个|还是个|本是|不过是个|只是个)(小男孩|小男生|小孩子?|男孩|少年|青年|年轻人|小伙子?|小姑娘|小女孩|少女|姑娘|中年人?|大叔|大婶|老头|老者|老太太|婆婆)`,
        'g'
      );
      let dm: RegExpExecArray | null;
      while ((dm = defRe.exec(cleanIntro)) !== null) {
        const role = dm[1];
        if (/小男孩|小男生|小孩子?|男孩/.test(role)) st.childScore += 30;
        else if (/少年/.test(role)) st.boyScore += 25;
        else if (/青年|年轻人|小伙子?/.test(role)) st.youngMaleScore += 25;
        else if (/小姑娘|小女孩|少女|姑娘/.test(role)) {
          st.loliScore += 25;
          st.femaleScore += 10;
        } else if (/中年人?|大叔/.test(role)) st.deepMaleScore += 25;
        else if (/大婶/.test(role)) {
          st.womanScore += 25;
          st.femaleScore += 10;
        } else if (/老头|老者/.test(role)) st.elderMaleScore += 30;
        else if (/老太太|婆婆/.test(role)) {
          st.elderFemaleScore += 30;
          st.femaleScore += 10;
        }
      }
    }
  }

  const malePool = ['male_young', 'female_narrator'];
  const femalePool = ['female_gentle', 'female_mature'];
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
  contextCue?: string;
  prevMood?: SentenceMood;
  mood?: SentenceMood;
}

const SPEECH_ATTRIB_VERBS_RE =
  /(?:说道|笑道|问道|答道|喊道|叫道|叹道|怒道|冷道|喝道|忙道|急道|回道|接道|冷笑道|微笑道|开口道|点头道|摇头道|哼道|骂道|哭道|解释道|嘱咐道|叮嘱道|吩咐道|提醒道|感叹道|反问道|追问道|喃喃道|嘀咕道|嘟囔道|插嘴道|补充道|回应道|调侃道|吐槽道|打趣道|安慰道|劝道|惊道|喜道|奇道|疑道|怒喝道|低喝道|轻笑道|苦笑道|大笑道|缓缓道|淡淡道|诧异道|愕然道|语重心长道|疑惑道|激动道|无奈道|平静道|严肃道|认真道|幽幽道|迟疑道|脱口道|轻声道|低声道|沉声道|大声道|小声道|冷声道|柔声道|朗声道|厉声道|赞扬道|夸赞道|称赞道|大声喊道|高声喊道|开口|解释|提醒|反问|追问|嘀咕|嘟囔|喃喃|感叹|回应|补充|插嘴|道|说|问|喊|叫|叹|哼|骂|回|答)/;

const LISTENER_PREFIX_RE = /(?:走到|来到|跑向|走向|看向|望向|转向|面向|回到|靠近|挨着|站在|坐在|看着|望着|盯着|瞧着|瞪着|对着|向着|朝着|拉着|扶着|拍着|拦着|放入|塞进|塞入|塞给|摸着|摸了摸|拍了拍|看到|看见|对|向|朝|给|和|跟|与|冲|替|帮|同|将|把|、|及)$/;

const STRICT_PREPOSITION_LISTENER_RE = /(?:对着|向着|朝着|对|向|朝|给|冲|同|跟|与|和)$/;

const POSSESSIVE_PART_RE = /^的(?:手|头|额头|肩|肩膀|脸|背|胸|腰|腿|脚|手腕|衣|衣服|白大褂|衣袖|衣角|袖子|胳膊|眼睛|眼眶|目光|神色|脸色|表情|声音|话|名字|事|身边|面前|身后|身旁|方向)/;

const SPATIAL_TARGET_RE = /^的?(?:身边|身旁|面前|身后|身前|眼前|耳边|耳畔|跟前|旁边|对面)/;

// Pure sound effects inside quotation marks (excludes human interjections like 啊/哈/哼/嗯/哦/喂/哎)
const SOUND_EFFECT_QUOTE_RE =
  /^(?:哆+|咚+|砰+|嘭+|哐+|咣+|铛+|叮+|铃+|哗啦+|沙沙+|啪+|叭+|噼里啪啦|嗒+|哒+|嚓+|咔擦+|咔嚓+|咔哒+|咔+|喀+|嘎吱+|吱呀+|轰隆+|轰+|咕噜+|扑通+|噗通+|噗嗤|噗哧|噗+|嘶+|嘀嗒+|滴答+|叮咚+|叮当+|哐当+|咣当+|咯吱+|嗡嗡+|唰+|嗖+|滋啦+|滋+|嘣+)$/;

function isPureSoundEffectQuote(cleanQuote: string): boolean {
  const stripped = cleanQuote.replace(/[！!？?。.~…—\s]+/g, '');
  if (!stripped) return false;
  return SOUND_EFFECT_QUOTE_RE.test(stripped);
}

function findAllSpeakersInNarration(
  narrationText: string,
  namedChars: BookCharacterVoice[],
  preferLast: boolean
): BookCharacterVoice[] {
  const clean = narrationText.trim();
  if (!clean) return [];

  const sortedChars = [...namedChars].sort((a, b) => b.name.length - a.name.length);

  interface Hit {
    ch: BookCharacterVoice;
    idx: number;
    endIdx: number;
    isDirectSpeechVerb: boolean;
    isListener: boolean;
    isFullName: boolean;
  }

  const hits: Hit[] = [];
  for (const ch of sortedChars) {
    const terms: Array<{ term: string; isFull: boolean }> = [{ term: ch.name, isFull: true }];
    // Never derive 2-char generic title aliases like "师傅" from "胖师傅" or "婆婆" from "余婆婆"
    if (ch.name.length === 3 && !TITLE_ANCHOR_RE.test(ch.name)) {
      terms.push({ term: ch.name.slice(1), isFull: false });
    }
    for (const { term, isFull } of terms) {
      let from = 0;
      while (from < clean.length) {
        const idx = clean.indexOf(term, from);
        if (idx === -1) break;
        const endIdx = idx + term.length;
        const before = clean.slice(Math.max(0, idx - 6), idx);
        const after = clean.slice(endIdx, Math.min(clean.length, endIdx + 44));
        const isPossessiveTarget = POSSESSIVE_PART_RE.test(after) || SPATIAL_TARGET_RE.test(after);
        const hasColon = !isPossessiveTarget && /^[^。！？\n]{0,34}[：:]\s*$/.test(after);
        const hasSpeechVerb =
          !isPossessiveTarget &&
          new RegExp(`^[^。！？\\n]{0,32}?${SPEECH_ATTRIB_VERBS_RE.source}`).test(after);
        const isListener =
          isPossessiveTarget ||
          STRICT_PREPOSITION_LISTENER_RE.test(before) ||
          (LISTENER_PREFIX_RE.test(before) &&
            !new RegExp(`^[，]?${SPEECH_ATTRIB_VERBS_RE.source}`).test(after));
        hits.push({
          ch,
          idx,
          endIdx,
          isDirectSpeechVerb: hasColon || hasSpeechVerb,
          isListener,
          isFullName: isFull,
        });
        from = idx + term.length;
      }
    }
  }

  if (hits.length === 0) return [];

  hits.sort((a, b) => {
    if (a.isListener !== b.isListener) return a.isListener ? 1 : -1;
    if (a.isDirectSpeechVerb !== b.isDirectSpeechVerb) return a.isDirectSpeechVerb ? -1 : 1;
    if (a.isFullName !== b.isFullName) return a.isFullName ? -1 : 1;
    return preferLast ? b.idx - a.idx : a.idx - b.idx;
  });

  const ordered: BookCharacterVoice[] = [];
  const seen = new Set<string>();
  for (const h of hits) {
    if (!seen.has(h.ch.name)) {
      seen.add(h.ch.name);
      ordered.push(h.ch);
    }
  }
  return ordered;
}

/**
 * Find the most likely speaking character inside pure NARRATION text (never inside quotes!).
 * Distinguishes grammatical subject from listener/object ("A看着B，说道：" -> A speaks, not B),
 * prioritizes direct speech verbs/colons, then proximity to the quote.
 */
function findSpeakerInNarration(
  narrationText: string,
  namedChars: BookCharacterVoice[],
  preferLast: boolean
): BookCharacterVoice | null {
  const ordered = findAllSpeakersInNarration(narrationText, namedChars, preferLast);
  return ordered[0] || null;
}

/**
 * Detect characters directly addressed inside a quote (e.g. "范哥", "彬彬哥", "阿友", "小远哥")
 * so the addressee is excluded from being misattributed as the speaker of that same quote.
 */
function findAddressedNamesInQuote(
  cleanQuote: string,
  namedChars: BookCharacterVoice[],
  dialoguePair: BookCharacterVoice[]
): Set<string> {
  const addressed = new Set<string>();
  const q = cleanQuote.trim();
  if (!q) return addressed;

  const surnameCount = new Map<string, number>();
  const lastCharCount = new Map<string, number>();
  for (const ch of namedChars) {
    const s = ch.name[0];
    surnameCount.set(s, (surnameCount.get(s) || 0) + 1);
    if (ch.name.length >= 3 && !TITLE_ANCHOR_RE.test(ch.name)) {
      const lc = ch.name[ch.name.length - 1];
      lastCharCount.set(lc, (lastCharCount.get(lc) || 0) + 1);
    }
  }
  const pairNames = new Set(dialoguePair.map((c) => c.name));

  for (const ch of namedChars) {
    const nameEsc = escapeRegExp(ch.name);
    // Direct full-name vocative (e.g. "范树林，你…" or "我范树林…" wait: skip "我+Name" unless possessive/vocative — require start/punct before Name and boundary/你/您 after)
    if (new RegExp(`(?:^|[，、！？\\s])${nameEsc}(?=[，、！？\\s你您])`).test(q)) {
      addressed.add(ch.name);
      continue;
    }

    const surname = ch.name[0];
    const isUniqueSurname = (surnameCount.get(surname) || 0) === 1;
    if (isUniqueSurname || pairNames.has(ch.name)) {
      const sEsc = escapeRegExp(surname);
      if (new RegExp(`${sEsc}(?:哥|姐|医生|大夫|老师|老板|队长|叔|婶|伯|姨|爷|奶|总|董|师父|师傅)(?=[，。！？、；\\s你您啊呀呢吧的]|$)`).test(q)) {
        addressed.add(ch.name);
        continue;
      }
    }

    if (ch.name.length >= 3 && !TITLE_ANCHOR_RE.test(ch.name)) {
      const given = ch.name.slice(1);
      const gEsc = escapeRegExp(given);
      if (new RegExp(`(?:^|[，、！？\\s])${gEsc}(?=[，。！？、；\\s你您])`).test(q)) {
        addressed.add(ch.name);
        continue;
      }

      const c2 = ch.name[ch.name.length - 1];
      const c2Esc = escapeRegExp(c2);
      const canUseSingleCharBrother = (lastCharCount.get(c2) || 0) === 1 || pairNames.has(ch.name);
      const nickRe = new RegExp(
        `(?:^|[，、！？\\s你这那])${c2Esc}${c2Esc}(?:哥|姐)|(?:^|[，、！？\\s])阿${c2Esc}(?=[，。！？、；\\s你您]|$)|(?:^|[，、！？\\s])小${c2Esc}(?:哥|姐)?(?=[，。！？、；\\s你您]|$)|(?:^|[，、！？\\s])${c2Esc}子哥(?=[，。！？、；\\s你您]|$)${
          canUseSingleCharBrother
            ? `|(?:^|[，、！？\\s你这那])${c2Esc}(?:哥|姐)(?=[，。！？、；\\s你您啊呀呢吧的]|$)`
            : ''
        }`
      );
      if (nickRe.test(q)) {
        addressed.add(ch.name);
      }
    }
  }

  return addressed;
}

/** Split overly long narration or dialogue into <= maxChars chunks so VITS preserves whole-sentence prosody */
function splitLongSegmentText(text: string, maxChars = 48): string[] {
  const clean = text.trim();
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];

  const out: string[] = [];
  const pushHard = (s: string) => {
    const t = s.trim();
    if (!t) return;
    if (t.length <= maxChars) {
      out.push(t);
      return;
    }
    const subClauses = t.match(/[^，；：,;]+[，；：,;]*/g) || [t];
    let subCur = '';
    for (const sc of subClauses) {
      if ((subCur + sc).length <= maxChars) {
        subCur += sc;
      } else {
        if (subCur.trim()) out.push(subCur.trim());
        if (sc.trim().length > maxChars) {
          const trimmedSc = sc.trim();
          for (let pos = 0; pos < trimmedSc.length; pos += maxChars) {
            out.push(trimmedSc.slice(pos, pos + maxChars));
          }
          subCur = '';
        } else {
          subCur = sc;
        }
      }
    }
    if (subCur.trim()) out.push(subCur.trim());
  };

  const sentences = clean.match(/[^。！？；.!?\n]+[。！？；.!?]*/g) || [clean];
  let cur = '';
  for (const sent of sentences) {
    if ((cur + sent).length <= maxChars) {
      cur += sent;
    } else {
      if (cur.trim()) out.push(cur.trim());
      if (sent.trim().length > maxChars) {
        pushHard(sent);
        cur = '';
      } else {
        cur = sent;
      }
    }
  }
  if (cur.trim()) out.push(cur.trim());

  if (out.length > 1) {
    const mergedOut: string[] = [];
    for (const item of out) {
      if (
        mergedOut.length > 0 &&
        item.length < 10 &&
        !/[！？…!?]$/.test(mergedOut[mergedOut.length - 1]) &&
        mergedOut[mergedOut.length - 1].length + item.length <= 54
      ) {
        mergedOut[mergedOut.length - 1] += item;
      } else {
        mergedOut.push(item);
      }
    }
    return mergedOut;
  }
  return out;
}

const TECH_HEADER_RE = /^(?:chapter|section|part|ch)\s*\d+(?:\s*[-_.]\s*\d+)?$/i;
const INLINE_SCARE_QUOTE_SPLIT_RE = /(“[^”]+”|"[^"]+"|「[^」]+」)/g;
const INLINE_SCARE_IS_QUOTE_RE = /^[“"「]/;
const INLINE_SCARE_POST_ATTRIB_RE =
  /^[，、\s]*[\u4e00-\u9fff·•]{1,5}?(?:说道|笑道|问道|答道|喊道|叫道|叹道|怒道|冷道|喝道|忙道|急道|回道|接道|开口|嘀咕|喃喃|解释|提醒|反问|追问|道|说|问|喊|叫|叹)(?=[，。！？：:\s]|$)/;

/** Merge short inline narrative scare-quotes ("计算机机时", "文物", "照妖镜") back into seamless narration prose */
function mergeInlineScareQuotes(para: string): string {
  if (!/[“"「]/.test(para)) return para;
  const parts = para.split(INLINE_SCARE_QUOTE_SPLIT_RE);
  if (parts.length <= 1) return para;

  let changed = false;
  const out = [...parts];
  for (let i = 0; i < out.length; i++) {
    const part = out[i];
    if (!part || !INLINE_SCARE_IS_QUOTE_RE.test(part)) continue;
    const cleanQuote = part.replace(/^[“"「]|[”"」]$/g, '');
    if (cleanQuote.length < 1 || cleanQuote.length > 12) continue;
    if (/[。！？…!?]/.test(cleanQuote)) continue;

    const prev = out.slice(0, i).join('').trim();
    const next = out.slice(i + 1).join('').trim();
    if (!prev && !next) continue;
    if (!prev || /[：:。！？…!?]$/.test(prev)) continue;
    if (new RegExp(`${SPEECH_ATTRIB_VERBS_RE.source}[：:，]?$`).test(prev)) continue;
    if (next && INLINE_SCARE_POST_ATTRIB_RE.test(next)) continue;

    out[i] = cleanQuote;
    changed = true;
  }
  return changed ? out.join('') : para;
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
    .filter((p) => p.length > 0 && !TECH_HEADER_RE.test(p));

  const narratorPreset =
    characterVoices.find((c) => c.roleType === 'narrator')?.voicePresetId || defaultVoiceId || 'narrator_warm';
  const namedChars = characterVoices.filter((c) => c.roleType !== 'narrator' && !HARD_STOP_WORDS.has(c.name));
  const activeNamedChars: BookCharacterVoice[] = [...namedChars];
  const dynamicChars = new Map<string, BookCharacterVoice>();

  const LEADING_QUOTE_END_RE = /[：:]\s*$/;
  let prevMood: SentenceMood = 'neutral';
  let neutralRun = 0;
  let pendingLeadInText = '';

  const advanceMood = (text: string, isDialogue: boolean, contextCue?: string) => {
    const segPrevMood = prevMood;
    const prosody = analyzeSentenceProsody(text, isDialogue, contextCue, prevMood);
    if (prosody.mood !== 'neutral') {
      prevMood = prosody.mood;
      neutralRun = 0;
    } else {
      neutralRun += 1;
      if (neutralRun >= 2) {
        prevMood = 'neutral';
      }
    }
    return { mood: prosody.mood, prevMood: segPrevMood };
  };

  if (!multiRoleEnabled || namedChars.length === 0) {
    const simpleSegments: TtsSegment[] = [];
    for (const rawPara of paragraphs) {
      const p = mergeInlineScareQuotes(rawPara);
      const hasQuote = /[“"「]/.test(p);
      const cue = hasQuote && pendingLeadInText ? pendingLeadInText : undefined;
      for (const piece of splitLongSegmentText(p, 48)) {
        const { mood, prevMood: segPrevMood } = advanceMood(piece, hasQuote, cue);
        simpleSegments.push({
          text: piece,
          speaker: '旁白',
          voicePresetId: narratorPreset,
          contextCue: cue,
          prevMood: segPrevMood,
          mood,
        });
      }
      if (LEADING_QUOTE_END_RE.test(p) || new RegExp(`${SPEECH_ATTRIB_VERBS_RE.source}[：:，]?$`).test(p)) {
        pendingLeadInText = p.slice(-80);
      } else {
        pendingLeadInText = '';
      }
    }
    return simpleSegments;
  }

  const segments: TtsSegment[] = [];
  let lastSpeaker: BookCharacterVoice | null = null;
  let lastQuoteSpeaker: BookCharacterVoice | null = null;
  let pendingQuoteSpeaker: BookCharacterVoice | null = null;
  let nextUnattributedShouldAlternate = false;
  let openQuoteSpeaker: BookCharacterVoice | null = null;
  let openQuoteSpanCount = 0;
  const dialoguePair: BookCharacterVoice[] = [];

  const pushToPair = (ch: BookCharacterVoice | null | undefined) => {
    if (!ch) return;
    const existingIdx = dialoguePair.findIndex((c) => c.name === ch.name);
    if (existingIdx !== -1) dialoguePair.splice(existingIdx, 1);
    dialoguePair.unshift(ch);
    if (dialoguePair.length > 2) dialoguePair.length = 2;
  };

  const QUOTE_SPLIT_RE = /(“[^”]+”|"[^"]+"|「[^」]+」|“[^”]+$|「[^」]+$)/g;
  const IS_QUOTE_RE = /^[“"「]/;
  const charByName = new Map(namedChars.map((c) => [c.name, c]));

  const inferDynamicRoleType = (charName: string): BookCharacterVoice['roleType'] => {
    let tightWindow = '';
    let sameLineWindow = '';
    let idx = 0;
    while (idx < plainText.length) {
      const found = plainText.indexOf(charName, idx);
      if (found === -1) break;
      const lineStart = Math.max(0, plainText.lastIndexOf('\n', found) + 1);
      const nextNl = plainText.indexOf('\n', found + charName.length);
      const lineEnd = nextNl === -1 ? plainText.length : nextNl;
      tightWindow += ' ' + plainText.slice(Math.max(lineStart, found - 14), Math.min(lineEnd, found + charName.length + 14));
      sameLineWindow += ' ' + plainText.slice(Math.max(lineStart, found - 36), Math.min(lineEnd, found + charName.length + 36));
      idx = found + charName.length;
      if (sameLineWindow.length > 500) break;
    }
    if (/老太|婆婆|奶奶|老妪/.test(charName + tightWindow)) return 'elder_female';
    if (/老头|老人|老者|老汉|老爷子|太爷|爷爷/.test(charName + tightWindow)) return 'elder_male';
    if (/少爷|公子|少年|小伙/.test(tightWindow)) return 'boy';
    if (/年轻女人|女人|女子|姑娘|少女|小姐|女士|阿姨|姐/.test(tightWindow)) return 'female';
    if (/道长|师父|师傅|大叔|将军|大师/.test(charName + tightWindow)) return 'deep_male';
    if (/年轻女人|女人|女子|姑娘|少女|小姐|女士|阿姨|姐|她/.test(sameLineWindow)) return 'female';
    if (/少爷|公子|少年|小伙/.test(sameLineWindow)) return 'boy';
    return 'male';
  };

  const resolveDynamicSpeaker = (narrationPart: string, nextIsQuote: boolean): BookCharacterVoice | null => {
    if (!nextIsQuote) return null;
    const trimmed = narrationPart.trim();
    if (!trimmed) return null;
    let rawCand: string | null = null;
    const bareMatch = trimmed.match(/^([\u4e00-\u9fff·•]{2,4})[：:]\s*$/);
    if (bareMatch) {
      rawCand = bareMatch[1];
    } else {
      const tailMatch = trimmed.match(
        /([\u4e00-\u9fff·•]{2,4}?)(?:说道|笑道|问道|答道|喊道|叫道|冷笑道|微笑道|开口道|皱眉道|委屈道|惊道|喝道|低声道|沉声道|淡淡道)[：:]?$/
      );
      if (tailMatch) rawCand = tailMatch[1];
    }
    if (!rawCand) return null;
    const cleaned = cleanCandidateName(rawCand);
    if (!isValidChineseCharacterName(cleaned)) return null;
    const existing = charByName.get(cleaned) || dynamicChars.get(cleaned);
    if (existing) return existing;
    const roleType = inferDynamicRoleType(cleaned);
    const created: BookCharacterVoice = {
      name: cleaned,
      roleType,
      voicePresetId: roleTypeToDefaultPreset(roleType),
      mentions: 1,
    };
    dynamicChars.set(cleaned, created);
    activeNamedChars.push(created);
    return created;
  };

  const lookaheadSpeaker = (
    fromParaIdx: number,
    excludedNames: Set<string>,
    avoidSpeaker?: BookCharacterVoice | null
  ): BookCharacterVoice | null => {
    // 1) When an opening quote directly addresses someone ("彬哥，..."), check near companion narration ("谭文彬与林书友...") first
    if (excludedNames.size > 0) {
      const nearLimit = Math.min(paragraphs.length, fromParaIdx + 7);
      for (let k = fromParaIdx + 1; k < nearLimit; k++) {
        const p = mergeInlineScareQuotes(paragraphs[k]);
        if (/[“"「]/.test(p)) continue;
        const mentioned = findAllSpeakersInNarration(p, activeNamedChars, false);
        const mentionsExcluded = mentioned.some((c) => excludedNames.has(c.name));
        if (mentionsExcluded) {
          const companion = mentioned.find(
            (c) => !excludedNames.has(c.name) && (!avoidSpeaker || c.name !== avoidSpeaker.name)
          );
          if (companion) return companion;
        }
      }
    }

    const limit = Math.min(paragraphs.length, fromParaIdx + 16);
    for (let k = fromParaIdx + 1; k < limit; k++) {
      const p = mergeInlineScareQuotes(paragraphs[k]);
      const pParts = p.split(QUOTE_SPLIT_RE).filter((s) => s.trim());
      for (let pi = 0; pi < pParts.length; pi++) {
        const part = pParts[pi];
        if (IS_QUOTE_RE.test(part)) continue;
        const cand = findSpeakerInNarration(part, activeNamedChars, true);
        if (!cand) continue;
        const nextIsQuote = pi + 1 < pParts.length && IS_QUOTE_RE.test(pParts[pi + 1]);
        const isAttrib =
          nextIsQuote ||
          LEADING_QUOTE_END_RE.test(part) ||
          new RegExp(`${SPEECH_ATTRIB_VERBS_RE.source}[：:，]?$`).test(part);
        if (
          isAttrib &&
          !excludedNames.has(cand.name) &&
          (!avoidSpeaker || cand.name !== avoidSpeaker.name)
        ) {
          return cand;
        }
      }
    }
    return null;
  };

  for (let pIdx = 0; pIdx < paragraphs.length; pIdx++) {
    const para = mergeInlineScareQuotes(paragraphs[pIdx]);

    // Handle multi-paragraph open quotation continuation
    if (openQuoteSpeaker) {
      const startsFreshQuote = /^[“「]/.test(para);
      if (startsFreshQuote || openQuoteSpanCount >= 5) {
        openQuoteSpeaker = null;
        openQuoteSpanCount = 0;
      } else {
        openQuoteSpanCount += 1;
        const closeMatch = para.match(/[”」]/);
        if (closeMatch && closeMatch.index !== undefined) {
          const spokenBeforeClose = para.slice(0, closeMatch.index).trim();
          const restAfterClose = para.slice(closeMatch.index + 1).trim();
          const closedSpeaker = openQuoteSpeaker;
          openQuoteSpeaker = null;
          openQuoteSpanCount = 0;
          if (spokenBeforeClose) {
            for (const piece of splitLongSegmentText(spokenBeforeClose, 48)) {
              const { mood, prevMood: segPrevMood } = advanceMood(piece, true);
              segments.push({
                text: piece,
                speaker: closedSpeaker.name,
                voicePresetId: closedSpeaker.voicePresetId,
                prevMood: segPrevMood,
                mood,
              });
            }
          }
          if (!restAfterClose) {
            continue;
          }
          // Continue parsing remainder after closing quote as narration below
          const matchedRest = findSpeakerInNarration(restAfterClose, activeNamedChars, true);
          if (matchedRest) {
            pushToPair(matchedRest);
            if (matchedRest.name !== lastQuoteSpeaker?.name) {
              lastSpeaker = matchedRest;
            }
          }
          for (const piece of splitLongSegmentText(restAfterClose, 48)) {
            const { mood, prevMood: segPrevMood } = advanceMood(piece, false);
            segments.push({
              text: piece,
              speaker: '旁白',
              voicePresetId: narratorPreset,
              prevMood: segPrevMood,
              mood,
            });
          }
          continue;
        } else {
          // Entire paragraph is still inside open quote
          for (const piece of splitLongSegmentText(para, 48)) {
            const { mood, prevMood: segPrevMood } = advanceMood(piece, true);
            segments.push({
              text: piece,
              speaker: openQuoteSpeaker.name,
              voicePresetId: openQuoteSpeaker.voicePresetId,
              prevMood: segPrevMood,
              mood,
            });
          }
          continue;
        }
      }
    }

    const parts = para.split(QUOTE_SPLIT_RE).filter((s) => s.trim());
    const hasQuote = parts.some((p) => IS_QUOTE_RE.test(p));

    if (!hasQuote) {
      // Pure narration paragraph — seed dialoguePair, update lastSpeaker and follow-up beat state
      const allMentioned = findAllSpeakersInNarration(para, activeNamedChars, true);
      for (let mi = allMentioned.length - 1; mi >= 0; mi--) {
        pushToPair(allMentioned[mi]);
      }
      const nextParaStartsQuote =
        pIdx + 1 < paragraphs.length && IS_QUOTE_RE.test(paragraphs[pIdx + 1].trim());
      const endsWithLeadIn =
        LEADING_QUOTE_END_RE.test(para) ||
        new RegExp(`${SPEECH_ATTRIB_VERBS_RE.source}[：:，]?$`).test(para);
      let matched: BookCharacterVoice | null = allMentioned[0] || null;
      if (!matched && (endsWithLeadIn || nextParaStartsQuote)) {
        matched = resolveDynamicSpeaker(para, true);
        if (matched) pushToPair(matched);
      }
      if (matched) {
        if (endsWithLeadIn) {
          lastSpeaker = matched;
          pendingQuoteSpeaker = matched;
          nextUnattributedShouldAlternate = false;
        } else if (lastQuoteSpeaker && matched.name === lastQuoteSpeaker.name) {
          // Action beat by the person who just spoke -> next unattributed quote should belong to the interlocutor
          lastSpeaker = matched;
          nextUnattributedShouldAlternate = dialoguePair.length >= 2;
        } else {
          lastSpeaker = matched;
          nextUnattributedShouldAlternate = false;
        }
      }
      pendingLeadInText = endsWithLeadIn ? para.slice(-80) : '';
      const cleanBarePara = para.trim().replace(/[：:]\s*$/, '');
      if (
        LEADING_QUOTE_END_RE.test(para.trim()) &&
        nextParaStartsQuote &&
        (charByName.has(cleanBarePara) || dynamicChars.has(cleanBarePara))
      ) {
        continue;
      }
      for (const piece of splitLongSegmentText(para, 48)) {
        const { mood, prevMood: segPrevMood } = advanceMood(piece, false);
        segments.push({
          text: piece,
          speaker: '旁白',
          voicePresetId: narratorPreset,
          prevMood: segPrevMood,
          mood,
        });
      }
      continue;
    }

    // Paragraph contains dialogue quotes: attribute each quote strictly from narration parts & turn-taking state!
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      const isQuote = IS_QUOTE_RE.test(part);
      if (!isQuote) {
        const allMentioned = findAllSpeakersInNarration(part, activeNamedChars, true);
        for (let mi = allMentioned.length - 1; mi >= 0; mi--) {
          pushToPair(allMentioned[mi]);
        }
        const nextIsQuote = i + 1 < parts.length && IS_QUOTE_RE.test(parts[i + 1]);
        let matched: BookCharacterVoice | null = allMentioned[0] || null;
        if (!matched && nextIsQuote) {
          matched = resolveDynamicSpeaker(part, true);
          if (matched) pushToPair(matched);
        }
        const endsWithLeadIn =
          LEADING_QUOTE_END_RE.test(part) ||
          new RegExp(`${SPEECH_ATTRIB_VERBS_RE.source}[：:，]?$`).test(part);
        if (matched) {
          lastSpeaker = matched;
          if (endsWithLeadIn) {
            pendingQuoteSpeaker = matched;
            nextUnattributedShouldAlternate = false;
          }
        }
        pendingLeadInText = endsWithLeadIn ? part.slice(-80) : '';

        // Skip bare script-style speaker prefixes right before a quote (e.g. "范树林：", "文心河：")
        const cleanBareLabel = part.trim().replace(/[：:]\s*$/, '');
        const isBareScriptLabel =
          LEADING_QUOTE_END_RE.test(part.trim()) &&
          nextIsQuote &&
          (charByName.has(cleanBareLabel) || dynamicChars.has(cleanBareLabel));
        if (isBareScriptLabel) {
          continue;
        }

        for (const piece of splitLongSegmentText(part, 48)) {
          const { mood, prevMood: segPrevMood } = advanceMood(piece, false);
          segments.push({
            text: piece,
            speaker: '旁白',
            voicePresetId: narratorPreset,
            prevMood: segPrevMood,
            mood,
          });
        }
      } else {
        const prevPart = i > 0 && !IS_QUOTE_RE.test(parts[i - 1]) ? parts[i - 1] : '';
        const nextPart = i + 1 < parts.length && !IS_QUOTE_RE.test(parts[i + 1]) ? parts[i + 1] : '';
        const cleanQuote = part.replace(/^[“"「]|[”"」]$/g, '');

        // Sound effects or inline narrative term quotes ("何不食肉糜"了) belong to Narrator and do NOT disturb dialogue turn-taking state
        const isInlineNarrativeTerm =
          !LEADING_QUOTE_END_RE.test(prevPart.trim()) &&
          /^[的得地了着过]/.test(nextPart.trim());
        if (isPureSoundEffectQuote(cleanQuote) || isInlineNarrativeTerm) {
          const rawCue = [prevPart || pendingLeadInText, nextPart].filter(Boolean).join(' ').trim();
          const contextCue = rawCue ? rawCue.slice(-80) : undefined;
          pendingLeadInText = '';
          for (const piece of splitLongSegmentText(cleanQuote, 48)) {
            const { mood, prevMood: segPrevMood } = advanceMood(piece, false, contextCue);
            segments.push({
              text: piece,
              speaker: '旁白',
              voicePresetId: narratorPreset,
              contextCue,
              prevMood: segPrevMood,
              mood,
            });
          }
          continue;
        }

        const addressedNames = findAddressedNamesInQuote(cleanQuote, activeNamedChars, dialoguePair);
        const pickPartnerNotAddressed = (avoid?: BookCharacterVoice | null): BookCharacterVoice | null => {
          return (
            dialoguePair.find(
              (c) => !addressedNames.has(c.name) && (!avoid || c.name !== avoid.name)
            ) || null
          );
        };

        const nextIsLeadInToNextQuote =
          Boolean(nextPart) &&
          i + 2 < parts.length &&
          IS_QUOTE_RE.test(parts[i + 2]) &&
          (LEADING_QUOTE_END_RE.test(nextPart.trim()) ||
            new RegExp(`${SPEECH_ATTRIB_VERBS_RE.source}[：:，]?$`).test(nextPart.trim()));

        // 1) Nearest narration right before this quote
        let sp: BookCharacterVoice | null = null;
        if (prevPart) {
          sp = findSpeakerInNarration(prevPart, activeNamedChars, true) || resolveDynamicSpeaker(prevPart, true);
        }
        // 2) Post-quote attribution right after this quote ("..." 谭文彬笑道), unless nextPart is actually introducing the NEXT quote
        if (!sp && nextPart && !nextIsLeadInToNextQuote) {
          sp = findSpeakerInNarration(nextPart, activeNamedChars, false);
        }
        // 3) Pending cross-paragraph lead-in ("谭文彬一边跑还一边喊：" -> next para quote)
        if (!sp && pendingQuoteSpeaker) {
          sp = pendingQuoteSpeaker;
        }

        // If an explicit-less / inherited candidate happens to be directly addressed inside the quote, reject it
        if (sp && addressedNames.has(sp.name)) {
          sp =
            pickPartnerNotAddressed(sp) ||
            lookaheadSpeaker(pIdx, addressedNames, sp) ||
            null;
        }

        // 4) Unattributed quote: alternate between active dialoguePair when established, else lookahead or lastSpeaker
        if (!sp) {
          if (nextUnattributedShouldAlternate && lastQuoteSpeaker) {
            sp =
              pickPartnerNotAddressed(lastQuoteSpeaker) ||
              lookaheadSpeaker(pIdx, addressedNames, lastQuoteSpeaker) ||
              (lastSpeaker && !addressedNames.has(lastSpeaker.name) ? lastSpeaker : null);
          } else {
            const candidate: BookCharacterVoice | null = lastSpeaker || lastQuoteSpeaker;
            if (candidate && !addressedNames.has(candidate.name)) {
              sp = candidate;
            } else {
              sp =
                pickPartnerNotAddressed(candidate) ||
                lookaheadSpeaker(pIdx, addressedNames, candidate) ||
                candidate;
            }
          }
        }

        const effectiveNextCue = nextIsLeadInToNextQuote ? '' : nextPart;
        const rawCue = [prevPart || pendingLeadInText, effectiveNextCue].filter(Boolean).join(' ').trim();
        const contextCue = rawCue ? rawCue.slice(-80) : undefined;
        pendingLeadInText = '';

        const quotePieces = splitLongSegmentText(cleanQuote, 48);
        if (sp) {
          if (addressedNames.size === 1) {
            const [onlyAddr] = Array.from(addressedNames);
            const addrChar = charByName.get(onlyAddr) || dynamicChars.get(onlyAddr);
            if (addrChar && addrChar.name !== sp.name) {
              pushToPair(addrChar);
            }
          }
          lastSpeaker = sp;
          lastQuoteSpeaker = sp;
          pushToPair(sp);
          pendingQuoteSpeaker = null;
          nextUnattributedShouldAlternate = true;

          // If this quote opened with “/「 without a closing ”/」 at the end of the paragraph, keep speaker for continuation paragraphs
          const isUnclosedOpenQuote =
            i === parts.length - 1 &&
            ((part.startsWith('“') && !part.endsWith('”')) ||
              (part.startsWith('「') && !part.endsWith('」')));
          if (isUnclosedOpenQuote) {
            openQuoteSpeaker = sp;
            openQuoteSpanCount = 0;
          }
        }
        for (const piece of quotePieces) {
          const { mood, prevMood: segPrevMood } = advanceMood(piece, true, contextCue);
          segments.push({
            text: piece,
            speaker: sp ? sp.name : '旁白',
            voicePresetId: sp ? sp.voicePresetId : narratorPreset,
            contextCue,
            prevMood: segPrevMood,
            mood,
          });
        }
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
  cancelPendingTtsSynthesis();
  window.speechSynthesis?.cancel();
  stopSharedAudio();
}

export { unlockAudioOnUserGesture, cancelPendingTtsSynthesis };

/** Prewarm all bundled neural models required by upcoming TTS segments */
export async function prewarmTtsModelsForSegments(segments: TtsSegment[]): Promise<void> {
  const modelIds = segments.slice(0, 10).map((seg) => getVoicePreset(seg.voicePresetId).neuralModelId);
  await prewarmNeuralModels(modelIds);
}

/** Synthesize audio Blob in background ahead of playback (returns null when using system speechSynthesis fallback) */
export async function prepareTtsSegmentAudio(
  text: string,
  preset: VoicePreset,
  ttsConfig: TtsEngineConfig,
  rateMultiplier: number,
  isDialogue?: boolean,
  priority?: 'high' | 'low',
  contextCue?: string,
  prevMood?: SentenceMood
): Promise<Blob | null> {
  const cleanText = text.trim();
  if (!cleanText) return null;

  const ratePct = Math.round((rateMultiplier * preset.rateFactor - 1) * 100);
  const rateStr = `${ratePct >= 0 ? '+' : ''}${ratePct}%`;

  const effectiveProvider =
    !ttsConfig.provider || (ttsConfig.provider as string) === 'edge_neural'
      ? 'offline_neural'
      : ttsConfig.provider;

  // 1. Pre-bundled Offline VITS Neural Mandarin Models (with Memory + IndexedDB Cache!)
  if (effectiveProvider === 'offline_neural') {
    return await synthesizeOfflineNeuralWav({
      text: cleanText,
      modelId: preset.neuralModelId,
      speakerId: preset.neuralSpeakerId,
      rateMultiplier: rateMultiplier * preset.rateFactor,
      pitchRatio: preset.neuralPitchRatio,
      expressiveness: preset.expressiveness,
      dspProfile: preset.dspProfile,
      isDialogue,
      contextCue,
      prevMood,
      priority,
    });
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
      return await res.blob();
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
      return await res.blob();
    }
  }

  return null;
}

export async function playPreparedTtsBlob(blob: Blob): Promise<void> {
  await playBlobWithSharedAudio(blob);
}

export async function speakWithSystemMandarinFallback(
  text: string,
  preset: VoicePreset,
  rateMultiplier: number,
  systemVoices: SpeechSynthesisVoice[]
): Promise<void> {
  const cleanText = text.trim();
  if (!cleanText) return;

  await new Promise<void>((resolve) => {
    if (!window.speechSynthesis) {
      resolve();
      return;
    }
    try {
      const utter = new SpeechSynthesisUtterance(cleanText);
      const mandarinVoice = pickStrictMandarinSystemVoice(systemVoices);
      if (mandarinVoice) utter.voice = mandarinVoice;
      utter.lang = 'zh-CN';
      utter.pitch = preset.pitch;
      utter.rate = Math.max(0.5, Math.min(2.0, rateMultiplier * preset.rateFactor));
      utter.onend = () => resolve();
      utter.onerror = () => resolve();
      window.speechSynthesis.speak(utter);
    } catch {
      resolve();
    }
  });
}

/**
 * Synthesize & play a single segment using configured engine:
 * 1. offline_neural (Pre-bundled VITS Mandarin Neural ONNX Models — 100% offline + cached)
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

  try {
    const blob = await prepareTtsSegmentAudio(cleanText, preset, ttsConfig, rateMultiplier);
    if (blob && blob.size > 44) {
      await playPreparedTtsBlob(blob);
      return;
    }
  } catch (err) {
    console.warn('[TTS] neural synthesis failed, fallback to system Mandarin:', err);
  }

  // 4. Strict zh-CN Standard Mandarin System Fallback
  await speakWithSystemMandarinFallback(cleanText, preset, rateMultiplier, systemVoices);
}
