import { Navigate, useParams, useSearchParams } from 'react-router-dom';
import { getQuestionById } from '../content';
import { getChapterById } from '../content/chapters';
import { QuestionRunner } from '../components/QuestionRunner';

export function QuestionItemPage() {
  const params = useParams();
  const [searchParams] = useSearchParams();
  const question = params.questionId ? getQuestionById(params.questionId) : undefined;

  const backParams = new URLSearchParams();
  const keyword = searchParams.get('q');
  const topic = searchParams.get('topic');
  const chapterParam = searchParams.get('chapter');
  if (keyword) backParams.set('q', keyword);
  if (topic) {
    backParams.set('topic', topic);
    if (chapterParam) backParams.set('chapter', chapterParam);
  }
  const query = backParams.toString();
  const backHref = `/practice/search${query ? `?${query}` : ''}`;

  if (!question) return <Navigate to="/practice/search" replace />;

  const chapter = getChapterById(question.chapterId);
  return (
    <QuestionRunner
      questions={[question]}
      source="practice"
      title={chapter ? `${chapter.label} ${chapter.title} · 单题练习` : '单题练习'}
      backHref={backHref}
      backLabel="返回搜索"
    />
  );
}
