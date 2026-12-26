export interface FriendLink {
  id: string;
  name: string;
  tag: string;
  description: string;
  url: string;
  domain: string;
}

export const FRIEND_LINKS: FriendLink[] = [
  {
    id: 'ds-quiz',
    name: '数据结构刷题助手',
    tag: '刷题站点',
    description:
      '同作者的《数据结构》期末复习刷题站，覆盖线性表、栈和队列、树与图、查找与排序，支持章节练习、模拟考试、错题本与刷题激励。',
    url: 'https://ds-ka.traesite.cn/',
    domain: 'ds-ka.traesite.cn',
  },
  {
    id: 'painted-towns',
    name: '镇在画中',
    tag: '创意画风',
    description:
      '在浏览器里逛一座会换画风的小镇：枕河镇、汐见町、钟崖堡，写实、水彩、像素三种笔触，点街即入、一镜一景。',
    url: 'https://painted-towns-f75gxhr5rba.qoder.zone/',
    domain: 'painted-towns-f75gxhr5rba.qoder.zone',
  },
  {
    id: 'ds-visu',
    name: 'DS-Visu · 数据结构可视化教学站',
    tag: '可视化学习',
    description:
      '用交互动画演示顺序表、链表、栈、队列、树、图与排序等结构，伪代码同步高亮，配合刷题把过程看明白。',
    url: 'https://37meb78qgkwxcrcbuhb.traesite.cn/',
    domain: '37meb78qgkwxcrcbuhb.traesite.cn',
  },
];
