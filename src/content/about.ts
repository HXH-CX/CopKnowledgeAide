export interface AboutCredit {
  name: string;
  role: string;
  note: string;
}

export interface QuoteItem {
  text: string;
  tag: string;
}

export interface FunnyStory {
  title: string;
  body: string;
  punchline: string;
}

export interface TechHighlight {
  label: string;
  value: string;
}

export interface FunFact {
  tag: string;
  text: string;
}

export interface GlossaryJoke {
  term: string;
  serious: string;
  joke: string;
}

export interface PersonaOption {
  text: string;
  persona: number;
}

export interface PersonaQuestion {
  question: string;
  options: PersonaOption[];
}

export interface Persona {
  name: string;
  subtitle: string;
  desc: string;
  tip: string;
}

export const ABOUT_INTRO = [
  '计组刷题助手源于期末复习时的一个朴素想法：教材很厚、PPT 很多、题目很散，但真正需要的，是一个打开就能刷、错了能看懂、薄弱点能被记住的地方。',
  '于是我们把第 1–8 章的高频考点整理成题库，配上分层提示、自动判分、对照答案、错题本、收藏与学习报告，并坚持纯前端、免登录、数据只留在本机。',
  '它不保证让你一夜之间爱上计算机组成原理，但至少希望你在复习时少翻几次书、少踩几个坑，顺便在某个算对补码的瞬间获得一点点成就感。',
];

export const CREATORS: AboutCredit[] = [
  {
    name: '吸吸脆筒',
    role: '创作者 / 产品与内容统筹',
    note: '提出需求、整理原始资料、把关题库答案与最终验收体验。',
  },
  {
    name: 'Qoder AI 编程助手',
    role: '开发协作 / 测试与部署支持',
    note: '负责编码实现、自动化测试、题库审计与线上发布。',
  },
];

export const TESTER_TRIBUTES: AboutCredit[] = [
  {
    name: '贺小光',
    role: '测试人员 / 特别致谢',
    note: '参与试做与体验反馈，帮我们发现了不少细节问题。',
  },
  {
    name: '逐题试做组',
    role: '全体参与试做的同学',
    note: '一题一题点过去，帮我们抓出题干、答案与解析里的细节问题。',
  },
  {
    name: '资料后援团',
    role: '提供原始资料与修订建议的伙伴',
    note: '让题库覆盖第 1–8 章的高频考点与典型题型。',
  },
  {
    name: '体验反馈组',
    role: '每一位留下建议的使用者',
    note: '从界面文案到错题口径，每一条反馈都让这里更顺手。',
  },
];

export const MOTIVATIONAL_QUOTES: QuoteItem[] = [
  { text: 'Cache 会缺失，但你复习过的知识不会。', tag: '存储系统' },
  { text: '流水线可以停顿，今天的计划别断流。', tag: '中央处理器' },
  { text: '每多算对一道题，考场上就少一次“我好像见过”。', tag: '期末打气' },
  { text: 'DMA 可以绕过 CPU，复习不能绕过你自己。', tag: '输入输出' },
  { text: '补码能表示负数，也请给自己留一点正向反馈。', tag: '运算方法' },
  { text: '今晚多坚持十分钟，明早的你会感谢现在的自己。', tag: '晚自习' },
  { text: '浮点数会舍入，努力不会白费。', tag: '运算方法' },
  { text: '页表可以多级，目标只要一级：把这道题弄懂。', tag: '虚拟存储器' },
  { text: '地址可以间接，行动别绕弯。', tag: '指令系统' },
  { text: '总线会有仲裁，作息别总熬夜。', tag: '总线' },
];

export const CHEER_LINES = [
  '先坐下，把第一道题读完，你就已经赢了拖延。',
  '不会的题不是敌人，是提前来报信的考点。',
  '今天弄懂一个知识点，明天就少一次“我好像见过”。',
  '错题本不是黑历史，是你的私人命题老师。',
  '计算慢一点没关系，思路对就已经走完一半。',
  '复习不是把书翻烂，是把几道题真正做透。',
  '累了就喝口水，回来继续和 Cache 打交道。',
  '你现在多记的一条规则，考场上可能就多两分。',
];

export const FUNNY_STORIES: FunnyStory[] = [
  {
    title: '一次总线仲裁',
    body: '总线上，CPU、内存和 I/O 设备同时举手：“我先说！”仲裁器沉默片刻，把话筒递给了优先级最高的设备。旁边的新设备小声问：“不是先来后到吗？”仲裁器头也不抬：“在总线里，优先级就是身份证。”从此，低优先级的设备学会了在等待时背单词。',
    punchline: '总线仲裁小贴士：优先级高的先说话，等一等并不丢人。',
  },
  {
    title: 'Cache 的暗恋',
    body: 'CPU 每次找数据，第一件事总是先问 Cache。Cache 红着脸说：“这次不在我这儿。”CPU 只好转向主存，慢慢等它把数据送过来。主存委屈地问：“我容量这么大，为什么你总是先找它？”CPU 答：“因为能在最短时间里回应我的，只有它。”',
    punchline: '局部性原理诚不欺我：常用数据放近一点，日子会快很多。',
  },
  {
    title: '中断嵌套的食堂奇遇',
    body: '你在食堂排队打饭，刚轮到你，手机突然响了——这是一个高优先级中断。你挂起“打饭”任务先接电话；电话挂断后，返回队伍继续打饭。如果接电话时又收到一条更紧急的消息，中断控制器会先判断优先级，而不是让所有事情一起挤进 CPU。',
    punchline: '中断嵌套：可以打断，但别忘了保存现场。',
  },
  {
    title: '浮点数的自我修养',
    body: '一个二进制小数走进考场，监考老师问：“你的小数点固定吗？”它摇摇头：“我选择浮点，人生不能被位数定义。”老师又问：“那精度呢？”它想了想：“在 0.1 + 0.2 面前，我和大家一样，都需要一点宽容。”',
    punchline: '浮点数有误差，复习也要留点余量。',
  },
  {
    title: '流水线的早高峰',
    body: '五段流水线像五个连着的地铁闸机：取指、译码、执行、访存、写回，每条指令都得依次过闸。早高峰时，前面的人突然停下来找“数据相关”的卡，后面的人全堵在通道里；好不容易快通了，一条分支指令又临时改道。调度员举起喇叭：“先预测一下方向，别全员急刹！”',
    punchline: '流水线怕断流：资源、数据和转移，都是早高峰的堵点。',
  },
  {
    title: 'Cache 的合租广告',
    body: '主存房东贴出招租启事：“房子大，价格低，就是离 CPU 远了点。”Cache 转手做了二房东，把最常用的几箱行李搬进自己的一居室，还挂了块牌子：“近，但只放热门物品。”某天新数据来敲门，Cache 看了看容量，按 LRU 规则对最久没被访问的旧住客说：“不好意思，您得先搬回主存。”',
    punchline: 'Cache 容量有限：最近最少使用的，往往最先被请走。',
  },
  {
    title: 'DMA 的快递专线',
    body: '外设抱着一大箱数据来到 CPU 前台：“麻烦帮我签收一下，一箱一千件。”CPU 还没抬头，DMA 控制器推着小车过来：“大件走专线，我直接送到主存快递柜，您忙您的。”等整箱入库，DMA 才给 CPU 发了一条通知：“货到了，记得结一下尾款（结束处理）。”',
    punchline: 'DMA：成块搬运走专线，别让 CPU 件件签收。',
  },
  {
    title: '虚拟存储的房产中介',
    body: '程序指着地址说：“我要住 0 号页。”页表翻了翻记录：“这套房现在不在主存，得去磁盘调货。”于是触发缺页中断，系统把页面从磁盘请进主存，再更新页表。快表在一旁小声吐槽：“你们每次都要查页表，我这儿缓存着最近的热门户型呢。”',
    punchline: '虚拟存储：地址可以虚拟，缺页时该搬的页一页都不能少。',
  },
];

export const FUN_FACTS: FunFact[] = [
  { tag: '第一章', text: 'ENIAC 于 1946 年公开，使用了约 1.7 万只电子管，重约 30 吨；它采用十进制，并不是一开始就用二进制。' },
  { tag: '冯·诺依曼', text: '“存储程序”思想的核心，是把指令和数据一起存放在存储器中，计算机按地址访问并顺序执行指令。' },
  { tag: '字符编码', text: '标准 ASCII 用 7 位表示字符，共 128 个编码；扩展 ASCII 用 8 位。' },
  { tag: 'Cache', text: 'Cache 之所以有效，靠的是时间局部性和空间局部性：刚用过的数据、以及它附近的数据，接下来很可能还会被用到。' },
  { tag: '补码', text: 'n 位补码的最小负数不是 -2^n+1，而是 -2^(n-1)；例如 8 位补码 10000000 表示 -128。' },
  { tag: '中断', text: '中断向量表里存放的是各中断服务程序的入口地址；通过它，CPU 才能从中断号快速跳到处理程序。' },
  { tag: '磁盘', text: '磁盘访问时间通常由三部分组成：寻道时间、旋转等待时间和数据传输时间。' },
  { tag: '流水线', text: 'm 段流水线的理想加速比接近 m，但相关、冲突和转移指令会让它打折扣。' },
];

export const GLOSSARY_JOKES: GlossaryJoke[] = [
  { term: '溢出', serious: '运算结果超出机器数所能表示的范围。', joke: '不是你学崩溃了，是数字装不下了。' },
  { term: '断流', serious: '流水线因相关或冲突出现空闲，不能连续工作。', joke: '不是网速差，是流水线卡壳了。' },
  { term: '缺页', serious: '访问的页面不在主存，触发缺页中断调入。', joke: '不是书掉页，是数据还没搬进来。' },
  { term: '假脱机', serious: 'SPOOLing 技术把独占设备改造成共享设备。', joke: '设备没有分身，是磁盘帮它排队。' },
  { term: '规格化', serious: '调整尾数，使最高有效位符合规定形式。', joke: '不是把生活规范化，是把小数点摆到该在的位置。' },
  { term: '菊花链', serious: '按链接顺序传递中断响应信号的优先级仲裁方式。', joke: '不是菊花茶，是中断优先级在排队。' },
];

export const PERSONA_QUESTIONS: PersonaQuestion[] = [
  {
    question: '开始复习一章前，你通常会？',
    options: [
      { text: '先翻目录和考点清单', persona: 0 },
      { text: '从第一题开始按顺序刷', persona: 1 },
      { text: '先看看今天有什么新题或新消息', persona: 2 },
      { text: '直接挑最可能考的大题攻克', persona: 3 },
    ],
  },
  {
    question: '遇到一道卡住的题，你会？',
    options: [
      { text: '先找类似题和常用套路', persona: 0 },
      { text: '把步骤拆开一步一步试', persona: 1 },
      { text: '立刻去问人或查解析，回来再试', persona: 2 },
      { text: '先跳过，把重点都扫完再处理', persona: 3 },
    ],
  },
  {
    question: '复习到后半程，你的状态更像？',
    options: [
      { text: '高频考点基本都在脑子里，越刷越顺', persona: 0 },
      { text: '按计划稳稳推进，进度不快但没掉队', persona: 1 },
      { text: '脑子里同时开着好多任务，随时切换', persona: 2 },
      { text: '已经把大块难点啃完，开始收尾', persona: 3 },
    ],
  },
];

export const PERSONAS: Persona[] = [
  {
    name: 'Cache 型选手',
    subtitle: '高频套路随手调用',
    desc: '你擅长抓住常用考点和典型解法，看到题目能迅速从脑海里调出相似套路。',
    tip: '偶尔也要回“主存”取取新知识，别只刷熟悉的题。',
  },
  {
    name: '流水线型选手',
    subtitle: '按步骤稳步推进',
    desc: '你喜欢把任务拆成阶段，一步一个节拍地完成，进度不一定最快，但很少乱。',
    tip: '遇到相关别硬冲，停一拍理清依赖反而更快。',
  },
  {
    name: '中断型选手',
    subtitle: '随时响应新问题',
    desc: '你思维活跃，一有新题或新想法就想立刻处理，反应快但容易被频繁打断。',
    tip: '给任务设个优先级，别让所有中断一起挤进 CPU。',
  },
  {
    name: 'DMA 型选手',
    subtitle: '直奔重点一次搞定',
    desc: '你不爱绕弯，擅长把大块任务直接推进目标，适合集中火力攻克综合题。',
    tip: '大方向对了，也别忘了回头做一次细节校验。',
  },
];

export const TECH_HIGHLIGHTS: TechHighlight[] = [
  { label: '技术栈', value: 'React 18 + Vite + TypeScript' },
  { label: '样式', value: 'Tailwind CSS 设计令牌' },
  { label: '公式渲染', value: 'Markdown + KaTeX' },
  { label: '数据存储', value: '浏览器 localStorage' },
  { label: '质量保障', value: 'Vitest + Testing Library + 题库审计' },
  { label: '部署方式', value: 'HashRouter，静态托管即用' },
];
