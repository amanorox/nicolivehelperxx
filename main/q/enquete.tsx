/*
 Copyright (c) 2018-2026 amano <amano@miku39.jp>

 Permission is hereby granted, free of charge, to any person obtaining a copy
 of this software and associated documentation files (the "Software"), to deal
 in the Software without restriction, including without limitation the rights
 to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 copies of the Software, and to permit persons to whom the Software is
 furnished to do so, subject to the following conditions:

 The above copyright notice and this permission notice shall be included in
 all copies or substantial portions of the Software.

 THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
 THE SOFTWARE.
 */

import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../../styles/input.css';
import { getOpenerBridge } from '../bridge';

const EMPTY_ANSWERS = (): string[] => Array.from({ length: 9 }, () => '');

export function validateEnquete(question: string, answers: string[]): string[] {
  const warnings: string[] = [];

  if (!question.trim()) {
    warnings.push('質問文を入力してください。');
  }

  const trimmed = answers.map((a) => a.trim());
  const filledCount = trimmed.filter(Boolean).length;
  let seenEmpty = false;
  let hasGap = false;
  for (const val of trimmed) {
    if (!val) {
      seenEmpty = true;
    } else if (seenEmpty) {
      hasGap = true;
      break;
    }
  }

  if (hasGap && filledCount < 2) {
    warnings.push('選択肢は 1 から順番に空欄を作らず、2 つ以上入力してください。');
  } else if (hasGap) {
    warnings.push('選択肢は 1 から順番に空欄を作らずに入力してください。');
  } else if (filledCount < 2) {
    warnings.push('選択肢は 1 から順番に 2 つ以上入力してください。');
  }

  return warnings;
}

export const EnquetePage: React.FC = () => {
  const [question, setQuestion] = useState('');
  const [answers, setAnswers] = useState<string[]>(EMPTY_ANSWERS);
  const [warnings, setWarnings] = useState<string[]>([]);

  useEffect(() => {
    const opener = getOpenerBridge();
    if (opener) {
      const lvid = opener.NicoLiveHelper.getLiveId();
      if (lvid) {
        document.title = `アンケート ${lvid}`;
      }
    }
  }, []);

  const handleSetFromHistory = () => {
    const opener = getOpenerBridge();
    const history = opener?.NicoLiveHistory.history || [];
    const recent = history.slice(-4);
    const next = [...answers];
    recent.forEach((item, j) => {
      console.log(item.title);
      next[j] = item.title;
    });
    setAnswers(next);
    setWarnings([]);
  };

  const handleClear = () => {
    setQuestion('');
    setAnswers(EMPTY_ANSWERS());
    setWarnings([]);
  };

  const handlePost = () => {
    const nextWarnings = validateEnquete(question, answers);
    if (nextWarnings.length > 0) {
      setWarnings(nextWarnings);
      return;
    }
    setWarnings([]);

    const opener = getOpenerBridge();
    const trimmedQuestion = question.trim();
    const trimmedAnswers = answers.map((a) => a.trim());
    console.log([trimmedQuestion, ...trimmedAnswers]);
    void opener?.NicoLiveHelper.enquete(
      trimmedQuestion,
      trimmedAnswers[0],
      trimmedAnswers[1],
      trimmedAnswers[2],
      trimmedAnswers[3],
      trimmedAnswers[4],
      trimmedAnswers[5],
      trimmedAnswers[6],
      trimmedAnswers[7],
      trimmedAnswers[8]
    );
  };

  const handleResult = () => {
    void getOpenerBridge()?.NicoLiveHelper.enqueteShowResult();
  };

  const handleClearResult = () => {
    void getOpenerBridge()?.NicoLiveHelper.enqueteEnd();
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 p-3 flex flex-col gap-2.5">
      <div className="bg-white rounded-lg border border-slate-200/90 shadow-2xs p-2.5 flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <span className="text-base font-semibold text-slate-700 shrink-0">質問文</span>
          <input
            type="text"
            className="field-input flex-1 min-w-0"
            placeholder="質問文を入力（80文字以内）"
            value={question}
            onChange={(ev) => {
              setQuestion(ev.target.value);
              if (warnings.length > 0) setWarnings([]);
            }}
          />
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            id="set-from-history"
            type="button"
            onClick={handleSetFromHistory}
            className="btn btn-xs btn-secondary"
          >
            再生履歴から4つ選択肢をセット
          </button>
          <button
            id="clear"
            type="button"
            onClick={handleClear}
            className="btn btn-xs btn-warning-soft"
          >
            クリア
          </button>
        </div>
      </div>

      <div className="bg-white rounded-lg border border-slate-200/90 shadow-2xs p-2.5 grid grid-cols-3 gap-2">
        {answers.map((val, idx) => (
          <input
            key={idx}
            className="answer field-input w-full"
            type="text"
            placeholder={`選択肢 ${idx + 1}`}
            value={val}
            onChange={(ev) => {
              const next = [...answers];
              next[idx] = ev.target.value;
              setAnswers(next);
              if (warnings.length > 0) setWarnings([]);
            }}
          />
        ))}
      </div>

      {warnings.length > 0 && (
        <div
          id="enquete-warning"
          role="alert"
          className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900 shadow-2xs"
        >
          <div className="flex items-start gap-2">
            <svg
              className="w-4 h-4 text-amber-600 shrink-0 mt-0.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
            <div className="flex flex-col gap-0.5">
              {warnings.map((msg) => (
                <div key={msg}>{msg}</div>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center gap-1.5 pt-0.5">
        <button id="post" type="button" onClick={handlePost} className="btn btn-sm btn-primary px-4">
          出題
        </button>
        <button
          id="result"
          type="button"
          onClick={handleResult}
          className="btn btn-sm btn-secondary"
        >
          回答を締め切り結果を表示
        </button>
        <button
          id="clear_result"
          type="button"
          onClick={handleClearResult}
          className="btn btn-sm btn-danger-soft ml-auto"
        >
          表示を消す
        </button>
      </div>
    </div>
  );
};

const container = typeof document !== 'undefined' ? document.getElementById('root') : null;
if (container) {
  createRoot(container).render(<EnquetePage />);
}
