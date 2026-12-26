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
  {
    id: 'repo-github',
    name: 'CopKnowledgeAide · GitHub',
    tag: '开源仓库',
    description:
      '项目主仓库：完整源码、562 道题库、PRD / 技术设计与测试；欢迎 Star、提 Issue 或参与改进。',
    url: 'https://github.com/HXH-CX/CopKnowledgeAide',
    domain: 'github.com/HXH-CX/CopKnowledgeAide',
  },
  {
    id: 'repo-atomgit',
    name: 'CopKnowledgeAide · AtomGit',
    tag: '开源仓库',
    description: 'AtomGit 镜像仓库，与 GitHub 内容同步，提供国内访问备用入口。',
    url: 'https://atomgit.com/2602_95337256/CopKnowledgeAide',
    domain: 'atomgit.com/2602_95337256/CopKnowledgeAide',
  },
  {
    id: 'repo-gitee',
    name: 'CopKnowledgeAide · Gitee',
    tag: '开源仓库',
    description: 'Gitee 镜像仓库，与 GitHub 内容同步，国内访问更稳定；代码采用 MIT 许可。',
    url: 'https://gitee.com/crunchy-sucking-tubes/cop-knowledge-aide',
    domain: 'gitee.com/crunchy-sucking-tubes/cop-knowledge-aide',
  },
];
