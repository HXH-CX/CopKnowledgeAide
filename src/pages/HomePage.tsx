import { Link } from 'react-router-dom';
import { ArrowRight, BookOpenCheck, ListChecks } from 'lucide-react';
import { CHAPTERS } from '../content/chapters';
import { getQuestionsByChapter, QUESTIONS } from '../content';

export function HomePage() {
  return (
    <div>
      <section className="rounded-card border border-line bg-surface p-8 shadow-card">
        <div className="flex items-center justify-between gap-8">
          <div>
            <span className="inline-flex rounded-full bg-primary-soft px-3 py-1 text-xs font-medium text-primary">
              计算机组成原理 · 第六版（白中英、戴志涛）第 1–8 章
            </span>
            <h1 className="mt-4 text-3xl font-semibold tracking-tight">期末刷题，一章一章过</h1>
            <p className="mt-2 max-w-[560px] text-[15px] leading-relaxed text-ink-secondary">
              按章节练习高频考点，作答后即时判分并展示关键步骤与易错点。答题记录自动保存在本机浏览器中，无需登录。
            </p>
            <div className="mt-6 flex items-center gap-4">
              <Link
                to="/practice"
                className="inline-flex h-11 items-center gap-2 rounded-btn bg-primary px-6 text-sm font-medium text-white transition-colors hover:bg-primary/90"
              >
                <ListChecks size={17} />
                开始章节练习
              </Link>
              <span className="text-xs text-ink-secondary">当前题库共 {QUESTIONS.length} 道示例题</span>
            </div>
          </div>
          <div className="flex h-32 w-32 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
            <BookOpenCheck size={56} />
          </div>
        </div>
      </section>

      <section className="mt-8">
        <div className="mb-4 flex items-end justify-between">
          <div>
            <h2 className="text-lg font-semibold">章节速览</h2>
            <p className="mt-1 text-sm text-ink-secondary">共 8 章，点击卡片直接进入对应章节的练习设置。</p>
          </div>
          <Link to="/practice" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
            全部章节
            <ArrowRight size={15} />
          </Link>
        </div>
        <div className="grid grid-cols-4 gap-4">
          {CHAPTERS.map((chapter) => {
            const count = getQuestionsByChapter(chapter.id).length;
            return (
              <Link
                key={chapter.id}
                to={`/practice/${chapter.id}`}
                className="group rounded-card border border-line bg-surface p-5 shadow-card transition-colors hover:border-primary"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-primary">{chapter.label}</span>
                  <span className="text-xs text-ink-secondary">{count} 题</span>
                </div>
                <h3 className="mt-2 text-[15px] font-semibold group-hover:text-primary">{chapter.title}</h3>
                <p className="mt-1.5 line-clamp-2 text-xs leading-5 text-ink-secondary">{chapter.description}</p>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
