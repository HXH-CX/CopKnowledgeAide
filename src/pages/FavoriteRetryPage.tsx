import { useEffect, useMemo, useState } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { getQuestionById } from '../content';
import { getChapterById } from '../content/chapters';
import { resolveRetrySession } from '../lib/retrySession';
import { useAppStore, type ActiveRetrySession } from '../store/useAppStore';
import { QuestionRunner } from '../components/QuestionRunner';

export function FavoriteRetryPage() {
  const [searchParams] = useSearchParams();
  const chapterParam = Number(searchParams.get('chapter'));
  const chapter = Number.isInteger(chapterParam) ? getChapterById(chapterParam) : undefined;
  const startRetry = useAppStore((state) => state.startRetry);

  const [session] = useState<ActiveRetrySession | null>(() => {
    const state = useAppStore.getState();
    const questionIds = state.favorites
      .flatMap((questionId) => {
        const question = getQuestionById(questionId);
        return question ? [question] : [];
      })
      .filter((question) => !chapter || question.chapterId === chapter.id)
      .map((question) => question.id);
    return resolveRetrySession({
      existing: state.activeRetry,
      kind: 'favorite-retry',
      chapterId: chapter?.id ?? null,
      questionIds,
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

  if (!session || questions.length === 0) return <Navigate to="/favorites" replace />;

  return (
    <QuestionRunner
      questions={questions}
      source="favorite-retry"
      title={chapter ? `${chapter.label} ${chapter.title} · 收藏重练` : '收藏重练'}
      backHref="/favorites"
      backLabel="返回收藏"
      session={session}
      sessionKind="retry"
    />
  );
}
