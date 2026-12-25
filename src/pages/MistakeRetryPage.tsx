import { useEffect, useMemo, useState } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { getQuestionById } from '../content';
import { getChapterById } from '../content/chapters';
import { MISTAKE_REASON_VALUES, type MistakeReason } from '../core/mistakeBook';
import { shuffle } from '../core/shuffle';
import { resolveRetrySession } from '../lib/retrySession';
import { useAppStore, type ActiveRetrySession } from '../store/useAppStore';
import { QuestionRunner } from '../components/QuestionRunner';

export function MistakeRetryPage() {
  const [searchParams] = useSearchParams();
  const chapterParam = Number(searchParams.get('chapter'));
  const chapter = Number.isInteger(chapterParam) && chapterParam >= 1 && chapterParam <= 8
    ? getChapterById(chapterParam)
    : undefined;
  const reasonParam = searchParams.get('reason');
  const reason = MISTAKE_REASON_VALUES.includes(reasonParam as MistakeReason)
    ? (reasonParam as MistakeReason)
    : undefined;
  const topic = searchParams.get('topic')?.slice(0, 60) || undefined;
  const filterKey = chapter || reason || topic
    ? [chapter ? `c${chapter.id}` : '', reason ? `r:${reason}` : '', topic ? `t:${topic}` : '']
        .filter(Boolean)
        .join('|')
        .slice(0, 80)
    : null;
  const startRetry = useAppStore((state) => state.startRetry);

  const [session] = useState<ActiveRetrySession | null>(() => {
    const state = useAppStore.getState();
    const questionIds = Object.keys(state.mistakes)
      .flatMap((questionId) => {
        const question = getQuestionById(questionId);
        return question ? [question] : [];
      })
      .filter((question) => !chapter || question.chapterId === chapter.id)
      .filter((question) => !reason || state.mistakes[question.id]?.reason === reason)
      .filter((question) => !topic || question.topics.includes(topic))
      .map((question) => question.id);
    return resolveRetrySession({
      existing: state.activeRetry,
      kind: 'mistake-retry',
      chapterId: chapter?.id ?? null,
      filterKey,
      questionIds: shuffle(questionIds),
    });
  });

  const questions = useMemo(
    () =>
      session
        ? session.questionIds.flatMap((questionId) => {
            const question = getQuestionById(questionId);
            return question ? [question] : [];
          })
        : [],
    [session],
  );

  useEffect(() => {
    if (session) startRetry(session);
  }, [session, startRetry]);

  if (!session || questions.length === 0) return <Navigate to="/mistakes" replace />;

  return (
    <QuestionRunner
      questions={questions}
      source="mistake-retry"
      title={chapter ? `${chapter.label} ${chapter.title} · 错题重练` : '错题重练'}
      backHref="/mistakes"
      backLabel="返回错题本"
      session={session}
      sessionKind="retry"
    />
  );
}
