import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { getQuestionById, QUESTIONS } from '../content';
import { assembleExam } from '../core/assembleExam';
import { judge, type UserAnswer } from '../core/grading';
import { recordRetryCorrect, recordWrong, removeMistake as removeMistakeFromMap } from '../core/mistakeBook';
import { createId } from '../lib/id';

export type AnswerSource = 'practice' | 'exam' | 'mistake-retry' | 'favorite-retry';

export interface AnswerLogEntry {
  questionId: string;
  chapterId: number;
  correct: boolean;
  source: AnswerSource;
  ts: number;
}

export interface MistakeEntry {
  wrongCount: number;
  streak: 0 | 1;
  firstWrongAt: number;
  lastWrongAt: number;
}

export interface ExamSession {
  id: string;
  chapterIds: number[];
  questionIds: string[];
  durationSec: number;
  startedAt: number;
  answers: Record<string, UserAnswer>;
  marked: string[];
  status: 'active';
}

export interface ExamRecord {
  id: string;
  submittedAt: number;
  durationSec: number;
  usedSec: number;
  chapterIds: number[];
  questionIds: string[];
  answers: Record<string, UserAnswer>;
  results: { questionId: string; correct: boolean; userAnswer: UserAnswer | null }[];
  correctCount: number;
  totalCount: number;
}

export interface PersistedState {
  version: 1;
  answerLog: AnswerLogEntry[];
  mistakes: Record<string, MistakeEntry>;
  favorites: string[];
  activeExam: ExamSession | null;
  examRecords: ExamRecord[];
  settings: Record<string, never>;
}

export const ANSWER_LOG_LIMIT = 5000;

interface StartExamInput {
  chapterIds: number[];
  count: number;
  durationSec: number;
}

interface SubmitAnswerInput {
  questionId: string;
  chapterId: number;
  userAnswer: UserAnswer;
  source: AnswerSource;
}

interface SubmitAnswerResult {
  correct: boolean;
  mastered: boolean;
}

interface AppStore extends PersistedState {
  submitAnswer: (input: SubmitAnswerInput) => SubmitAnswerResult;
  toggleFavorite: (questionId: string) => void;
  removeFavorite: (questionId: string) => void;
  removeMistake: (questionId: string) => void;
  restoreMistake: (questionId: string, record: MistakeEntry) => void;
  startExam: (input: StartExamInput) => string;
  setExamAnswer: (questionId: string, answer: UserAnswer) => void;
  toggleExamMark: (questionId: string) => void;
  submitExam: (examId: string) => void;
  abandonExam: () => void;
  clearAllData: () => void;
  importBackup: (data: PersistedState) => void;
}

function initialState(): PersistedState {
  return {
    version: 1,
    answerLog: [],
    mistakes: {},
    favorites: [],
    activeExam: null,
    examRecords: [],
    settings: {},
  };
}

function isEmptyAnswer(answer: UserAnswer): boolean {
  if (typeof answer === 'string') return answer.trim() === '';
  if (Array.isArray(answer)) return answer.length === 0;
  return false;
}

export const useAppStore = create<AppStore>()(
  persist(
    (set, get) => ({
      ...initialState(),
      submitAnswer: ({ questionId, userAnswer, source }) => {
        const question = getQuestionById(questionId);
        if (!question) throw new Error(`未知题目：${questionId}`);
        const correct = judge(question, userAnswer);
        const now = Date.now();
        let mastered = false;
        set((state) => {
          const entry: AnswerLogEntry = {
            questionId,
            chapterId: question.chapterId,
            correct,
            source,
            ts: now,
          };
          const answerLog = [...state.answerLog, entry];
          if (answerLog.length > ANSWER_LOG_LIMIT) {
            answerLog.splice(0, answerLog.length - ANSWER_LOG_LIMIT);
          }
          let mistakes = state.mistakes;
          if (!correct) {
            mistakes = recordWrong(mistakes, questionId, now);
          } else if (source === 'mistake-retry') {
            const outcome = recordRetryCorrect(mistakes, questionId);
            mistakes = outcome.mistakes;
            mastered = outcome.removed;
          }
          return { answerLog, mistakes };
        });
        return { correct, mastered };
      },
      toggleFavorite: (questionId) => {
        set((state) => ({
          favorites: state.favorites.includes(questionId)
            ? state.favorites.filter((id) => id !== questionId)
            : [...state.favorites, questionId],
        }));
      },
      removeFavorite: (questionId) => {
        set((state) => ({ favorites: state.favorites.filter((id) => id !== questionId) }));
      },
      removeMistake: (questionId) => {
        set((state) => ({ mistakes: removeMistakeFromMap(state.mistakes, questionId) }));
      },
      restoreMistake: (questionId, record) => {
        set((state) => ({ mistakes: { ...state.mistakes, [questionId]: record } }));
      },
      startExam: ({ chapterIds, count, durationSec }) => {
        const { questionIds, actualCount } = assembleExam({ chapterIds, count, pool: QUESTIONS });
        if (actualCount === 0) throw new Error('所选章节没有可用题目');
        const session: ExamSession = {
          id: createId(),
          chapterIds,
          questionIds,
          durationSec,
          startedAt: Date.now(),
          answers: {},
          marked: [],
          status: 'active',
        };
        set({ activeExam: session });
        return session.id;
      },
      setExamAnswer: (questionId, answer) => {
        set((state) => {
          const exam = state.activeExam;
          if (!exam) return {};
          const answers = { ...exam.answers };
          if (isEmptyAnswer(answer)) {
            delete answers[questionId];
          } else {
            answers[questionId] = answer;
          }
          return { activeExam: { ...exam, answers } };
        });
      },
      toggleExamMark: (questionId) => {
        set((state) => {
          const exam = state.activeExam;
          if (!exam) return {};
          const marked = exam.marked.includes(questionId)
            ? exam.marked.filter((id) => id !== questionId)
            : [...exam.marked, questionId];
          return { activeExam: { ...exam, marked } };
        });
      },
      submitExam: (examId) => {
        const current = get().activeExam;
        if (!current || current.id !== examId) return;
        const submittedAt = Date.now();
        set((state) => {
          const exam = state.activeExam;
          if (!exam || exam.id !== examId) return {};
          const usedSec = Math.min(exam.durationSec, Math.max(0, Math.floor((submittedAt - exam.startedAt) / 1000)));
          const results: ExamRecord['results'] = [];
          const logEntries: AnswerLogEntry[] = [];
          const answers: Record<string, UserAnswer> = {};
          let mistakes = state.mistakes;
          let correctCount = 0;

          for (const questionId of exam.questionIds) {
            const question = getQuestionById(questionId);
            if (!question) continue;
            const rawAnswer = exam.answers[questionId];
            const userAnswer = rawAnswer ?? null;
            const correct = rawAnswer !== undefined && judge(question, rawAnswer);
            if (rawAnswer !== undefined) answers[questionId] = rawAnswer;
            results.push({ questionId, correct, userAnswer });
            if (correct) {
              correctCount += 1;
            } else {
              mistakes = recordWrong(mistakes, questionId, submittedAt);
            }
            logEntries.push({
              questionId,
              chapterId: question.chapterId,
              correct,
              source: 'exam',
              ts: submittedAt,
            });
          }

          const record: ExamRecord = {
            id: exam.id,
            submittedAt,
            durationSec: exam.durationSec,
            usedSec,
            chapterIds: exam.chapterIds,
            questionIds: exam.questionIds,
            answers,
            results,
            correctCount,
            totalCount: results.length,
          };

          const answerLog = [...state.answerLog, ...logEntries];
          if (answerLog.length > ANSWER_LOG_LIMIT) {
            answerLog.splice(0, answerLog.length - ANSWER_LOG_LIMIT);
          }
          return {
            answerLog,
            mistakes,
            examRecords: [...state.examRecords, record],
            activeExam: null,
          };
        });
      },
      abandonExam: () => {
        set({ activeExam: null });
      },
      clearAllData: () => {
        set(initialState());
      },
      importBackup: (data) => {
        set({ ...initialState(), ...data, version: 1, settings: {} });
      },
    }),
    {
      name: 'copknow:v1',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      migrate: (persistedState) => persistedState as AppStore,
      partialize: (state): PersistedState => ({
        version: state.version,
        answerLog: state.answerLog,
        mistakes: state.mistakes,
        favorites: state.favorites,
        activeExam: state.activeExam,
        examRecords: state.examRecords,
        settings: state.settings,
      }),
    },
  ),
);
