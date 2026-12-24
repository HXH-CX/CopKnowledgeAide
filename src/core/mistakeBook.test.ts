import { describe, expect, it } from 'vitest';
import {
  addManualMistake,
  MISTAKE_MASTER_STREAK,
  recordRetryCorrect,
  recordWrong,
  removeMistake,
  type MistakeMap,
} from './mistakeBook';

describe('mistakeBook 状态机', () => {
  it('答错自动入本，错误次数初始为 1、连对为 0', () => {
    const next = recordWrong({}, 'ch1-001', 1000);
    expect(next['ch1-001']).toEqual({ wrongCount: 1, streak: 0, firstWrongAt: 1000, lastWrongAt: 1000 });
  });

  it('已在错题本再次答错：错误次数 +1、连对归零、保留首次答错时间', () => {
    const first = recordWrong({}, 'ch1-001', 1000);
    const withStreak: MistakeMap = { ...first, 'ch1-001': { ...first['ch1-001'], streak: 1 } };
    const next = recordWrong(withStreak, 'ch1-001', 2000);
    expect(next['ch1-001']).toEqual({ wrongCount: 2, streak: 0, firstWrongAt: 1000, lastWrongAt: 2000 });
  });

  it('错题重练答对 1 次：连对记为 1，不移出', () => {
    const start = recordWrong({}, 'ch2-001', 1000);
    const outcome = recordRetryCorrect(start, 'ch2-001');
    expect(outcome.removed).toBe(false);
    expect(outcome.streak).toBe(1);
    expect(outcome.mistakes['ch2-001'].streak).toBe(1);
    expect(outcome.mistakes['ch2-001'].wrongCount).toBe(1);
  });

  it('错题重练连续答对 2 次：自动移出错题本', () => {
    expect(MISTAKE_MASTER_STREAK).toBe(2);
    let mistakes = recordWrong({}, 'ch2-001', 1000);
    const first = recordRetryCorrect(mistakes, 'ch2-001');
    mistakes = first.mistakes;
    const second = recordRetryCorrect(mistakes, 'ch2-001');
    expect(second.removed).toBe(true);
    expect(second.streak).toBe(0);
    expect(second.mistakes['ch2-001']).toBeUndefined();
    expect(Object.keys(second.mistakes)).toHaveLength(0);
  });

  it('连对 1 次后任意场景再次答错：归零重置为待巩固、错误次数 +1', () => {
    let mistakes = recordWrong({}, 'ch3-001', 1000);
    mistakes = recordRetryCorrect(mistakes, 'ch3-001').mistakes;
    expect(mistakes['ch3-001'].streak).toBe(1);
    mistakes = recordWrong(mistakes, 'ch3-001', 3000);
    expect(mistakes['ch3-001']).toEqual({ wrongCount: 2, streak: 0, firstWrongAt: 1000, lastWrongAt: 3000 });
  });

  it('不在错题本的题重练答对不产生状态', () => {
    const mistakes: MistakeMap = {};
    const outcome = recordRetryCorrect(mistakes, 'ch4-001');
    expect(outcome.removed).toBe(false);
    expect(outcome.mistakes).toEqual({});
  });

  it('手动移出错题本', () => {
    const start = recordWrong(recordWrong({}, 'ch1-001', 1000), 'ch2-001', 2000);
    const next = removeMistake(start, 'ch1-001');
    expect(next['ch1-001']).toBeUndefined();
    expect(next['ch2-001']).toBeDefined();
    expect(removeMistake(next, 'ch9-001')).toBe(next);
  });

  it('主观题手动加入错题本：错误次数为 0、标记 manual，重复加入不覆盖', () => {
    const added = addManualMistake({}, 'ch2-061', 1000);
    expect(added['ch2-061']).toEqual({
      wrongCount: 0,
      streak: 0,
      firstWrongAt: 1000,
      lastWrongAt: 1000,
      manual: true,
    });
    expect(addManualMistake(added, 'ch2-061', 5000)).toBe(added);
  });

  it('手动加入的主观题可直接移出，不受连对次数限制', () => {
    const added = addManualMistake({}, 'ch2-061', 1000);
    expect(removeMistake(added, 'ch2-061')).toEqual({});
  });

  it('不修改传入的原始对象', () => {
    const original: MistakeMap = { 'ch1-001': { wrongCount: 1, streak: 1, firstWrongAt: 1, lastWrongAt: 1 } };
    const snapshot = JSON.stringify(original);
    recordWrong(original, 'ch1-001', 2);
    recordRetryCorrect(original, 'ch1-001');
    removeMistake(original, 'ch1-001');
    expect(JSON.stringify(original)).toBe(snapshot);
  });
});
