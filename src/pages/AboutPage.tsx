import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Code,
  Coffee,
  Database,
  GraduationCap,
  HeartHandshake,
  Info,
  Lightbulb,
  Quote,
  Sparkles,
  Users,
} from 'lucide-react';
import { CHAPTERS } from '../content/chapters';
import { QUESTIONS } from '../content';
import {
  ABOUT_INTRO,
  CREATORS,
  FUNNY_STORIES,
  MOTIVATIONAL_QUOTES,
  TECH_HIGHLIGHTS,
  TESTER_TRIBUTES,
  type AboutCredit,
} from '../content/about';
import { PRIMARY_BTN, SECONDARY_BTN } from '../lib/ui';

export function AboutPage() {
  const stats = [
    { value: `${CHAPTERS.length} 章`, label: '教材章节覆盖' },
    { value: `${QUESTIONS.length} 题`, label: '单选 / 判断 / 填空 / 简答 / 计算' },
    { value: '0', label: '注册与登录' },
    { value: '本机', label: '学习数据仅存浏览器' },
  ];

  return (
    <div className="mx-auto max-w-[960px]">
      <section className="rounded-card border border-line bg-surface p-8 shadow-card">
        <div className="flex items-start justify-between gap-8">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-xs font-medium text-primary">
              <Info size={13} />
              关于本站
            </span>
            <h1 className="mt-4 text-3xl font-semibold tracking-tight">关于计组刷题助手</h1>
            <p className="mt-2 max-w-[600px] text-[15px] leading-relaxed text-ink-secondary">
              把期末复习拆成一道道可以搞定的小题。
            </p>
            <div className="mt-5 flex flex-wrap gap-2 text-xs text-ink-secondary">
              <span className="rounded-full border border-line bg-bg px-3 py-1">计算机组成原理 · 第六版</span>
              <span className="rounded-full border border-line bg-bg px-3 py-1">纯前端静态 SPA</span>
              <span className="rounded-full border border-line bg-bg px-3 py-1">桌面端学习工具</span>
            </div>
          </div>
          <div className="flex h-28 w-28 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
            <GraduationCap size={52} />
          </div>
        </div>

        <div className="mt-7 grid grid-cols-4 gap-4 border-t border-line pt-6">
          {stats.map((item) => (
            <div key={item.label} className="rounded-card bg-bg px-4 py-3.5">
              <div className="text-xl font-semibold text-primary">{item.value}</div>
              <div className="mt-1 text-xs leading-5 text-ink-secondary">{item.label}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-6 rounded-card border border-line bg-surface p-6 shadow-card">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <BookOpen size={18} className="text-primary" />
          为什么做这个站
        </h2>
        <div className="mt-3 space-y-3 text-[15px] leading-[1.85] text-ink-secondary">
          {ABOUT_INTRO.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
      </section>

      <div className="mt-6 grid grid-cols-2 gap-4">
        <CreditSection
          icon={<Users size={18} className="text-primary" />}
          title="创作者"
          items={CREATORS}
        />
        <CreditSection
          icon={<HeartHandshake size={18} className="text-primary" />}
          title="致敬测试人员名单"
          subtitle="感谢以下参与试做与反馈的伙伴（个人与集体署名，名单持续补充中）。"
          items={TESTER_TRIBUTES}
        />
      </div>

      <section className="mt-7">
        <div className="mb-4">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Lightbulb size={20} className="text-primary" />
            给复习中的你
          </h2>
          <p className="mt-1 text-sm text-ink-secondary">几句来自计组知识点的土味鼓励，学累了就抬头看一眼。</p>
        </div>
        <div className="grid grid-cols-2 gap-4">
          {MOTIVATIONAL_QUOTES.map((quote) => (
            <article key={quote.text} className="rounded-card border border-line bg-surface p-5 shadow-card">
              <Quote size={18} className="text-primary opacity-50" />
              <p className="mt-2 text-[15px] font-medium leading-relaxed text-ink">“{quote.text}”</p>
              <span className="mt-3 inline-flex rounded-full bg-primary-soft px-2.5 py-1 text-[11px] font-medium text-primary">
                {quote.tag}
              </span>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-7">
        <div className="mb-4">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Coffee size={20} className="text-primary" />
            机房小故事
          </h2>
          <p className="mt-1 text-sm text-ink-secondary">纯属虚构；如有雷同，一定是知识点太难记了。</p>
        </div>
        <div className="grid grid-cols-2 gap-4">
          {FUNNY_STORIES.map((story) => (
            <article key={story.title} className="flex flex-col rounded-card border border-line bg-surface p-5 shadow-card">
              <h3 className="text-[15px] font-semibold text-ink">{story.title}</h3>
              <p className="mt-2 flex-1 text-sm leading-7 text-ink-secondary">{story.body}</p>
              <p className="mt-4 border-t border-line pt-3 text-xs font-medium leading-relaxed text-primary">
                一句话记住：{story.punchline}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-7 rounded-card border border-line bg-surface p-6 shadow-card">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold">
              <Code size={18} className="text-primary" />
              技术小档案
            </h2>
            <p className="mt-1 text-sm text-ink-secondary">一个小而全的纯前端项目，认真对待每一道题和每一次判分。</p>
          </div>
          <Database size={20} className="shrink-0 text-primary" />
        </div>
        <dl className="mt-5 grid grid-cols-3 gap-4">
          {TECH_HIGHLIGHTS.map((item) => (
            <div key={item.label} className="rounded-card bg-bg p-4">
              <dt className="text-xs text-ink-secondary">{item.label}</dt>
              <dd className="mt-1.5 text-sm font-medium leading-relaxed text-ink">{item.value}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-5 rounded-btn border border-line bg-bg px-4 py-3 text-sm leading-relaxed text-ink-secondary">
          <strong className="font-medium text-ink">数据说明：</strong>
          无需注册登录，题库与学习记录都保存在本机浏览器；换浏览器或清理站点数据前，建议到学习报告页导出 JSON 备份。
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link to="/practice" className={PRIMARY_BTN}>
            开始刷题
            <ArrowRight size={15} />
          </Link>
          <Link to="/report" className={SECONDARY_BTN}>
            查看学习报告
          </Link>
          <span className="ml-auto inline-flex items-center gap-1.5 text-xs text-ink-secondary">
            <Sparkles size={14} className="text-primary" />
            版本持续更新中
          </span>
        </div>
      </section>

      <p className="mt-6 text-center text-xs leading-6 text-ink-secondary">
        本站仅用于课程复习；题目与解析据课程资料整理，如发现错误欢迎指正。
        <br />
        愿你合上教材时，脑子里不只剩“好像都看过”。
      </p>
    </div>
  );
}

interface CreditSectionProps {
  icon: ReactNode;
  title: string;
  subtitle?: string;
  items: AboutCredit[];
}

function CreditSection({ icon, title, subtitle, items }: CreditSectionProps) {
  return (
    <section className="rounded-card border border-line bg-surface p-6 shadow-card">
      <h2 className="flex items-center gap-2 text-base font-semibold">
        {icon}
        {title}
      </h2>
      {subtitle && <p className="mt-1 text-xs leading-5 text-ink-secondary">{subtitle}</p>}
      <div className="mt-4 space-y-3">
        {items.map((item) => (
          <article key={item.name} className="rounded-card bg-bg p-4">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold text-ink">{item.name}</h3>
              <span className="rounded-full bg-primary-soft px-2.5 py-0.5 text-[11px] font-medium text-primary">
                {item.role}
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-6 text-ink-secondary">{item.note}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
