import { describe, expect, it } from 'vitest';
import { validateEnquete } from '../main/q/enquete';

describe('validateEnquete', () => {
  it('returns no warnings when question and contiguous answers (>= 2) are filled', () => {
    expect(validateEnquete('好きな曲は？', ['曲A', '曲B', '', '', '', '', '', '', ''])).toEqual([]);
    expect(
      validateEnquete('好きな曲は？', ['曲A', '曲B', '曲C', '曲D', '', '', '', '', ''])
    ).toEqual([]);
  });

  it('warns when question is empty or whitespace only', () => {
    expect(validateEnquete('', ['曲A', '曲B', '', '', '', '', '', '', ''])).toEqual([
      '質問文を入力してください。',
    ]);
    expect(validateEnquete('   ', ['曲A', '曲B', '', '', '', '', '', '', ''])).toEqual([
      '質問文を入力してください。',
    ]);
  });

  it('warns when fewer than 2 answers are filled', () => {
    expect(validateEnquete('質問', ['', '', '', '', '', '', '', '', ''])).toEqual([
      '選択肢は 1 から順番に 2 つ以上入力してください。',
    ]);
    expect(validateEnquete('質問', ['曲A', '', '', '', '', '', '', '', ''])).toEqual([
      '選択肢は 1 から順番に 2 つ以上入力してください。',
    ]);
  });

  it('warns when answers have gaps or do not start from 1', () => {
    expect(validateEnquete('質問', ['', '', '曲A', '曲B', '', '', '', '', ''])).toEqual([
      '選択肢は 1 から順番に空欄を作らずに入力してください。',
    ]);
    expect(validateEnquete('質問', ['曲A', '', '曲C', '', '', '', '', '', ''])).toEqual([
      '選択肢は 1 から順番に空欄を作らずに入力してください。',
    ]);
    expect(validateEnquete('質問', ['', '', '曲A', '', '', '', '', '', ''])).toEqual([
      '選択肢は 1 から順番に空欄を作らず、2 つ以上入力してください。',
    ]);
  });

  it('returns both warnings when question is empty and answers are invalid', () => {
    expect(validateEnquete('', ['', '', '曲A', '曲B', '', '', '', '', ''])).toEqual([
      '質問文を入力してください。',
      '選択肢は 1 から順番に空欄を作らずに入力してください。',
    ]);
  });
});
