/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  beijingDayKey,
  beijingWeekStart,
  addDays,
  curatedUntilDay,
  isPubliclyVisible,
  selectTopPosts,
  moderateContent,
  cleanText,
  validateText,
  countChars,
  inspectImage,
  LIMITS,
} from '../../supabase/functions/comments-api/rules.mjs';

function fixture(name: string): Uint8Array {
  return new Uint8Array(readFileSync(new URL(`../test/fixtures/comments/${name}`, import.meta.url)));
}

describe('commentsRules 文本处理与审核', () => {
  it('正常题目讨论放行，求答案等正常表述不误杀', () => {
    const normal = moderateContent({
      title: 'Cache 题为什么选 C？',
      body: '按 32-9-6 算出 tag=17 位，选 C。求答案思路，正常讨论。',
    });
    expect(normal.allowed).toBe(true);
    expect(normal.categories).toEqual([]);
    expect(normal.score).toBe(0);
  });

  it('广告代考、联系方式与零宽/空格/繁体变体被拦截且不回显命中词', () => {
    const ad = moderateContent({ title: '低价代考', body: '加 微 信 abc12345，出售答案' });
    expect(ad.allowed).toBe(false);
    expect(ad.categories.map((item) => item.id)).toContain('ad');
    expect(ad.suggestion).toContain('广告');
    expect(JSON.stringify(ad)).not.toContain('abc12345');
    expect(JSON.stringify(ad)).not.toContain('低价代考');

    const contact = moderateContent({ title: '联系方式', body: '手机 13800138000，邮箱 test@example.com' });
    expect(contact.allowed).toBe(false);
    expect(contact.categories.map((item) => item.id)).toContain('privacy');

    const hidden = moderateContent({ title: '加\u200b微\u200b信', body: '出售\u200b答案' });
    expect(hidden.allowed).toBe(false);

    const traditional = moderateContent({ title: '賭博網站', body: '一起下注賭球' });
    expect(traditional.allowed).toBe(false);
    expect(traditional.categories.map((item) => item.id)).toContain('gambling');
  });

  it('辱骂、脚本、刷屏与隐私链接被拦截', () => {
    expect(moderateContent({ title: '你是傻逼吗', body: '正常正文内容' }).allowed).toBe(false);
    expect(moderateContent({ title: '测试', body: '<script>alert(1)</script>' }).allowed).toBe(false);
    expect(moderateContent({ title: '哈哈哈哈哈哈哈哈哈哈', body: '凑字数正文' }).allowed).toBe(false);
    expect(moderateContent({ title: '链接', body: '看这里 https://evil.example.com/x' }).allowed).toBe(false);
    expect(moderateContent({ title: '微信', body: '我的 vx: hello_world' }).allowed).toBe(false);
    expect(moderateContent({ title: '正常英文', body: 'USB 3.0 和 VXLAN 不是联系方式' }).allowed).toBe(true);
  });

  it('保留纯文本换行并清理控制/零宽字符与多余空行', () => {
    expect(cleanText('  第一行  \r\n\r\n\r\n 第二行\u200b\t  ')).toBe('第一行\n\n第二行');
    expect(cleanText('  标题\n换行  ', { multiline: false })).toBe('标题 换行');
    expect(countChars('计组😀')).toBe(3);
    expect(validateText('a', { min: 2, max: 5 }).ok).toBe(false);
    expect(validateText('  合法内容  ', { min: 2, max: 5 })).toMatchObject({ ok: true, text: '合法内容', length: 4 });
  });
});

describe('commentsRules 日期、可见性与 Top3', () => {
  it('北京时间日期边界与自然日加减正确', () => {
    expect(beijingDayKey(new Date('2026-12-25T15:59:59Z'))).toBe('2026-12-25');
    expect(beijingDayKey(new Date('2026-12-25T16:00:00Z'))).toBe('2026-12-26');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(curatedUntilDay('2026-12-25')).toBe('2026-12-28');
  });

  it('可见性：今日 active 与保留期内 curated 可见', () => {
    const today = '2026-12-28';
    expect(isPubliclyVisible({ status: 'active', created_day: '2026-12-28' }, today)).toBe(true);
    expect(isPubliclyVisible({ status: 'active', created_day: '2026-12-27' }, today)).toBe(false);
    expect(isPubliclyVisible({ status: 'curated', curated_until_day: '2026-12-28', created_day: '2026-12-25' }, today)).toBe(true);
    expect(isPubliclyVisible({ status: 'curated', curated_until_day: '2026-12-27', created_day: '2026-12-24' }, today)).toBe(false);
    expect(isPubliclyVisible({ status: 'hidden', created_day: '2026-12-28' }, today)).toBe(false);
  });

  it('Top3 按赞+回复降序，同分先发布者优先', () => {
    const posts = [
      { id: 'p-late', created_at: '2026-12-25T03:00:00Z' },
      { id: 'p-early', created_at: '2026-12-25T01:00:00Z' },
      { id: 'p-top', created_at: '2026-12-25T02:00:00Z' },
      { id: 'p-low', created_at: '2026-12-25T00:30:00Z' },
    ];
    const scores = new Map([
      ['p-late', 2],
      ['p-early', 2],
      ['p-top', 5],
      ['p-low', 0],
    ]);
    expect(selectTopPosts(posts, scores, 3).map((post) => post.id)).toEqual(['p-top', 'p-early', 'p-late']);
    expect(selectTopPosts(posts, scores, 3)).toHaveLength(LIMITS.topPostsPerDay);
  });
});

describe('commentsRules 图片校验', () => {
  it('接受合法 PNG / JPEG / WebP 并识别真实类型与尺寸', () => {
    expect(inspectImage(fixture('sample.png'))).toMatchObject({ ok: true, mime: 'image/png', width: 32, height: 32 });
    expect(inspectImage(fixture('sample.jpg'))).toMatchObject({ ok: true, mime: 'image/jpeg', width: 32, height: 32 });
    expect(inspectImage(fixture('sample.webp'))).toMatchObject({ ok: true, mime: 'image/webp', width: 32, height: 32 });
  });

  it('拒绝 EXIF、动图、尾部附加数据、过小尺寸与超限内容', () => {
    expect(inspectImage(fixture('sample-exif.jpg')).ok).toBe(false);
    expect(inspectImage(fixture('sample-animated.webp')).ok).toBe(false);
    expect(inspectImage(fixture('sample-trailing.png')).ok).toBe(false);
    expect(inspectImage(fixture('sample-small.png')).ok).toBe(false);
    expect(inspectImage(new Uint8Array(LIMITS.imageBytes + 1)).ok).toBe(false);
    expect(inspectImage(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>')).ok).toBe(false);
    expect(inspectImage(new Uint8Array(0)).ok).toBe(false);
  });
});

describe('commentsRules：北京时间周起始', () => {
  it('周一 00:00 切换新的一周，周日归入上一周', () => {
    expect(beijingWeekStart(new Date('2026-12-20T15:59:59Z'))).toBe('2026-12-14');
    expect(beijingWeekStart(new Date('2026-12-20T16:00:00Z'))).toBe('2026-12-21');
    expect(beijingWeekStart(new Date('2026-12-21T04:00:00Z'))).toBe('2026-12-21');
    expect(beijingWeekStart(new Date('2026-12-27T15:59:59Z'))).toBe('2026-12-21');
    expect(beijingWeekStart(new Date('2026-12-27T16:00:00Z'))).toBe('2026-12-28');
  });
});
