import { useEffect, useMemo, useState } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { getQuestionById } from '../content';
import { getChapterById } from '../content/chapters';
import { shuffle } from '../core/shuffle';
import { resolveRetrySession } from '../lib/retrySession';
import { useAppStore, type ActiveRetrySession } from '../store/useAppStore';
import { QuestionRunner } from '../components/QuestionRunner';

export function MistakeRetryPage() {
  const [searchParams] = useSearchParams();
  const chapterParam = Number(searchParams.get('chapter'));
  const chapter = Number.isInteger(chapterParam) ? getChapterById(chapterParam) : undefined;
  const startRetry = useAppStore((state) => state.startRetry);

  const [session] = useState<ActiveRetrySession | null>(() => {
    const state = useAppStore.getState();
    const questionIds = Object.keys(state.mistakes)
      .flatMap((questionId) => {
        const question = getQuestionById(questionId);
        return question ? [question] : [];
      })
      .filter((question) => !chapter || question.chapterId === chapter.id)
      .map((question) => question.id);
    return resolveRetrySession({
      existing: state.activeRetry,
      kind: 'mistake-retry',
      chapterId: chapter?.id ?? null,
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
