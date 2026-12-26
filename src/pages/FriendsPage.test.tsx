// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { FriendsPage } from './FriendsPage';

afterEach(() => {
  cleanup();
});

describe('FriendsPage', () => {
  it('展示友情链接标题、说明与六个站点 / 仓库卡片', () => {
    render(<FriendsPage />);

    expect(screen.getByRole('heading', { level: 1, name: '友情链接' })).toBeTruthy();
    expect(screen.getByText('几个同样认真做内容的小站，复习累了可以换个脑子逛逛。')).toBeTruthy();
    expect(screen.getAllByRole('link')).toHaveLength(6);
    expect(screen.getByText('刷题站点')).toBeTruthy();
    expect(screen.getByText('创意画风')).toBeTruthy();
    expect(screen.getByText('可视化学习')).toBeTruthy();
    expect(screen.getAllByText('开源仓库')).toHaveLength(3);
    expect(screen.getByText(/覆盖线性表、栈和队列、树与图、查找与排序/)).toBeTruthy();
    expect(screen.getByText(/枕河镇、汐见町、钟崖堡/)).toBeTruthy();
    expect(screen.getByText(/伪代码同步高亮/)).toBeTruthy();
    expect(screen.getByText(/项目主仓库：完整源码/)).toBeTruthy();
    expect(screen.getByText(/AtomGit 镜像仓库/)).toBeTruthy();
    expect(screen.getByText(/Gitee 镜像仓库/)).toBeTruthy();
  });

  it('每个卡片在新窗口打开对应站点并显示域名', () => {
    render(<FriendsPage />);

    const expected = [
      ['数据结构刷题助手', 'https://ds-ka.traesite.cn/', 'ds-ka.traesite.cn'],
      ['镇在画中', 'https://painted-towns-f75gxhr5rba.qoder.zone/', 'painted-towns-f75gxhr5rba.qoder.zone'],
      ['DS-Visu', 'https://37meb78qgkwxcrcbuhb.traesite.cn/', '37meb78qgkwxcrcbuhb.traesite.cn'],
      ['CopKnowledgeAide · GitHub', 'https://github.com/HXH-CX/CopKnowledgeAide', 'github.com/HXH-CX/CopKnowledgeAide'],
      ['CopKnowledgeAide · AtomGit', 'https://atomgit.com/2602_95337256/CopKnowledgeAide', 'atomgit.com/2602_95337256/CopKnowledgeAide'],
      ['CopKnowledgeAide · Gitee', 'https://gitee.com/crunchy-sucking-tubes/cop-knowledge-aide', 'gitee.com/crunchy-sucking-tubes/cop-knowledge-aide'],
    ];

    for (const [name, href, domain] of expected) {
      const link = screen.getByRole('link', { name: new RegExp(name) });
      expect(link.getAttribute('href')).toBe(href);
      expect(link.getAttribute('target')).toBe('_blank');
      expect(link.getAttribute('rel')).toContain('noopener');
      expect(link.getAttribute('rel')).toContain('noreferrer');
      expect(link.textContent).toContain(domain);
    }
  });
});
