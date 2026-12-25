export const RULES_VERSION = 1;

export const POST_TAGS = Object.freeze([
  { value: 'bug', label: 'Bug 反馈' },
  { value: 'question', label: '题目讨论' },
  { value: 'suggestion', label: '建议' },
]);

export const TAG_LABELS = Object.freeze({
  bug: 'Bug 反馈',
  question: '题目讨论',
  suggestion: '建议',
});

export const LIMITS = Object.freeze({
  titleMin: 2,
  titleMax: 50,
  bodyMin: 2,
  bodyMax: 500,
  replyMin: 1,
  replyMax: 300,
  imagesPerPost: 2,
  imageBytes: 1024 * 1024,
  imageMinSide: 16,
  imageMaxSide: 1600,
  imagesPerDeviceDay: 6,
  imagesPerIpDay: 40,
  postsPerDeviceDay: 1,
  postsPerIpDay: 20,
  repliesPerDeviceDay: 8,
  repliesPerIpDay: 80,
  likesPerDeviceDay: 60,
  likesPerIpDay: 300,
  reportsPerDeviceDay: 20,
  ipRequestsPerMinute: 300,
  ipRequestsPerHour: 3000,
  ipWritesPerMinute: 60,
  ipWritesPerHour: 600,
  reportHideThreshold: 3,
  topPostsPerDay: 3,
  curatedKeepDays: 3,
  maxCurated: 9,
  pendingImageTtlMs: 60 * 60 * 1000,
  feedPostsLimit: 100,
  feedRepliesLimit: 500,
  jsonBodyBytes: 8 * 1024,
  imageUploadBytes: 1100 * 1024,
  deviceIdPattern: /^[a-f0-9]{16,64}$/,
  leaderboardTop: 50,
  leaderboardNicknameMin: 2,
  leaderboardNicknameMax: 12,
  leaderboardDailyCap: 100,
  leaderboardWeeklyCap: 700,
  leaderboardReportsPerDeviceDay: 20,
  leaderboardKeepWeeks: 1,
  leaderboardMaxStreakDays: 60,
});

export const DEFAULT_ALLOWED_ORIGINS = Object.freeze([
  'https://cop-quiz-f75gxhr5rba.qoder.zone',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
]);

export function countChars(text) {
  return Array.from(typeof text === 'string' ? text : '').length;
}

const INVISIBLE_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u00AD\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g;

export function cleanText(raw, { multiline = true } = {}) {
  if (typeof raw !== 'string') return '';
  let text = raw.replace(/\r\n?/g, '\n').replace(INVISIBLE_RE, '');
  if (!multiline) {
    return text.replace(/[\s\u3000]+/g, ' ').trim();
  }
  return text
    .split('\n')
    .map((line) => line.replace(/[ \u3000]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function validateText(raw, { min, max, multiline = true }) {
  const text = cleanText(raw, { multiline });
  const length = countChars(text);
  if (length < min || length > max) return { ok: false, code: 'invalid_input', text, length };
  return { ok: true, text, length };
}

const TRAD_MAP = {
  賭: '赌', 場: '场', 詐: '诈', 騙: '骗', 錢: '钱', 貸: '贷', 殺: '杀', 槍: '枪',
  彈: '弹', 藥: '药', 賣: '卖', 買: '买', 網: '网', 黃: '黄', 視: '视', 頻: '频',
  約: '约', 砲: '炮', 證: '证', 號: '号', 碼: '码', 掃: '扫', 聯: '联', 繫: '系',
  學: '学', 試: '试', 題: '题', 補: '补', 習: '习', 襲: '袭', 擊: '击', 動: '动',
  員: '员', 團: '团', 夥: '伙', 幫: '帮', 廣: '广', 註: '注', 冊: '册', 領: '领',
  紅: '红', 轉: '转', 賬: '账', 戶: '户', 稱: '称', 銀: '银',
};

function foldText(text) {
  let folded = text.normalize('NFKC').toLowerCase().replace(INVISIBLE_RE, '');
  folded = folded.replace(/[\u3400-\u9fff]/g, (ch) => TRAD_MAP[ch] || ch);
  return folded;
}

function toCompact(folded) {
  return folded.replace(/[^\p{L}\p{N}]+/gu, '');
}

function asciiTerms(terms) {
  return terms.map((term) => toCompact(foldText(term))).filter(Boolean);
}

const CONTACT_PATTERNS = [
  /(?:^|[^\d])(?:\+?86[\s-]?)?1[3-9]\d[\s-]?\d{4}[\s-]?\d{4}(?:[^\d]|$)/,
  /(?:^|[^\d])[1-9]\d{5}(?:19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])\d{3}[\dx](?:[^\d]|$)/,
  /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/,
  /(?:https?:\/\/|www\.[a-z0-9-]+\.[a-z]{2,})/,
  /(?:^|[^a-z0-9-])[a-z0-9-]{2,}\.(?:com|cn|net|org|top|xyz|vip|cc|me|io|link|site|app|dev|info|club|shop|store|fun|online|tech|pro|icu|buzz|work)(?:\/|\b)/,
  /(?:qq|扣扣|企鹅)\s*(?:号|群)?\s*[:：]?\s*[1-9]\d{4,11}/,
  /(?:加|➕|\+)\s*(?:我\s*)?(?:微信|薇信|weixin|wechat|vx|wx|v信|qq|扣扣|好友|群)/,
  /(?:微信|薇信|weixin|wechat|vx|wx|v信)\s*(?:号|id)?\s*[:：]\s*[a-z0-9_-]{4,}/,
  /(?:^|[^a-z0-9])(?:vx|wx)(?![a-z0-9])/,
  /(?:扫码|扫一扫|二维码)/,
];

const RULES = [
  {
    id: 'illegal',
    label: '违法违规内容',
    severity: 95,
    patterns: [
      /(?:颠覆国家|分裂国家|煽动分裂|恐怖组织|暴恐音视频|宣扬恐怖主义|邪教组织|法轮功|非法集资|洗钱|办假证|假证件|买卖身份证|出售身份证|毒品交易)/,
    ],
    terms: ['颠覆国家', '分裂国家', '煽动分裂', '恐怖组织', '暴恐音视频', '宣扬恐怖主义', '邪教组织', '法轮功', '非法集资', '洗钱', '办假证', '假证件', '买卖身份证', '出售身份证', '毒品交易'],
    suggestion: '内容涉及违法违规信息，请修改后再发布。',
  },
  {
    id: 'porn',
    label: '色情低俗内容',
    severity: 95,
    patterns: [],
    terms: ['约炮', '裸聊', '色情', '黄片', '黄网', '成人视频', '成人网站', '嫖娼', '卖淫', '援交', '性服务', '福利姬', '做爱', '性交', '口交', '肛交', '迷奸', '强奸', '轮奸', '偷拍裙底', '偷拍视频', '裸照', '裸贷'],
    suggestion: '内容包含色情低俗信息，请修改后再发布。',
  },
  {
    id: 'violence',
    label: '暴恐自残内容',
    severity: 95,
    patterns: [],
    terms: ['杀人', '砍人', '捅死', '弄死', '恐怖袭击', '爆炸袭击', '血腥', '肢解', '分尸', '虐杀', '自杀', '自残', '割腕', '跳楼', '上吊', '服毒', '吞药', '烧炭'],
    suggestion: '内容包含暴力或自伤风险信息，请修改后再发布。',
  },
  {
    id: 'drugs',
    label: '毒品违禁品',
    severity: 95,
    patterns: [],
    terms: ['毒品', '冰毒', '海洛因', '摇头丸', '大麻', 'k粉', '可卡因', '鸦片', '迷药', '听话水', '笑气', '枪支', '弹药', '炸弹', '爆炸物', '雷管', '炸药', '管制刀具', '仿真枪', '自制枪'],
    suggestion: '内容涉及违禁品或危险物品，请修改后再发布。',
  },
  {
    id: 'gambling',
    label: '赌博信息',
    severity: 90,
    patterns: [],
    terms: ['博彩', '赌场', '网上赌场', '下注', '赌球', '赌马', '六合彩', '时时彩', '百家乐', '老虎机', '棋牌充值', '提现秒到', '杀猪盘', '资金盘'],
    suggestion: '请勿发布赌博或诈骗相关信息。',
  },
  {
    id: 'fraud',
    label: '诈骗/刷单信息',
    severity: 90,
    patterns: [],
    terms: ['刷单', '返利', '兼职日结', '日赚', '稳赚不赔', '高额回报', '贷款秒批', '无抵押贷款', '套现', '花呗套现', '信用卡套现', '冒充客服', '冒充公检法', '解除防沉迷', '游戏代练', '低价代充', '免费领取', '扫码领取', '进群领', '加群领'],
    suggestion: '请勿发布刷单、返利或诈骗引流信息。',
  },
  {
    id: 'ad',
    label: '广告/代考引流',
    severity: 85,
    patterns: [/加\s*(?:v|vx|wx)(?![a-z])/i, /(?:代考|代写|代做作业|代刷网课|卖答案|出售答案|答案出售|考试原题|泄题|作弊器|作弊设备|考试作弊|考试包过|包过班|内部题库|一手货源|招代理|代理招商|推广引流|引流加粉|私聊我|加群|加我|低价出售|高价回收|刷课|代看网课|论文代写|代发论文)/],
    terms: ['加微信', '加我微信', '加个微信', '加下微信', '加qq', '加扣扣', '加群', '加我', '扫码加', '扫码进群', '代考', '代写', '代做作业', '代刷网课', '卖答案', '出售答案', '答案出售', '考试原题', '泄题', '作弊器', '作弊设备', '考试作弊', '考试包过', '包过班', '内部题库', '一手货源', '招代理', '代理招商', '推广引流', '引流加粉', '私聊我', '低价出售', '高价回收', '刷课', '代看网课', '论文代写', '代发论文'],
    suggestion: '请勿发布广告、代考或引流信息；如需讨论题目请直接描述问题。',
  },
  {
    id: 'privacy',
    label: '个人联系方式/链接',
    severity: 85,
    patterns: CONTACT_PATTERNS,
    terms: [],
    suggestion: '请勿在公共评论区留下手机号、QQ/微信、二维码、邮箱或外部链接。',
  },
  {
    id: 'abuse',
    label: '辱骂/人身攻击',
    severity: 75,
    patterns: [/(?:^|[^a-z0-9])(?:sb|nmsl|cnm|mdzz)(?![a-z0-9])/i],
    terms: ['傻逼', '傻b', '傻比', '煞笔', '沙比', '脑残', '智障', '弱智', '贱人', '婊子', '去死', '滚蛋', '废物', '垃圾人', '狗东西', '畜生', '杂种', '你妈', '操你', '草泥马', 'nmsl', '死全家', '全家死', '狗娘养的', '杂碎', '人渣'],
    suggestion: '请文明交流，避免辱骂或人身攻击。',
  },
  {
    id: 'malicious',
    label: '恶意代码/标签',
    severity: 95,
    patterns: [/<\s*script\b|<\/\s*script\s*>|javascript\s*:|data\s*:\s*text\/html|onerror\s*=|onload\s*=|<\s*iframe\b|<\s*svg\b/i],
    terms: [],
    suggestion: '请勿发布包含 HTML、脚本或可执行标签的内容。',
  },
  {
    id: 'spam',
    label: '灌水/刷屏',
    severity: 60,
    patterns: [
      /([\u4e00-\u9fff])\1{7,}/u,
      /([\u4e00-\u9fff]{2,4})\1{4,}/u,
      /([^\p{L}\p{N}\s])\1{11,}/u,
    ],
    terms: [],
    suggestion: '请勿重复刷屏或发布无意义内容。',
  },
];

for (const rule of RULES) {
  rule.compactTerms = asciiTerms(rule.terms || []);
}

export function moderateContent({ title = '', body = '', extra = '' } = {}) {
  const combined = [title, body, extra].filter((part) => typeof part === 'string' && part.length > 0).join('\n');
  const folded = foldText(combined);
  const compact = toCompact(folded);
  const categories = [];
  for (const rule of RULES) {
    let hit = false;
    for (const pattern of rule.patterns) {
      pattern.lastIndex = 0;
      if (pattern.test(folded)) {
        hit = true;
        break;
      }
    }
    if (!hit) {
      for (const term of rule.compactTerms) {
        if (term && compact.includes(term)) {
          hit = true;
          break;
        }
      }
    }
    if (hit) {
      categories.push({ id: rule.id, label: rule.label, severity: rule.severity });
    }
  }
  categories.sort((a, b) => b.severity - a.severity);
  const allowed = categories.length === 0;
  const score = allowed ? 0 : Math.min(100, Math.max(...categories.map((item) => item.severity)) + (categories.length - 1) * 5);
  const suggestions = [];
  for (const item of categories) {
    const rule = RULES.find((entry) => entry.id === item.id);
    if (rule && !suggestions.includes(rule.suggestion)) suggestions.push(rule.suggestion);
  }
  return {
    allowed,
    score,
    categories: categories.map(({ id, label, severity }) => ({ id, label, severity })),
    suggestion: suggestions.join(' '),
    summary: {
      version: RULES_VERSION,
      score,
      categories: categories.map((item) => item.id),
    },
  };
}

export function beijingDayKey(input = Date.now()) {
  const ms = input instanceof Date ? input.getTime() : typeof input === 'number' ? input : Date.parse(input);
  const shifted = new Date(ms + 8 * 60 * 60 * 1000);
  return shifted.toISOString().slice(0, 10);
}

export function addDays(dayKey, days) {
  const [year, month, day] = dayKey.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function beijingWeekStart(input = Date.now()) {
  const dayKey = beijingDayKey(input);
  const [year, month, day] = dayKey.split('-').map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return addDays(dayKey, weekday === 0 ? -6 : 1 - weekday);
}

export function curatedUntilDay(dayKey) {
  return addDays(dayKey, LIMITS.curatedKeepDays);
}

export function isPubliclyVisible(post, today = beijingDayKey()) {
  if (!post) return false;
  if (post.status === 'active') return post.created_day === today || post.createdDay === today;
  if (post.status === 'curated') {
    const until = post.curated_until_day ?? post.curatedUntilDay;
    return typeof until === 'string' && until >= today;
  }
  return false;
}

function timeValue(post) {
  const value = post.created_at ?? post.createdAt;
  const ms = typeof value === 'number' ? value : Date.parse(value);
  return Number.isFinite(ms) ? ms : 0;
}

export function selectTopPosts(posts, scoreById, limit = LIMITS.topPostsPerDay) {
  return [...posts].sort((a, b) => {
    const scoreDiff = (scoreById.get(b.id) || 0) - (scoreById.get(a.id) || 0);
    if (scoreDiff !== 0) return scoreDiff;
    const timeDiff = timeValue(a) - timeValue(b);
    if (timeDiff !== 0) return timeDiff;
    return String(a.id).localeCompare(String(b.id));
  }).slice(0, limit);
}

export function updateFingerprint(parts) {
  return JSON.stringify(parts);
}

function readU16BE(bytes, offset) {
  return (bytes[offset] << 8) | bytes[offset + 1];
}

function readU32BE(bytes, offset) {
  return ((bytes[offset] << 24) | (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3]) >>> 0;
}

function readU32LE(bytes, offset) {
  return (bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16) | (bytes[offset + 3] << 24)) >>> 0;
}

let crcTable = null;
function crc32(bytes, start, length) {
  if (!crcTable) {
    crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n += 1) {
      let c = n;
      for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[n] = c >>> 0;
    }
  }
  let crc = 0xffffffff;
  for (let i = start; i < start + length; i += 1) crc = crcTable[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function suspiciousPayload(bytes) {
  const text = new TextDecoder('latin1').decode(bytes).toLowerCase();
  return /<script|<\/script|<iframe|javascript:|<\?php|<svg/.test(text);
}

function checkDimensions(width, height) {
  if (!Number.isInteger(width) || !Number.isInteger(height)) return false;
  return width >= LIMITS.imageMinSide && height >= LIMITS.imageMinSide && width <= LIMITS.imageMaxSide && height <= LIMITS.imageMaxSide;
}

function inspectPng(bytes) {
  if (bytes.length < 33) return null;
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  for (let i = 0; i < signature.length; i += 1) if (bytes[i] !== signature[i]) return null;
  let offset = 8;
  let width = 0;
  let height = 0;
  let hasIdat = false;
  let hasIend = false;
  let first = true;
  const allowedChunks = new Set(['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS', 'gAMA', 'cHRM', 'sRGB', 'pHYs', 'bKGD', 'sBIT']);
  while (offset < bytes.length) {
    if (offset + 12 > bytes.length) return { ok: false, code: 'invalid_upload' };
    const length = readU32BE(bytes, offset);
    const typeStart = offset + 4;
    const dataStart = offset + 8;
    const crcStart = dataStart + length;
    if (crcStart + 4 > bytes.length) return { ok: false, code: 'invalid_upload' };
    const type = String.fromCharCode(bytes[typeStart], bytes[typeStart + 1], bytes[typeStart + 2], bytes[typeStart + 3]);
    if (!/^[A-Za-z]{4}$/.test(type) || !allowedChunks.has(type)) return { ok: false, code: 'invalid_upload' };
    const expectedCrc = readU32BE(bytes, crcStart);
    if (crc32(bytes, typeStart, 4 + length) !== expectedCrc) return { ok: false, code: 'invalid_upload' };
    if (first) {
      first = false;
      if (type !== 'IHDR' || length !== 13) return { ok: false, code: 'invalid_upload' };
      width = readU32BE(bytes, dataStart);
      height = readU32BE(bytes, dataStart + 4);
      const bitDepth = bytes[dataStart + 8];
      const colorType = bytes[dataStart + 9];
      if (![8, 16].includes(bitDepth) || ![0, 2, 3, 4, 6].includes(colorType)) return { ok: false, code: 'invalid_upload' };
    } else if (type === 'IDAT') {
      hasIdat = true;
    } else if (type === 'IEND') {
      if (length !== 0) return { ok: false, code: 'invalid_upload' };
      hasIend = true;
      offset = crcStart + 4;
      break;
    }
    offset = crcStart + 4;
  }
  if (!hasIend || !hasIdat || offset !== bytes.length || !checkDimensions(width, height)) return { ok: false, code: 'invalid_upload' };
  return { ok: true, mime: 'image/png', ext: 'png', width, height, size: bytes.length };
}

function inspectJpeg(bytes) {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  if (bytes[bytes.length - 2] !== 0xff || bytes[bytes.length - 1] !== 0xd9) return { ok: false, code: 'invalid_upload' };
  let offset = 2;
  let width = 0;
  let height = 0;
  let hasSos = false;
  let hasSof = false;
  while (offset + 1 < bytes.length) {
    if (bytes[offset] !== 0xff) return { ok: false, code: 'invalid_upload' };
    while (offset < bytes.length && bytes[offset] === 0xff) offset += 1;
    if (offset >= bytes.length) return { ok: false, code: 'invalid_upload' };
    const marker = bytes[offset];
    offset += 1;
    if (marker === 0xd9) break;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (offset + 2 > bytes.length) return { ok: false, code: 'invalid_upload' };
    const length = readU16BE(bytes, offset);
    if (length < 2 || offset + length > bytes.length) return { ok: false, code: 'invalid_upload' };
    if (marker === 0xda) {
      hasSos = true;
      offset += length;
      break;
    }
    const allowed = marker === 0xe0 || marker === 0xdb || marker === 0xc4 || marker === 0xdd
      || marker === 0xc0 || marker === 0xc1 || marker === 0xc2 || marker === 0xcc;
    if (!allowed) return { ok: false, code: 'invalid_upload' };
    if ((marker === 0xc0 || marker === 0xc1 || marker === 0xc2) && !hasSof) {
      if (length < 8) return { ok: false, code: 'invalid_upload' };
      height = readU16BE(bytes, offset + 3);
      width = readU16BE(bytes, offset + 5);
      hasSof = true;
    }
    offset += length;
  }
  if (!hasSos || !hasSof || !checkDimensions(width, height)) return { ok: false, code: 'invalid_upload' };
  if (offset >= bytes.length - 2) return { ok: false, code: 'invalid_upload' };
  for (let i = offset; i < bytes.length - 1; i += 1) {
    if (bytes[i] !== 0xff) continue;
    const next = bytes[i + 1];
    if (next === 0xe1 || next === 0xe2 || next === 0xed || next === 0xfe) return { ok: false, code: 'invalid_upload' };
  }
  if (suspiciousPayload(bytes)) return { ok: false, code: 'invalid_upload' };
  return { ok: true, mime: 'image/jpeg', ext: 'jpg', width, height, size: bytes.length };
}

function inspectWebpHint(type, bytes) {
  if (type === 'VP8 ') {
    if (bytes.length < 10) return null;
    if (bytes[3] !== 0x9d || bytes[4] !== 0x01 || bytes[5] !== 0x2a) return null;
    const width = (bytes[6] | (bytes[7] << 8)) & 0x3fff;
    const height = (bytes[8] | (bytes[9] << 8)) & 0x3fff;
    return { width, height };
  }
  if (type === 'VP8L') {
    if (bytes.length < 5 || bytes[0] !== 0x2f) return null;
    const b = bytes[1] | (bytes[2] << 8) | (bytes[3] << 16) | (bytes[4] << 24);
    return { width: (b & 0x3fff) + 1, height: ((b >> 14) & 0x3fff) + 1 };
  }
  return null;
}

function inspectWebp(bytes) {
  if (bytes.length < 20) return null;
  const riff = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  if (riff !== 'RIFF') return null;
  const webp = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
  if (webp !== 'WEBP') return null;
  if (readU32LE(bytes, 4) + 8 !== bytes.length) return { ok: false, code: 'invalid_upload' };
  let offset = 12;
  let width = 0;
  let height = 0;
  let first = true;
  let hasImage = false;
  while (offset + 8 <= bytes.length) {
    const type = String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3]);
    const size = readU32LE(bytes, offset + 4);
    const dataStart = offset + 8;
    const dataEnd = dataStart + size;
    const paddedEnd = dataEnd + (size % 2);
    if (dataEnd > bytes.length || paddedEnd > bytes.length) return { ok: false, code: 'invalid_upload' };
    if (type === 'EXIF' || type === 'XMP ' || type === 'ICCP' || type === 'ANIM' || type === 'ANMF') return { ok: false, code: 'invalid_upload' };
    if (first) {
      first = false;
      if (type === 'VP8X') {
        if (size < 10) return { ok: false, code: 'invalid_upload' };
        const flags = bytes[dataStart];
        if (flags & 0x2e) return { ok: false, code: 'invalid_upload' };
        width = 1 + (bytes[dataStart + 4] | (bytes[dataStart + 5] << 8) | (bytes[dataStart + 6] << 16));
        height = 1 + (bytes[dataStart + 7] | (bytes[dataStart + 8] << 8) | (bytes[dataStart + 9] << 16));
      } else if (type === 'VP8 ' || type === 'VP8L') {
        const dims = inspectWebpHint(type, bytes.subarray(dataStart, dataEnd));
        if (!dims) return { ok: false, code: 'invalid_upload' };
        width = dims.width;
        height = dims.height;
        hasImage = true;
      } else {
        return { ok: false, code: 'invalid_upload' };
      }
    } else {
      if (type === 'VP8 ' || type === 'VP8L') {
        if (!hasImage) {
          const dims = inspectWebpHint(type, bytes.subarray(dataStart, dataEnd));
          if (!dims) return { ok: false, code: 'invalid_upload' };
          if (!width) width = dims.width;
          if (!height) height = dims.height;
        }
        hasImage = true;
      } else if (type !== 'ALPH' && type !== 'VP8X') {
        return { ok: false, code: 'invalid_upload' };
      }
    }
    offset = paddedEnd;
  }
  if (offset !== bytes.length || !hasImage || !checkDimensions(width, height)) return { ok: false, code: 'invalid_upload' };
  if (suspiciousPayload(bytes)) return { ok: false, code: 'invalid_upload' };
  return { ok: true, mime: 'image/webp', ext: 'webp', width, height, size: bytes.length };
}

export function inspectImage(bytes) {
  if (!(bytes instanceof Uint8Array)) return { ok: false, code: 'invalid_upload' };
  if (bytes.length === 0) return { ok: false, code: 'invalid_upload' };
  if (bytes.length > LIMITS.imageBytes) return { ok: false, code: 'invalid_upload', reason: 'too_large' };
  const png = inspectPng(bytes);
  if (png) return png;
  const jpeg = inspectJpeg(bytes);
  if (jpeg) return jpeg;
  const webp = inspectWebp(bytes);
  if (webp) return webp;
  return { ok: false, code: 'invalid_upload' };
}