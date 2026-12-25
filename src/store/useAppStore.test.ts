// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { MISTAKE_NOTE_MAX } from '../core/mistakeBook';
import { useAppStore } from './useAppStore';

beforeEach(() => {
  localStorage.clear();
  useAppStore.setState({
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
    settings: { dailyGoal: 20, leaderboardOptIn: false, leaderboardNickname: '' },
  });
});

describe('useAppStore.setMistakeMeta', () => {
  it('设置、保留与清空错题原因和笔记，不改变连对与错误次数', () => {
    useAppStore.setState({
      mistakes: {
        'ch1-001': { wrongCount: 3, streak: 1, firstWrongAt: 10, lastWrongAt: 20 },
      },
    });
    useAppStore.getState().setMistakeMeta('ch1-001', { reason: 'calculate', note: '  忘记进位  ' });
    expect(useAppStore.getState().mistakes['ch1-001']).toEqual({
      wrongCount: 3,
      streak: 1,
      firstWrongAt: 10,
      lastWrongAt: 20,
      reason: 'calculate',
      note: '忘记进位',
    });

    useAppStore.getState().setMistakeMeta('ch1-001', { reason: null });
    expect(useAppStore.getState().mistakes['ch1-001']).toEqual({
      wrongCount: 3,
      streak: 1,
      firstWrongAt: 10,
      lastWrongAt: 20,
      note: '忘记进位',
    });

    useAppStore.getState().setMistakeMeta('ch1-001', { note: '' });
    expect(useAppStore.getState().mistakes['ch1-001']).toEqual({
      wrongCount: 3,
      streak: 1,
      firstWrongAt: 10,
      lastWrongAt: 20,
    });
  });

  it('笔记超过上限时截断，且对不存在的错题不生效', () => {
    useAppStore.setState({
      mistakes: {
        'ch1-001': { wrongCount: 1, streak: 0, firstWrongAt: 1, lastWrongAt: 1 },
      },
    });
    const longNote = '错'.repeat(MISTAKE_NOTE_MAX + 20);
    useAppStore.getState().setMistakeMeta('ch1-001', { note: longNote });
    expect(Array.from(useAppStore.getState().mistakes['ch1-001'].note ?? '')).toHaveLength(MISTAKE_NOTE_MAX);

    useAppStore.getState().setMistakeMeta('ch9-999', { reason: 'read', note: '不存在' });
    expect(useAppStore.getState().mistakes['ch9-999']).toBeUndefined();
  });
});
