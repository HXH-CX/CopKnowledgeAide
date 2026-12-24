import { useState } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { getQuestionById } from '../content';
import type { Question } from '../content/schema';
import { getChapterById } from '../content/chapters';
import { shuffle } from '../core/shuffle';
import { useAppStore } from '../store/useAppStore';
import { QuestionRunner } from '../components/QuestionRunner';

export function MistakeRetryPage() {
  const [searchParams] = useSearchParams();
  const chapterParam = Number(searchParams.get('chapter'));
  const chapter = Number.isInteger(chapterParam) ? getChapterById(chapterParam) : undefined;
  const mistakes = useAppStore((state) => state.mistakes);

  const [questions] = useState<Question[]>(() => {
    const list = Object.keys(mistakes)
      .flatMap((questionId) => {
        const question = getQuestionById(questionId);
        return question ? [question] : [];
      })
      .filter((question) => !chapter || question.chapterId === chapter.id);
    return shuffle(list);
  });

  if (questions.length === 0) return <Navigate to="/mistakes" replace />;

  return (
    <QuestionRunner
      questions={questions}
      source="mistake-retry"
      title={chapter ? `${chapter.label} ${chapter.title} · 错题重练` : '错题重练'}
      backHref="/mistakes"
      backLabel="返回错题本"
    />
  );
}
