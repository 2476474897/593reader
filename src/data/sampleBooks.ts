import { BookItem, LibraryState } from '../types';

export const SAMPLE_BOOKS: BookItem[] = [
  {
    id: 'sample_pride',
    title: 'Pride and Prejudice',
    author: 'Jane Austen',
    format: 'epub',
    fileSize: 428000,
    addedAt: Date.now() - 86400000 * 6,
    lastReadAt: Date.now() - 3600000 * 2,
    progress: 18,
    currentChapterIndex: 0,
    currentPage: 1,
    totalPages: 24,
    status: 'reading',
    shelved: true,
    isPrivate: false,
    tags: ['Classic', 'Literature'],
    category: 'Fiction',
    description: 'A timeless comedy of manners by Jane Austen, complete with interactive pop-up footnotes.',
    coverSeed: 7,
    coverStyle: 'geometric',
    wordCount: 122189,
    isSample: true,
    inlineChapters: [
      {
        id: 'ch1',
        title: 'Chapter I',
        footnotes: {
          '1': 'Netherfield Park: A grand country estate in Hertfordshire, symbolizing wealth and marriageability in Regency England.',
          '2': 'Chaise and four: a light carriage drawn by four horses, a sign of wealth.',
          '3': 'Four or five thousand a year: An immense annual income in 1813, equivalent to several million dollars today.',
        },
        contentHtml: `
          <h2 class="chapter-heading">I</h2>
          <p><span class="dropcap">I</span>t is a truth universally acknowledged, that a single man in possession of a good fortune, must be in want of a wife.</p>
          <p>However little known the feelings or views of such a man may be on his first entering a neighbourhood, this truth is so well fixed in the minds of the surrounding families, that he is considered as the rightful property of some one or other of their daughters.</p>
          <p>“My dear Mr. Bennet,” said his lady to him one day, “have you heard that Netherfield Park is let<sup class="reeden-fn" data-fn="1">1</sup> at last?”</p>
          <p>Mr. Bennet replied that he had not.</p>
          <p>“But it is,” returned she; “for Mrs. Long has just been here, and she told me all about it.”</p>
          <p>Mr. Bennet made no answer.</p>
          <p>“Do not you want to know who has taken it?” cried his wife impatiently.</p>
          <p>“<em>You</em> want to tell me, and I have no objection to hearing it.”</p>
          <p>This was invitation enough.</p>
          <p>“Why, my dear, you must know, Mrs. Long says that Netherfield is taken by a young man of large fortune from the north of England; that he came down on Monday in a chaise and four<sup class="reeden-fn" data-fn="2">2</sup> to see the place, and was so much delighted with it that he agreed with Mr. Morris immediately; that he is to take possession before Michaelmas, and some of his servants are to be in the house by the end of next week.”</p>
          <p>“What is his name?”</p>
          <p>“Bingley.”</p>
          <p>“Is he married or single?”</p>
          <p>“Oh! single, my dear, to be sure! A single man of large fortune; four or five thousand a year<sup class="reeden-fn" data-fn="3">3</sup>. What a fine thing for our girls!”</p>
          <p>“How so? how can it affect them?”</p>
          <p>“My dear Mr. Bennet,” replied his wife, “how can you be so tiresome! You must know that I am thinking of his marrying one of them.”</p>
          <p>“Is that his design in settling here?”</p>
          <p>“Design! nonsense, how can you talk so! But it is very likely that he may fall in love with one of them, and therefore you must visit him as soon as he comes.”</p>
        `,
        plainText:
          'It is a truth universally acknowledged, that a single man in possession of a good fortune, must be in want of a wife. However little known the feelings or views of such a man may be on his first entering a neighbourhood, this truth is so well fixed in the minds of the surrounding families, that he is considered as the rightful property of some one or other of their daughters.',
      },
      {
        id: 'ch2',
        title: 'Chapter II',
        footnotes: {
          '1': 'The Assembly: Public balls held in country towns where gentry families met and socialized.',
        },
        contentHtml: `
          <h2 class="chapter-heading">II</h2>
          <p><span class="dropcap">M</span>r. Bennet was among the earliest of those who waited on Mr. Bingley. He had always intended to visit him, though to the last always assuring his wife that he should not go; and till the evening after the visit was paid she had no knowledge of it.</p>
          <p>It was then disclosed in the following manner. Observing his second daughter employed in trimming a hat, he suddenly addressed her with, “I hope Mr. Bingley will like it, Lizzy.”</p>
          <p>“We are not in a way to know what Mr. Bingley likes,” said her mother resentfully, “since we are not to visit.”</p>
          <p>“But you forget, mamma,” said Elizabeth, “that we shall meet him at the assemblies<sup class="reeden-fn" data-fn="1">1</sup>, and that Mrs. Long has promised to introduce him.”</p>
          <p>“I do not believe Mrs. Long will do any such thing. She has two nieces of her own. She is a selfish, hypocritical woman, and I have no opinion of her.”</p>
        `,
        plainText:
          'Mr. Bennet was among the earliest of those who waited on Mr. Bingley. He had always intended to visit him, though to the last always assuring his wife that he should not go.',
      },
    ],
  },
  {
    id: 'sample_sanguo',
    title: '三国演义',
    author: '罗贯中',
    format: 'epub',
    fileSize: 980000,
    addedAt: Date.now() - 86400000 * 5,
    lastReadAt: Date.now() - 3600000 * 5,
    progress: 12,
    currentChapterIndex: 0,
    currentPage: 1,
    totalPages: 120,
    status: 'reading',
    shelved: true,
    isPrivate: false,
    tags: ['古典名著', '竖排推荐'],
    category: '历史文学',
    description: '支持竖排古籍排版与简繁一键转换，重现传统刻本阅读美感。',
    coverSeed: 9,
    coverStyle: 'chinese',
    wordCount: 640000,
    isSample: true,
    inlineChapters: [
      {
        id: 'sg1',
        title: '第一回 宴桃园豪杰三结义 斩黄巾英雄首立功',
        footnotes: {
          '1': '临江仙：此词为明代杨慎《廿一史弹词》第三段开场词，清代毛宗岗评点《三国演义》时将其置于卷首。',
          '2': '黄巾军：东汉末年张角领导的农民起义军，因头裹黄巾为标志而得名。',
        },
        contentHtml: `
          <h2 class="chapter-heading">第一回</h2>
          <h3 class="chapter-subheading">宴桃园豪杰三结义，斩黄巾英雄首立功</h3>
          <p>词曰<sup class="reeden-fn" data-fn="1">1</sup>：</p>
          <p>滚滚长江东逝水，浪花淘尽英雄。是非成败转头空。青山依旧在，几度夕阳红。白发渔樵江渚上，惯看秋月春风。一壶浊酒喜相逢。古今多少事，都付笑谈中。</p>
          <p>话说天下大势，分久必合，合久必分。周末七国分争，并入于秦。及秦灭之后，楚、汉分争，又并入于汉。汉朝自高祖斩白蛇而起义，一统天下，后来光武中兴，传至献帝，遂分为三国。</p>
          <p>推其致乱之由，殆始于桓、灵二帝。桓帝禁锢善类，崇信宦官。及桓帝崩，灵帝即位，大将军窦武、太傅陈蕃，共相辅佐。时有宦官曹节等弄权，窦武、陈蕃谋诛之，机事不密，反为所害，中涓自此愈横。</p>
          <p>建宁二年四月望日，帝御温德殿。方升座，殿角狂风骤起。只见一条大青蛇，从梁上飞将下来，蟠于椅上。帝惊倒，左右急救入宫，百官俱奔避。须臾，蛇不见了。忽然大雷大雨，加以冰雹，落到半夜方止，坏却房屋无数。</p>
          <p>时巨鹿郡有兄弟三人，一名张角，一名张宝，一名张梁。那张角本是个不第秀才，因入山采药，遇一老人，碧眼童颜，手执藜杖，唤角至一洞中，以天书三卷授之，曰：“此名《太平要术》，汝得之，当代天宣化，普救世人；若萌异心，必获恶报。”张角拜问姓名。老人曰：“吾乃南华老仙也。”言讫，化阵清风而去。</p>
          <p>角得此书，晓夜攻习，能呼风唤雨，号为“太平道人”。中平元年正月内，疫气流行，张角散施符水，为人治病，自称“大贤良师”。角有徒弟五百余人，云游四方，皆能书符念咒。次后徒众日多，角乃立三十六方，大方万余人，小方六七千，各立渠帅，称为将军；讹言：“苍天已死，黄天当立；岁在甲子，天下大吉。”令人各以白土，书“甲子”二字于家中大门上。青、幽、徐、冀、荆、扬、兖、豫八州之人，家家侍奉大贤良师张角名字。四方百姓，裹黄巾从张角反者四五十万<sup class="reeden-fn" data-fn="2">2</sup>。</p>
        `,
        plainText:
          '滚滚长江东逝水，浪花淘尽英雄。是非成败转头空。青山依旧在，几度夕阳红。话说天下大势，分久必合，合久必分。',
      },
      {
        id: 'sg2',
        title: '第二回 张翼德怒鞭督邮 何国舅谋诛宦竖',
        contentHtml: `
          <h2 class="chapter-heading">第二回</h2>
          <h3 class="chapter-subheading">张翼德怒鞭督邮，何国舅谋诛宦竖</h3>
          <p>且说董卓字仲颖，陇西临洮人也，官拜河东太守，自来骄傲。当日怠慢了玄德，张飞性发，便欲杀之。玄德与关公急止之曰：“他是朝廷命官，岂可擅杀？”飞曰：“若不杀这厮，反要在他部下听令，其实不甘！二兄要便住在此，我自投别处去也！”玄德曰：“我三人义同生死，岂可相离？不若都投别处去便了。”飞曰：“若如此，稍解吾恨。”</p>
        `,
        plainText: '且说董卓字仲颖，陇西临洮人也，官拜河东太守，自来骄傲。',
      },
    ],
  },
  {
    id: 'sample_honglou',
    title: '红楼梦',
    author: '曹雪芹',
    format: 'epub',
    fileSize: 1120000,
    addedAt: Date.now() - 86400000 * 4,
    progress: 0,
    currentChapterIndex: 0,
    currentPage: 1,
    totalPages: 120,
    status: 'unread',
    shelved: true,
    isPrivate: false,
    tags: ['古典名著'],
    category: '历史文学',
    coverSeed: 11,
    coverStyle: 'chinese',
    wordCount: 730000,
    isSample: true,
    inlineChapters: [
      {
        id: 'hl1',
        title: '第一回 甄士隐梦幻识通灵 贾雨村风尘怀闺秀',
        contentHtml: `
          <h2 class="chapter-heading">第一回</h2>
          <h3 class="chapter-subheading">甄士隐梦幻识通灵，贾雨村风尘怀闺秀</h3>
          <p>此开卷第一回也。作者自云：因曾历过一番梦幻之后，故将真事隐去，而借“通灵”之说，撰此《石头记》一书也。故曰“甄士隐”云云。但书中所记何事何人？自又云：“今风尘碌碌，一事无成，忽念及当日所有之女子，一一细考较去，觉其行止见识，皆出于我之上。何我堂堂须眉，诚不若彼裙钗哉？实愧则有余，悔又无益之大无可如何之日也！”</p>
          <p>满纸荒唐言，一把辛酸泪！都云作者痴，谁解其中味？</p>
        `,
        plainText: '此开卷第一回也。满纸荒唐言，一把辛酸泪！都云作者痴，谁解其中味？',
      },
    ],
  },
  {
    id: 'sample_gatsby',
    title: 'The Great Gatsby',
    author: 'F. Scott Fitzgerald',
    format: 'epub',
    fileSize: 284000,
    addedAt: Date.now() - 86400000 * 3,
    progress: 45,
    currentChapterIndex: 0,
    currentPage: 1,
    totalPages: 18,
    status: 'reading',
    shelved: true,
    isPrivate: false,
    tags: ['Classic', 'American'],
    category: 'Fiction',
    coverSeed: 8,
    coverStyle: 'geometric',
    wordCount: 47094,
    isSample: true,
    inlineChapters: [
      {
        id: 'gg1',
        title: 'Chapter 1',
        contentHtml: `
          <h2 class="chapter-heading">Chapter 1</h2>
          <p><span class="dropcap">I</span>n my younger and more vulnerable years my father gave me some advice that I’ve been turning over in my mind ever since.</p>
          <p>“Whenever you feel like criticizing any one,” he told me, “just remember that all the people in this world haven’t had the advantages that you’ve had.”</p>
          <p>He didn’t say any more, but we’ve always been unusually communicative in a reserved way, and I understood that he meant a great deal more than that. In consequence, I’m inclined to reserve all judgments, a habit that has opened up many curious natures to me and also made me the victim of not a few veteran bores.</p>
        `,
        plainText:
          'In my younger and more vulnerable years my father gave me some advice that I have been turning over in my mind ever since.',
      },
    ],
  },
  {
    id: 'sample_odyssey',
    title: 'The Odyssey',
    author: 'Homer',
    format: 'epub',
    fileSize: 512000,
    addedAt: Date.now() - 86400000 * 2,
    progress: 100,
    currentChapterIndex: 0,
    currentPage: 1,
    totalPages: 24,
    status: 'finished',
    shelved: true,
    isPrivate: false,
    tags: ['Classic', 'Mythology'],
    category: 'Fiction',
    coverSeed: 6,
    coverStyle: 'geometric',
    wordCount: 121000,
    isSample: true,
    inlineChapters: [
      {
        id: 'od1',
        title: 'Book I',
        contentHtml: `
          <h2 class="chapter-heading">Book I</h2>
          <p><span class="dropcap">T</span>ell me, O Muse, of that ingenious hero who travelled far and wide after he had sacked the famous town of Troy. Many cities did he visit, and many were the nations with whose manners and customs he was acquainted; moreover he suffered much by sea while trying to save his own life and bring his men safely home.</p>
        `,
        plainText: 'Tell me, O Muse, of that ingenious hero who travelled far and wide after he had sacked the famous town of Troy.',
      },
    ],
  },
  {
    id: 'sample_moby',
    title: 'Moby Dick',
    author: 'Herman Melville',
    format: 'epub',
    fileSize: 670000,
    addedAt: Date.now() - 86400000,
    progress: 0,
    currentChapterIndex: 0,
    currentPage: 1,
    totalPages: 42,
    status: 'to_read',
    shelved: true,
    isPrivate: false,
    tags: ['Classic', 'Adventure'],
    category: 'Fiction',
    coverSeed: 1,
    coverStyle: 'geometric',
    wordCount: 209117,
    isSample: true,
    inlineChapters: [
      {
        id: 'md1',
        title: 'Chapter 1: Loomings',
        contentHtml: `
          <h2 class="chapter-heading">Chapter 1. Loomings.</h2>
          <p><span class="dropcap">C</span>all me Ishmael. Some years ago—never mind how long precisely—having little or no money in my purse, and nothing particular to interest me on shore, I thought I would sail about a little and see the watery part of the world.</p>
        `,
        plainText: 'Call me Ishmael. Some years ago—never mind how long precisely—I thought I would sail about a little.',
      },
    ],
  },
];

function generateInitialSessions() {
  const sessions = [];
  const today = new Date();
  for (let i = 28; i >= 0; i--) {
    if (i % 3 === 0) continue;
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const dateStr = d.toISOString().slice(0, 10);
    sessions.push({
      id: `sess_${i}`,
      bookId: i % 2 === 0 ? 'sample_pride' : 'sample_sanguo',
      date: dateStr,
      hour: 9 + (i * 3) % 14,
      durationSeconds: 900 + ((i * 371) % 3200),
      pagesTurned: 8 + (i * 5) % 35,
    });
  }
  return sessions;
}

export function createDefaultState(): LibraryState {
  return {
    books: SAMPLE_BOOKS,
    tags: ['Classic', 'Literature', '古典名著', '竖排推荐', 'American', 'Mythology', 'Adventure'],
    categories: ['Fiction', '历史文学', 'Non-Fiction', 'Tech & Design', 'Comics'],
    annotations: [
      {
        id: 'ann_1',
        bookId: 'sample_pride',
        bookTitle: 'Pride and Prejudice',
        chapterIndex: 0,
        chapterTitle: 'Chapter I',
        text: 'It is a truth universally acknowledged, that a single man in possession of a good fortune, must be in want of a wife.',
        note: 'One of the most famous opening sentences in English literature — pure Austen irony.',
        color: 'terracotta',
        style: 'underline',
        tags: ['Classic', 'Quote'],
        createdAt: Date.now() - 86400000 * 2,
      },
      {
        id: 'ann_2',
        bookId: 'sample_sanguo',
        bookTitle: '三国演义',
        chapterIndex: 0,
        chapterTitle: '第一回 宴桃园豪杰三结义 斩黄巾英雄首立功',
        text: '滚滚长江东逝水，浪花淘尽英雄。是非成败转头空。青山依旧在，几度夕阳红。',
        note: '开篇定调，苍凉豪迈。',
        color: 'amber',
        style: 'highlight',
        tags: ['诗词'],
        createdAt: Date.now() - 86400000,
      },
    ],
    bookmarks: [
      {
        id: 'bm_1',
        bookId: 'sample_pride',
        chapterIndex: 0,
        chapterTitle: 'Chapter I',
        excerpt: 'Mr. Bennet replied that he had not.',
        createdAt: Date.now() - 3600000 * 4,
      },
    ],
    replaceRules: [
      {
        id: 'rr_1',
        name: 'Clean extra blank lines',
        pattern: '\\n{3,}',
        replacement: '\\n\\n',
        isRegex: true,
        enabled: true,
      },
    ],
    highlightRules: [
      {
        id: 'hr_1',
        name: 'Highlight Character: Bennet',
        pattern: 'Bennet',
        isRegex: false,
        color: '#B14530',
        enabled: false,
      },
    ],
    vocabulary: [
      {
        id: 'voc_1',
        word: 'Michaelmas',
        definition: 'The Christian feast of Saint Michael (29 September), traditionally a quarter day in England.',
        context: 'that he is to take possession before Michaelmas',
        bookTitle: 'Pride and Prejudice',
        createdAt: Date.now() - 86400000,
      },
    ],
    readingSessions: generateInitialSessions(),
    readerSettings: {
      themeId: 'paper',
      readingMode: 'two-page',
      fontFamily: 'Georgia, "Songti SC", "Noto Serif SC", serif',
      fontSize: 18,
      lineHeight: 1.85,
      paragraphSpacing: 14,
      marginX: 56,
      textIndent: 2,
      usePublisherCss: true,
      footnoteStyle: 'paper',
      chineseConversion: 'none',
      dynamicEffect: 'none',
      pageTurnSound: 'soft',
      titleStyle: 'classic',
      paperTexture: 'none',
      showInlineGlosses: false,
      customCss: '',
      pdfReflow: false,
      pdfMarginCrop: 0,
      pdfLayout: 'single',
      comicRtl: true,
      comicSpread: false,
    },
    appSettings: {
      language: 'zh',
      appearance: 'light',
      dailyGoalMinutes: 30,
      yearlyGoalBooks: 24,
      readingReminderEnabled: false,
      readingReminderTime: '21:30',
      privatePin: '1234',
      bookshelfView: 'grid',
      ai: {
        provider: 'openai',
        baseUrl: 'https://api.openai.com/v1',
        apiKey: '',
        model: 'gpt-4o-mini',
        temperature: 0.5,
      },
      sync: {
        provider: 'icloud',
        url: '',
        username: '',
        password: '',
        remotePath: '/Reeden/reeden-sync.json',
        localFolder: '',
        autoSync: false,
      },
      mcpEnabled: false,
      mcpPort: 28890,
      mcpAllowLan: false,
      opdsCatalogs: [
        { id: 'opds_se', name: 'Standard Ebooks (OPDS)', url: 'https://standardebooks.org/feeds/opds' },
        { id: 'opds_gutenberg', name: 'Project Gutenberg (OPDS)', url: 'https://m.gutenberg.org/ebooks.opds/' },
      ],
    },
  };
}
