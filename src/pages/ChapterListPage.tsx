import { Link } from 'react-router-dom';
import { ArrowRight, ListChecks } from 'lucide-react';
import { CHAPTERS } from '../content/chapters';
import { getQuestionsByChapter } from '../content';
import { TYPE_LABELS } from '../content/labels';

export function ChapterListPage() {
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold">章节练习</h1>
        <p className="mt-1 text-sm text-ink-secondary">按教材第 1–8 章逐章练习，可选择顺序或随机出题，并按题型筛选。</p>
      </div>
      <div className="grid grid-cols-4 gap-4">
        {CHAPTERS.map((chapter) => {
          const questions = getQuestionsByChapter(chapter.id);
          const types = [...new Set(questions.map((q) => TYPE_LABELS[q.type]))];
          return (
            <div
              key={chapter.id}
              className="flex flex-col rounded-card border border-line bg-surface p-5 shadow-card transition-colors hover:border-primary"
            >
              <span className="text-xs font-medium text-primary">{chapter.label}</span>
              <h2 className="mt-1.5 text-base font-semibold">{chapter.title}</h2>
              <p className="mt-2 flex-1 text-xs leading-5 text-ink-secondary">{chapter.description}</p>
              <div className="mt-4 text-xs text-ink-secondary">
                {questions.length} 题{types.length > 0 && ` · ${types.join(' / ')}`}
              </div>
              <Link
                to={`/practice/${chapter.id}`}
                className="mt-4 inline-flex h-9 items-center justify-center gap-1.5 rounded-btn bg-primary-soft text-sm font-medium text-primary transition-colors hover:bg-primary hover:text-white"
              >
                <ListChecks size={15} />
                开始练习
                <ArrowRight size={14} />
              </Link>
            </div>
          );
        })}
      </div>
    </div>
  );
}
