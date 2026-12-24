import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { getQuestionById } from '../content';
import { judge, type UserAnswer } from '../core/grading';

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

interface AppStore extends PersistedState {
  submitAnswer: (input: {
    questionId: string;
    chapterId: number;
    userAnswer: UserAnswer;
    source: AnswerSource;
  }) => { correct: boolean };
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

export const useAppStore = create<AppStore>()(
  persist(
    (set) => ({
      ...initialState(),
      submitAnswer: ({ questionId, userAnswer, source }) => {
        const question = getQuestionById(questionId);
        if (!question) throw new Error(`未知题目：${questionId}`);
        const correct = judge(question, userAnswer);
        const entry: AnswerLogEntry = {
          questionId,
          chapterId: question.chapterId,
          correct,
          source,
          ts: Date.now(),
        };
        set((state) => {
          const answerLog = [...state.answerLog, entry];
          if (answerLog.length > ANSWER_LOG_LIMIT) {
            answerLog.splice(0, answerLog.length - ANSWER_LOG_LIMIT);
          }
          return { answerLog };
        });
        return { correct };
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
