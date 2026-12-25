import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { getQuestionById, QUESTIONS } from '../content';
import { isFillType, isManualMistakeType, isSubjectiveType, type QuestionType } from '../content/schema';
import { assembleExam } from '../core/assembleExam';
import { judge, type UserAnswer } from '../core/grading';
import {
  MISTAKE_NOTE_MAX,
  addManualMistake as addManualMistakeToMap,
  recordRetryCorrect,
  recordWrong,
  removeMistake as removeMistakeFromMap,
  type MistakeReason,
} from '../core/mistakeBook';
import { DAILY_GOAL_OPTIONS, DEFAULT_DAILY_GOAL, type DailyGoal } from '../core/motivation';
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
  manual?: boolean;
  reason?: MistakeReason;
  note?: string;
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

export type PracticeOrder = 'sequential' | 'random';
export type PracticeTypeFilter = 'all' | QuestionType;

export interface PracticeAttempt {
  userAnswer: UserAnswer;
  correct: boolean | null;
  mastered?: boolean;
}

export interface SessionProgress {
  index: number;
  phase: 'running' | 'summary';
  attempts: Record<string, PracticeAttempt>;
  viewedIds: Record<string, boolean>;
  selfMastered: Record<string, boolean>;
}

export interface ActivePracticeSession extends SessionProgress {
  chapterId: number;
  order: PracticeOrder;
  typeFilter: PracticeTypeFilter;
  questionIds: string[];
  startedAt: number;
  updatedAt: number;
}

export type RetryKind = 'mistake-retry' | 'favorite-retry' | 'daily-review' | 'weak-review';

export interface ActiveRetrySession extends SessionProgress {
  kind: RetryKind;
  chapterId: number | null;
  filterKey?: string;
  questionIds: string[];
  startedAt: number;
  updatedAt: number;
}

export interface AppSettings {
  dailyGoal: DailyGoal;
  leaderboardOptIn: boolean;
  leaderboardNickname: string;
}

export const DEFAULT_SETTINGS: AppSettings = Object.freeze({
  dailyGoal: DEFAULT_DAILY_GOAL,
  leaderboardOptIn: false,
  leaderboardNickname: '',
});

export function normalizeSettings(raw: unknown): AppSettings {
  const source = raw && typeof raw === 'object' ? (raw as Partial<Record<keyof AppSettings, unknown>>) : {};
  const goal = DAILY_GOAL_OPTIONS.find((option) => option === source.dailyGoal) ?? DEFAULT_SETTINGS.dailyGoal;
  const nickname = typeof source.leaderboardNickname === 'string'
    ? Array.from(source.leaderboardNickname).slice(0, 12).join('')
    : DEFAULT_SETTINGS.leaderboardNickname;
  return {
    dailyGoal: goal,
    leaderboardOptIn: source.leaderboardOptIn === true,
    leaderboardNickname: nickname,
  };
}

export interface PersistedState {
  version: 7;
  answerLog: AnswerLogEntry[];
  mistakes: Record<string, MistakeEntry>;
  favorites: string[];
  subjectiveViewed: Record<string, number>;
  fillSubmitted: Record<string, number>;
  activePractice: ActivePracticeSession | null;
  activeRetry: ActiveRetrySession | null;
  activeExam: ExamSession | null;
  examRecords: ExamRecord[];
  settings: AppSettings;
}

export const PERSIST_VERSION = 7;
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

interface StartPracticeInput {
  chapterId: number;
  order: PracticeOrder;
  typeFilter: PracticeTypeFilter;
  questionIds: string[];
}

interface AppStore extends PersistedState {
  submitAnswer: (input: SubmitAnswerInput) => SubmitAnswerResult;
  toggleFavorite: (questionId: string) => void;
  removeFavorite: (questionId: string) => void;
  removeMistake: (questionId: string) => void;
  restoreMistake: (questionId: string, record: MistakeEntry) => void;
  addManualMistake: (questionId: string) => void;
  setMistakeMeta: (questionId: string, meta: { reason?: MistakeReason | null; note?: string | null }) => void;
  markSubjectiveViewed: (questionId: string) => void;
  markFillSubmitted: (questionId: string) => void;
  startPractice: (input: StartPracticeInput) => void;
  setPracticePosition: (index: number, phase?: 'running' | 'summary') => void;
  recordPracticeAttempt: (questionId: string, attempt: PracticeAttempt) => void;
  markPracticeViewed: (questionId: string) => void;
  markPracticeMastered: (questionId: string) => void;
  restartPractice: () => void;
  clearPractice: () => void;
  startRetry: (session: ActiveRetrySession) => void;
  setRetryPosition: (index: number, phase?: 'running' | 'summary') => void;
  recordRetryAttempt: (questionId: string, attempt: PracticeAttempt) => void;
  markRetryViewed: (questionId: string) => void;
  markRetryMastered: (questionId: string) => void;
  restartRetry: () => void;
  clearRetry: () => void;
  startExam: (input: StartExamInput) => string;
  setExamAnswer: (questionId: string, answer: UserAnswer) => void;
  toggleExamMark: (questionId: string) => void;
  submitExam: (examId: string) => void;
  abandonExam: () => void;
  clearAllData: () => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
  importBackup: (data: PersistedState) => void;
}

function initialState(): PersistedState {
  return {
    version: 7,
    answerLog: [],
    mistakes: {},
    favorites: [],
    subjectiveViewed: {},
    fillSubmitted: {},
    activePractice: null,
    activeRetry: null,
    activeExam: null,
    examRecords: [],
    settings: { ...DEFAULT_SETTINGS },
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
      addManualMistake: (questionId) => {
        const question = getQuestionById(questionId);
        if (!question || !isManualMistakeType(question.type)) return;
        set((state) => ({
          mistakes: addManualMistakeToMap(state.mistakes, questionId, Date.now()),
        }));
      },
      setMistakeMeta: (questionId, meta) => {
        set((state) => {
          const existing = state.mistakes[questionId];
          if (!existing) return {};
          const next = { ...existing };
          if (meta.reason !== undefined) {
            if (meta.reason === null) delete next.reason;
            else next.reason = meta.reason;
          }
          if (meta.note !== undefined) {
            const text = typeof meta.note === 'string'
              ? Array.from(meta.note.trim()).slice(0, MISTAKE_NOTE_MAX).join('')
              : '';
            if (text) next.note = text;
            else delete next.note;
          }
          return { mistakes: { ...state.mistakes, [questionId]: next } };
        });
      },
      markSubjectiveViewed: (questionId) => {
        const question = getQuestionById(questionId);
        if (!question || !isSubjectiveType(question.type)) return;
        set((state) => ({
          subjectiveViewed: { ...state.subjectiveViewed, [questionId]: Date.now() },
        }));
      },
      markFillSubmitted: (questionId) => {
        const question = getQuestionById(questionId);
        if (!question || !isFillType(question.type)) return;
        set((state) => ({
          fillSubmitted: { ...state.fillSubmitted, [questionId]: Date.now() },
        }));
      },
      startPractice: ({ chapterId, order, typeFilter, questionIds }) => {
        if (questionIds.length === 0) return;
        const now = Date.now();
        set({
          activePractice: {
            chapterId,
            order,
            typeFilter,
            questionIds,
            index: 0,
            phase: 'running',
            attempts: {},
            viewedIds: {},
            selfMastered: {},
            startedAt: now,
            updatedAt: now,
          },
        });
      },
      setPracticePosition: (index, phase) => {
        set((state) => {
          const practice = state.activePractice;
          if (!practice) return {};
          const nextIndex = Math.min(Math.max(0, index), practice.questionIds.length - 1);
          return {
            activePractice: {
              ...practice,
              index: nextIndex,
              phase: phase ?? practice.phase,
              updatedAt: Date.now(),
            },
          };
        });
      },
      recordPracticeAttempt: (questionId, attempt) => {
        set((state) => {
          const practice = state.activePractice;
          if (!practice || !practice.questionIds.includes(questionId)) return {};
          return {
            activePractice: {
              ...practice,
              attempts: { ...practice.attempts, [questionId]: attempt },
              updatedAt: Date.now(),
            },
          };
        });
      },
      markPracticeViewed: (questionId) => {
        set((state) => {
          const practice = state.activePractice;
          if (!practice || !practice.questionIds.includes(questionId)) return {};
          return {
            activePractice: {
              ...practice,
              viewedIds: { ...practice.viewedIds, [questionId]: true },
              updatedAt: Date.now(),
            },
          };
        });
      },
      markPracticeMastered: (questionId) => {
        set((state) => {
          const practice = state.activePractice;
          if (!practice || !practice.questionIds.includes(questionId)) return {};
          return {
            activePractice: {
              ...practice,
              selfMastered: { ...practice.selfMastered, [questionId]: true },
              updatedAt: Date.now(),
            },
          };
        });
      },
      restartPractice: () => {
        set((state) => {
          const practice = state.activePractice;
          if (!practice) return {};
          return {
            activePractice: {
              ...practice,
              index: 0,
              phase: 'running',
              attempts: {},
              viewedIds: {},
              selfMastered: {},
              updatedAt: Date.now(),
            },
          };
        });
      },
      clearPractice: () => {
        set({ activePractice: null });
      },
      startRetry: (session) => {
        set({ activeRetry: session });
      },
      setRetryPosition: (index, phase) => {
        set((state) => {
          const retry = state.activeRetry;
          if (!retry) return {};
          const nextIndex = Math.min(Math.max(0, index), retry.questionIds.length - 1);
          return {
            activeRetry: {
              ...retry,
              index: nextIndex,
              phase: phase ?? retry.phase,
              updatedAt: Date.now(),
            },
          };
        });
      },
      recordRetryAttempt: (questionId, attempt) => {
        set((state) => {
          const retry = state.activeRetry;
          if (!retry || !retry.questionIds.includes(questionId)) return {};
          return {
            activeRetry: {
              ...retry,
              attempts: { ...retry.attempts, [questionId]: attempt },
              updatedAt: Date.now(),
            },
          };
        });
      },
      markRetryViewed: (questionId) => {
        set((state) => {
          const retry = state.activeRetry;
          if (!retry || !retry.questionIds.includes(questionId)) return {};
          return {
            activeRetry: {
              ...retry,
              viewedIds: { ...retry.viewedIds, [questionId]: true },
              updatedAt: Date.now(),
            },
          };
        });
      },
      markRetryMastered: (questionId) => {
        set((state) => {
          const retry = state.activeRetry;
          if (!retry || !retry.questionIds.includes(questionId)) return {};
          return {
            activeRetry: {
              ...retry,
              selfMastered: { ...retry.selfMastered, [questionId]: true },
              updatedAt: Date.now(),
            },
          };
        });
      },
      restartRetry: () => {
        set((state) => {
          const retry = state.activeRetry;
          if (!retry) return {};
          return {
            activeRetry: {
              ...retry,
              index: 0,
              phase: 'running',
              attempts: {},
              viewedIds: {},
              selfMastered: {},
              updatedAt: Date.now(),
            },
          };
        });
      },
      clearRetry: () => {
        set({ activeRetry: null });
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
          let fillSubmitted = state.fillSubmitted;
          let correctCount = 0;

          for (const questionId of exam.questionIds) {
            const question = getQuestionById(questionId);
            if (!question) continue;
            const rawAnswer = exam.answers[questionId];
            const userAnswer = rawAnswer ?? null;
            if (rawAnswer !== undefined) answers[questionId] = rawAnswer;
            if (isFillType(question.type)) {
              if (rawAnswer !== undefined) {
                fillSubmitted = { ...fillSubmitted, [questionId]: submittedAt };
              }
              results.push({ questionId, correct: false, userAnswer });
              continue;
            }
            const correct = rawAnswer !== undefined && judge(question, rawAnswer);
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
            fillSubmitted,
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
      updateSettings: (patch) => {
        set((state) => ({ settings: normalizeSettings({ ...state.settings, ...patch }) }));
      },
      importBackup: (data) => {
        set({ ...initialState(), ...data, version: 7, settings: normalizeSettings(data.settings) });
      },
    }),
    {
      name: 'copknow:v1',
      version: PERSIST_VERSION,
      storage: createJSONStorage(() => localStorage),
      migrate: (persistedState, version) => {
        const state = (persistedState ?? {}) as Partial<Omit<AppStore, 'version'>>;
        return {
          ...state,
          version: 7,
          subjectiveViewed: version < 2 ? {} : (state.subjectiveViewed ?? {}),
          fillSubmitted: state.fillSubmitted ?? {},
          activePractice: state.activePractice ?? null,
          activeRetry: state.activeRetry ?? null,
          settings: normalizeSettings(version < 6 ? DEFAULT_SETTINGS : state.settings),
        } as AppStore;
      },
      partialize: (state): PersistedState => ({
        version: state.version,
        answerLog: state.answerLog,
        mistakes: state.mistakes,
        favorites: state.favorites,
        subjectiveViewed: state.subjectiveViewed,
        fillSubmitted: state.fillSubmitted,
        activePractice: state.activePractice,
        activeRetry: state.activeRetry,
        activeExam: state.activeExam,
        examRecords: state.examRecords,
        settings: state.settings,
      }),
    },
  ),
);
