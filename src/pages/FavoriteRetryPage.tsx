import { useState } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { getQuestionById } from '../content';
import type { Question } from '../content/schema';
import { getChapterById } from '../content/chapters';
import { useAppStore } from '../store/useAppStore';
import { QuestionRunner } from '../components/QuestionRunner';

export function FavoriteRetryPage() {
  const [searchParams] = useSearchParams();
  const chapterParam = Number(searchParams.get('chapter'));
  const chapter = Number.isInteger(chapterParam) ? getChapterById(chapterParam) : undefined;
  const favorites = useAppStore((state) => state.favorites);

  const [questions] = useState<Question[]>(() =>
    favorites
      .flatMap((questionId) => {
        const question = getQuestionById(questionId);
        return question ? [question] : [];
      })
      .filter((question) => !chapter || question.chapterId === chapter.id),
  );

  if (questions.length === 0) return <Navigate to="/favorites" replace />;

  return (
    <QuestionRunner
      questions={questions}
      source="favorite-retry"
      title={chapter ? `${chapter.label} ${chapter.title} · 收藏重练` : '收藏重练'}
      backHref="/favorites"
      backLabel="返回收藏"
    />
  );
}
