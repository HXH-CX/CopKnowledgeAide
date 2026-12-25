import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookMarked,
  BookOpen,
  Brain,
  Code,
  Coffee,
  Database,
  Dices,
  GraduationCap,
  HeartHandshake,
  Info,
  Lightbulb,
  Quote,
  RefreshCw,
  Sparkles,
  Users,
} from 'lucide-react';
import { CHAPTERS } from '../content/chapters';
import { QUESTIONS } from '../content';
import {
  ABOUT_INTRO,
  CHEER_LINES,
  CREATORS,
  FUN_FACTS,
  FUNNY_STORIES,
  GLOSSARY_JOKES,
  MOTIVATIONAL_QUOTES,
  PERSONA_QUESTIONS,
  PERSONAS,
  TECH_HIGHLIGHTS,
  TESTER_TRIBUTES,
  type AboutCredit,
} from '../content/about';
import { PRIMARY_BTN, SECONDARY_BTN } from '../lib/ui';

export function AboutPage() {
  const [cheerIndex, setCheerIndex] = useState(0);
  const stats = [
    { value: `${CHAPTERS.length} 章`, label: '教材章节覆盖' },
    { value: `${QUESTIONS.length} 题`, label: '单选 / 判断 / 填空 / 简答 / 计算' },
    { value: '0', label: '注册与登录' },
    { value: '本机', label: '学习数据仅存浏览器' },
  ];

  return (
    <div className="mx-auto max-w-[960px]">
      <section className="rounded-card border border-line bg-surface p-5 shadow-card sm:p-8">
        <div className="flex items-start justify-between gap-4 sm:gap-8">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-xs font-medium text-primary">
              <Info size={13} />
              关于本站
            </span>
            <h1 className="mt-4 text-2xl font-semibold tracking-tight sm:text-3xl">关于计组刷题助手</h1>
            <p className="mt-2 max-w-[600px] text-[15px] leading-relaxed text-ink-secondary">
              把期末复习拆成一道道可以搞定的小题。
            </p>
            <div className="mt-5 flex flex-wrap gap-2 text-xs text-ink-secondary">
              <span className="rounded-full border border-line bg-bg px-3 py-1">计算机组成原理 · 第六版</span>
              <span className="rounded-full border border-line bg-bg px-3 py-1">纯前端静态 SPA</span>
              <span className="rounded-full border border-line bg-bg px-3 py-1">桌面 / 手机自适应</span>
            </div>
          </div>
          <div className="hidden h-28 w-28 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary sm:flex">
            <GraduationCap size={52} />
          </div>
        </div>

        <div className="mt-7 grid grid-cols-2 gap-3 border-t border-line pt-6 sm:grid-cols-4 sm:gap-4">
          {stats.map((item) => (
            <div key={item.label} className="rounded-card bg-bg px-3 py-3 sm:px-4 sm:py-3.5">
              <div className="text-xl font-semibold text-primary">{item.value}</div>
              <div className="mt-1 text-xs leading-5 text-ink-secondary">{item.label}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-6 rounded-card border border-line bg-surface p-4 shadow-card sm:p-6">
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

      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
        <CreditSection icon={<Users size={18} className="text-primary" />} title="创作者" items={CREATORS} />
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
        <div className="mb-4 flex flex-col gap-3 rounded-card border border-line bg-primary-soft px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-5">
          <div className="flex min-w-0 items-start gap-3">
            <Dices size={19} className="mt-0.5 shrink-0 text-primary" />
            <div className="min-w-0">
              <div className="text-xs font-medium text-primary">今日抽签</div>
              <p className="mt-1 text-[15px] font-medium leading-relaxed text-ink">{CHEER_LINES[cheerIndex]}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setCheerIndex((index) => (index + 1) % CHEER_LINES.length)}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 self-start rounded-btn border border-line bg-surface px-3 text-xs font-medium text-ink transition-colors hover:border-primary hover:text-primary sm:h-9 sm:self-auto"
          >
            <RefreshCw size={14} />
            换一句
          </button>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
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
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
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

      <section className="mt-7">
        <div className="mb-4">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <BookMarked size={20} className="text-primary" />
            计组冷知识
          </h2>
          <p className="mt-1 text-sm text-ink-secondary">一些看起来像彩蛋、考试却可能真的用得到的知识点。</p>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
          {FUN_FACTS.map((fact) => (
            <article key={fact.text} className="flex items-start gap-3 rounded-card border border-line bg-surface p-4 shadow-card">
              <span className="mt-0.5 shrink-0 rounded-full bg-primary-soft px-2.5 py-1 text-[11px] font-medium text-primary">
                {fact.tag}
              </span>
              <p className="text-sm leading-6 text-ink-secondary">{fact.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-7">
        <div className="mb-4">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Coffee size={20} className="text-primary" />
            计组黑话翻译器
          </h2>
          <p className="mt-1 text-sm text-ink-secondary">考场上要写正经定义，生活里不妨偶尔用大白话记一记。</p>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
          {GLOSSARY_JOKES.map((item) => (
            <article key={item.term} className="rounded-card border border-line bg-surface p-5 shadow-card">
              <div className="flex items-center gap-2">
                <h3 className="text-[15px] font-semibold text-ink">{item.term}</h3>
                <span className="rounded-full bg-primary-soft px-2.5 py-0.5 text-[11px] font-medium text-primary">正经版</span>
              </div>
              <p className="mt-2 text-sm leading-6 text-ink-secondary">{item.serious}</p>
              <p className="mt-3 rounded-btn bg-bg px-3 py-2 text-xs leading-6 text-ink">大白话：{item.joke}</p>
            </article>
          ))}
        </div>
      </section>

      <PersonaQuiz />

      <section className="mt-7 rounded-card border border-line bg-surface p-4 shadow-card sm:p-6">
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
        <dl className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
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
          <span className="inline-flex items-center gap-1.5 text-xs text-ink-secondary sm:ml-auto">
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

function PersonaQuiz() {
  const [answers, setAnswers] = useState<(number | null)[]>(() => PERSONA_QUESTIONS.map(() => null));
  const complete = answers.every((answer) => answer !== null);
  const resultIndex = complete ? pickPersona(answers as number[]) : null;
  const result = resultIndex === null ? null : PERSONAS[resultIndex];
  const hasAnswers = answers.some((answer) => answer !== null);

  const choose = (questionIndex: number, persona: number) => {
    setAnswers((current) => current.map((value, index) => (index === questionIndex ? persona : value)));
  };

  return (
    <section className="mt-7 rounded-card border border-line bg-surface p-4 shadow-card sm:p-6">
      <div className="mb-4">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Brain size={20} className="text-primary" />
          你是哪种计组复习人格？
        </h2>
        <p className="mt-1 text-sm text-ink-secondary">三道小题，看看你的复习风格偏向哪一种处理器；纯属娱乐，不记入学习数据。</p>
      </div>
      <div className="space-y-5">
        {PERSONA_QUESTIONS.map((item, questionIndex) => (
          <div key={item.question}>
            <p className="text-sm font-medium text-ink">
              {questionIndex + 1}. {item.question}
            </p>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {item.options.map((option) => {
                const selected = answers[questionIndex] === option.persona;
                return (
                  <button
                    key={option.text}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => choose(questionIndex, option.persona)}
                    className={
                      selected
                        ? 'rounded-btn border border-primary bg-primary-soft px-3.5 py-2.5 text-left text-sm font-medium text-primary'
                        : 'rounded-btn border border-line bg-bg px-3.5 py-2.5 text-left text-sm text-ink-secondary transition-colors hover:border-primary hover:text-primary'
                    }
                  >
                    {option.text}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {result && (
        <div className="mt-5 rounded-card border border-primary/30 bg-primary-soft p-5">
          <div className="text-xs font-medium text-primary">你的复习人格</div>
          <h3 className="mt-1 text-xl font-semibold text-ink">{result.name}</h3>
          <p className="mt-0.5 text-sm font-medium text-primary">{result.subtitle}</p>
          <p className="mt-2 text-sm leading-6 text-ink-secondary">{result.desc}</p>
          <p className="mt-3 rounded-btn bg-surface px-3 py-2 text-xs leading-6 text-ink">小建议：{result.tip}</p>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 sm:gap-4">
        <span className="text-xs text-ink-secondary">
          {complete ? '测完啦，换个心情也可以再测一次。' : `已完成 ${answers.filter((answer) => answer !== null).length} / ${PERSONA_QUESTIONS.length} 题`}
        </span>
        <button
          type="button"
          onClick={() => setAnswers(PERSONA_QUESTIONS.map(() => null))}
          disabled={!hasAnswers}
          className="inline-flex h-9 items-center gap-1.5 rounded-btn border border-line bg-bg px-3 text-xs font-medium text-ink transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
        >
          <RefreshCw size={13} />
          重新测一次
        </button>
      </div>
    </section>
  );
}

function pickPersona(answers: number[]): number {
  const counts = PERSONAS.map(() => 0);
  answers.forEach((persona) => {
    counts[persona] += 1;
  });
  let best = 0;
  for (let index = 1; index < counts.length; index += 1) {
    if (counts[index] > counts[best]) best = index;
  }
  return best;
}

interface CreditSectionProps {
  icon: ReactNode;
  title: string;
  subtitle?: string;
  items: AboutCredit[];
}

function CreditSection({ icon, title, subtitle, items }: CreditSectionProps) {
  return (
    <section className="rounded-card border border-line bg-surface p-4 shadow-card sm:p-6">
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
