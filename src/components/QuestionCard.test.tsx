// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import type { Question } from '../content/schema';
import { QuestionCard } from './QuestionCard';

const baseQuestion: Question = {
  id: 'ch1-001',
  chapterId: 1,
  type: 'single',
  difficulty: 'basic',
  topics: ['计算机发展'],
  stem: '测试题干',
  options: [
    { key: 'A', text: '甲' },
    { key: 'B', text: '乙' },
  ],
  answer: 'A',
  answerDisplay: 'A（甲）',
  steps: ['步骤一'],
};

afterEach(() => {
  cleanup();
});

describe('QuestionCard', () => {
  it('AI 推导题目在题干上方显示提示徽标', () => {
    render(<QuestionCard question={{ ...baseQuestion, aiDerived: true }} userAnswer={null} />);
    expect(screen.getByText('AI 推导答案，仅供参考')).toBeTruthy();
  });

  it('普通题目不显示 AI 推导徽标', () => {
    render(<QuestionCard question={baseQuestion} userAnswer={null} />);
    expect(screen.queryByText('AI 推导答案，仅供参考')).toBeNull();
  });
});
