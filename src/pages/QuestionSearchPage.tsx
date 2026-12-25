import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Search } from 'lucide-react';
import { CHAPTERS, getChapterById } from '../content/chapters';
import { QUESTIONS } from '../content';
import { DIFFICULTY_LABELS, TYPE_LABELS } from '../content/labels';
import { collectTopics, searchQuestions } from '../core/searchQuestions';
import { Badge } from '../components/Badge';
import { MarkdownView } from '../components/MarkdownView';
import { cn } from '../lib/cn';

const HOT_KEYWORDS = ['Cache', '补码', '流水线', '中断', '浮点数'];
const RESULT_LIMIT = 50;

export function QuestionSearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [keyword, setKeyword] = useState(() => searchParams.get('q') ?? '');
  const [topicKey, setTopicKey] = useState(() => {
    const topic = searchParams.get('topic');
    const chapter = Number(searchParams.get('chapter'));
    return topic && Number.isInteger(chapter) ? `${chapter}::${topic}` : '';
  });

  const topics = useMemo(() => collectTopics(QUESTIONS), []);
  const topicGroups = useMemo(
    () =>
      CHAPTERS.flatMap((chapter) => {
        const list = topics.filter((item) => item.chapterId === chapter.id);
        return list.length > 0 ? [{ chapter, topics: list }] : [];
      }),
    [topics],
  );

  const { selectedTopic, selectedChapter } = useMemo(() => {
    if (!topicKey) return { selectedTopic: '', selectedChapter: null };
    const index = topicKey.indexOf('::');
    if (index < 0) return { selectedTopic: '', selectedChapter: null };
    const chapterId = Number(topicKey.slice(0, index));
    return {
      selectedTopic: topicKey.slice(index + 2),
      selectedChapter: Number.isInteger(chapterId) ? chapterId : null,
    };
  }, [topicKey]);

  useEffect(() => {
    const next = new URLSearchParams();
    if (keyword.trim()) next.set('q', keyword.trim());
    if (selectedTopic && selectedChapter !== null) {
      next.set('topic', selectedTopic);
      next.set('chapter', String(selectedChapter));
    }
    setSearchParams(next, { replace: true });
  }, [keyword, selectedTopic, selectedChapter, setSearchParams]);

  const results = useMemo(
    () => searchQuestions(QUESTIONS, { keyword, topic: selectedTopic, chapterId: selectedChapter }),
    [keyword, selectedTopic, selectedChapter],
  );
  const hasQuery = keyword.trim().length > 0 || selectedTopic.length > 0;
  const visible = results.slice(0, RESULT_LIMIT);
  const backQuery = useMemo(() => {
    const next = new URLSearchParams();
    if (keyword.trim()) next.set('q', keyword.trim());
    if (selectedTopic && selectedChapter !== null) {
      next.set('topic', selectedTopic);
      next.set('chapter', String(selectedChapter));
    }
    const query = next.toString();
    return query ? `?${query}` : '';
  }, [keyword, selectedTopic, selectedChapter]);

  const clearFilters = () => {
    setKeyword('');
    setTopicKey('');
  };

  return (
    <div className="mx-auto max-w-[960px]">
      <Link to="/practice" className="inline-flex items-center gap-1 text-sm text-ink-secondary hover:text-primary">
        <ArrowLeft size={16} />
        返回章节练习
      </Link>

      <div className="mt-3 rounded-card border border-line bg-surface p-4 shadow-card sm:p-6">
        <h1 className="text-xl font-semibold sm:text-2xl">题库搜索</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          在全库 {QUESTIONS.length} 题中按关键词或知识点查找题目；关键词匹配题干、选项、知识点与题号，多个关键词用空格分隔按「同时包含」匹配。
        </p>
        <div className="mt-4 space-y-3">
          <div className="relative">
            <Search
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-secondary"
            />
            <input
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              placeholder="输入关键词，如 Cache、补码、流水线、ch2-010"
              aria-label="搜索题目关键词"
              className="h-11 w-full rounded-btn border border-line bg-surface pl-9 pr-3 text-sm text-ink outline-none transition-colors placeholder:text-ink-secondary focus:border-primary"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="question-search-topic" className="text-sm text-ink-secondary">
              知识点
            </label>
            <select
              id="question-search-topic"
              value={topicKey}
              onChange={(event) => setTopicKey(event.target.value)}
              className="h-10 w-full min-w-0 rounded-btn border border-line bg-surface px-3 text-sm text-ink outline-none transition-colors focus:border-primary sm:w-auto sm:max-w-[420px]"
            >
              <option value="">全部知识点</option>
              {topicGroups.map(({ chapter, topics: list }) => (
                <optgroup key={chapter.id} label={`${chapter.label} ${chapter.title}`}>
                  {list.map((item) => (
                    <option key={`${item.chapterId}::${item.topic}`} value={`${item.chapterId}::${item.topic}`}>
                      {item.topic}（{item.count} 题）
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            {hasQuery && (
              <button type="button" onClick={clearFilters} className="text-sm font-medium text-primary hover:underline">
                清空条件
              </button>
            )}
          </div>
          {!hasQuery && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-ink-secondary">
              <span>试试：</span>
              {HOT_KEYWORDS.map((word) => (
                <button
                  key={word}
                  type="button"
                  onClick={() => setKeyword(word)}
                  className="rounded-full border border-line bg-bg px-3 py-1 transition-colors hover:border-primary hover:text-primary"
                >
                  {word}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {!hasQuery ? (
        <div className="mt-6 rounded-card border border-line bg-surface p-6 text-center shadow-card sm:p-10">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary-soft text-primary">
            <Search size={24} />
          </div>
          <h2 className="text-lg font-semibold">输入关键词或选择知识点开始搜索</h2>
          <p className="mt-2 text-sm text-ink-secondary">
            找到题目后可点击结果进入单题练习，作答会照常计入学习记录、错题本与收藏。
          </p>
        </div>
      ) : results.length === 0 ? (
        <div className="mt-6 rounded-card border border-line bg-surface p-6 text-center shadow-card sm:p-10">
          <h2 className="text-lg font-semibold">没有找到匹配的题目</h2>
          <p className="mt-2 text-sm text-ink-secondary">试试更换关键词、减少关键词数量，或清空知识点筛选后重新搜索。</p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-4 text-sm font-medium text-primary hover:underline"
          >
            清空筛选条件
          </button>
        </div>
      ) : (
        <div className="mt-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm text-ink-secondary">
            <span>
              共命中 <span className="font-semibold text-primary">{results.length}</span> 题
            </span>
            {results.length > RESULT_LIMIT && (
              <span className="text-xs">仅展示前 {RESULT_LIMIT} 题，请输入更精确的关键词或按知识点缩小范围</span>
            )}
          </div>
          <div className="space-y-3">
            {visible.map((question) => {
              const chapter = getChapterById(question.chapterId);
              return (
                <Link
                  key={question.id}
                  to={`/practice/item/${question.id}${backQuery}`}
                  className="block rounded-card border border-line bg-surface p-4 shadow-card transition-colors hover:border-primary sm:p-5"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="primary">{TYPE_LABELS[question.type]}</Badge>
                    <Badge>{DIFFICULTY_LABELS[question.difficulty]}</Badge>
                    {question.aiDerived && <Badge tone="warning">AI 推导答案，仅供参考</Badge>}
                    <span className="text-xs text-ink-secondary">
                      {chapter ? `${chapter.label} ${chapter.title}` : `第 ${question.chapterId} 章`} · {question.id}
                    </span>
                    <span className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-primary">
                      去做这题
                      <ArrowRight size={13} />
                    </span>
                  </div>
                  <MarkdownView className={cn('mt-3 text-[15px] leading-relaxed')}>{question.stem}</MarkdownView>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {question.topics.map((topic) => (
                      <Badge key={topic}>{topic}</Badge>
                    ))}
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
