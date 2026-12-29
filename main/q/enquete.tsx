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

const EnquetePage: React.FC = () => {
  const [question, setQuestion] = useState('');
  const [answers, setAnswers] = useState<string[]>(EMPTY_ANSWERS);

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
    const n = history.length;
    const next = [...answers];
    for (let i = n - 4, j = 0; i < n; i++, j++) {
      if (i < 0) continue;
      console.log(history[i].title);
      next[j] = history[i].title;
    }
    setAnswers(next);
  };

  const handleClear = () => {
    setQuestion('');
    setAnswers(EMPTY_ANSWERS());
  };

  const handlePost = () => {
    const opener = getOpenerBridge();
    console.log([question, ...answers]);
    void opener?.NicoLiveHelper.enquete(
      question,
      answers[0],
      answers[1],
      answers[2],
      answers[3],
      answers[4],
      answers[5],
      answers[6],
      answers[7],
      answers[8]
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
            onChange={(ev) => setQuestion(ev.target.value)}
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
            }}
          />
        ))}
      </div>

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

const container = document.getElementById('root');
if (container) {
  createRoot(container).render(<EnquetePage />);
}
