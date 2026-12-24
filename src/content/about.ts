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
];

export const TECH_HIGHLIGHTS: TechHighlight[] = [
  { label: '技术栈', value: 'React 18 + Vite + TypeScript' },
  { label: '样式', value: 'Tailwind CSS 设计令牌' },
  { label: '公式渲染', value: 'Markdown + KaTeX' },
  { label: '数据存储', value: '浏览器 localStorage' },
  { label: '质量保障', value: 'Vitest + Testing Library + 题库审计' },
  { label: '部署方式', value: 'HashRouter，静态托管即用' },
];
