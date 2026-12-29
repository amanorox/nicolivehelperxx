/*
 Copyright (c) 2020-2026 amano <amano@miku39.jp>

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
import browser from 'webextension-polyfill';
import '../styles/input.css';
import './options.css';
import icon32 from '../icons/icon-32.png';
import { ContextMenu, type ContextMenuState } from '../libs/components/ContextMenu';
import type { ChatbotRule } from '../main/datastruct';

interface ChatbotRow extends ChatbotRule {
  _uid: string;
}

let uidSeq = 1;
const makeRow = (rule?: Partial<ChatbotRule>): ChatbotRow => ({
  _uid: `row-${uidSeq++}`,
  msg_from: rule?.msg_from !== undefined ? String(rule.msg_from) : '0',
  keyword: rule?.keyword ?? '',
  reply: rule?.reply ?? '',
  regexp: Boolean(rule?.regexp),
});

const ChatbotSettingsPage: React.FC = () => {
  const [rows, setRows] = useState<ChatbotRow[]>([]);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    (async () => {
      const result = await browser.storage.local.get('chatbot');
      const chatbotConfig = (result.chatbot as ChatbotRule[] | undefined) || [];
      setRows(chatbotConfig.map((r) => makeRow(r)));
    })();
  }, []);

  const handleAddRow = () => {
    setRows((prev) => [...prev, makeRow()]);
  };

  const handleUpdateRow = <K extends keyof ChatbotRule>(
    index: number,
    key: K,
    value: ChatbotRule[K]
  ) => {
    setRows((prev) => prev.map((row, i) => (i === index ? { ...row, [key]: value } : row)));
  };

  const handleDeleteRow = (index: number) => {
    setRows((prev) => prev.filter((_, i) => i !== index));
  };

  const handleDropRow = (targetIndex: number) => {
    if (dragIndex === null || dragIndex === targetIndex) {
      setDragIndex(null);
      return;
    }
    setRows((prev) => {
      const next = [...prev];
      const [moved] = next.splice(dragIndex, 1);
      next.splice(targetIndex, 0, moved);
      return next;
    });
    setDragIndex(null);
  };

  const handleSave = async () => {
    const data: ChatbotRule[] = rows.map(({ msg_from, keyword, reply, regexp }) => ({
      msg_from,
      keyword,
      reply,
      regexp,
    }));
    console.log(data);
    await browser.storage.local.set({ chatbot: data });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleRowContextMenu = (ev: React.MouseEvent, index: number) => {
    ev.preventDefault();
    setContextMenu({
      x: ev.clientX,
      y: ev.clientY,
      items: [{ type: 'item', key: 'delete', label: '行を削除', danger: true }],
      onSelect: (key) => {
        if (key === 'delete') {
          handleDeleteRow(index);
        }
      },
    });
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="sticky top-0 z-20 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-4 py-2.5">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <img src={icon32} alt="" className="w-6 h-6 rounded-md" />
            <div>
              <h1 className="text-lg font-bold text-slate-900 leading-tight">
                NicoLive Helper チャットボット設定
              </h1>
              <p className="text-sm text-slate-500">
                指定のキーワードを含んだコメントを受信すると自動で運営コメントを返します。
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {savedNotice && (
              <span className="text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md px-2 py-1">
                保存しました
              </span>
            )}
            <button
              id="btn-add"
              type="button"
              onClick={handleAddRow}
              className="btn btn-md btn-secondary"
            >
              <svg
                className="w-3.5 h-3.5 pointer-events-none"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.25"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              行を追加
            </button>
            <button
              id="btn-save-config"
              type="button"
              onClick={handleSave}
              className="btn btn-md btn-primary shadow-xs"
            >
              <svg
                className="w-3.5 h-3.5 pointer-events-none"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.25"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
                <polyline points="17 21 17 13 7 13 7 21" />
                <polyline points="7 3 7 8 15 8" />
              </svg>
              設定を保存
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto p-4">
        <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs p-3">
          <div id="opt-chatbot-table" className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full border-collapse text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <tr>
                  <th className="w-8 px-2 py-2 text-center" title="ドラッグして並び替え" />
                  <th className="w-40 px-2 py-2 text-left">コメント元</th>
                  <th className="px-2 py-2 text-left">キーワード</th>
                  <th className="px-2 py-2 text-left">応答メッセージ</th>
                  <th className="w-24 px-2 py-2 text-center">正規表現</th>
                  <th className="w-10 px-2 py-2 text-center" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                      ルールがありません。「行を追加」から追加してください。
                    </td>
                  </tr>
                ) : (
                  rows.map((row, idx) => (
                    <tr
                      key={row._uid}
                      draggable
                      onDragStart={() => setDragIndex(idx)}
                      onDragOver={(ev) => ev.preventDefault()}
                      onDrop={() => handleDropRow(idx)}
                      onContextMenu={(ev) => handleRowContextMenu(ev, idx)}
                      className={`hover:bg-blue-50/50 transition-colors ${
                        idx % 2 === 1 ? 'bg-slate-50/60' : 'bg-white'
                      }`}
                    >
                      <td
                        className="px-2 py-1.5 text-center text-slate-400 cursor-grab active:cursor-grabbing select-none"
                        title="ドラッグして並び替え"
                      >
                        ☰
                      </td>
                      <td className="px-2 py-1.5">
                        <select
                          className="field-select w-full text-sm"
                          value={String(row.msg_from)}
                          onChange={(ev) => handleUpdateRow(idx, 'msg_from', ev.target.value)}
                        >
                          <option value="0">視聴者</option>
                          <option value="1">システムメッセージ</option>
                        </select>
                      </td>
                      <td className="px-2 py-1.5">
                        <input
                          type="text"
                          className="field-input w-full text-sm"
                          value={row.keyword}
                          onChange={(ev) => handleUpdateRow(idx, 'keyword', ev.target.value)}
                          placeholder="キーワード..."
                        />
                      </td>
                      <td className="px-2 py-1.5">
                        <input
                          type="text"
                          className="field-input w-full text-sm"
                          value={row.reply}
                          onChange={(ev) => handleUpdateRow(idx, 'reply', ev.target.value)}
                          placeholder="応答メッセージ..."
                        />
                      </td>
                      <td className="px-2 py-1.5 text-center">
                        <input
                          type="checkbox"
                          className="field-checkbox"
                          checked={row.regexp}
                          onChange={(ev) => handleUpdateRow(idx, 'regexp', ev.target.checked)}
                        />
                      </td>
                      <td className="px-2 py-1.5 text-center">
                        <button
                          type="button"
                          title="行を削除"
                          onClick={() => handleDeleteRow(idx)}
                          className="inline-flex items-center justify-center w-6 h-6 rounded text-rose-500 hover:bg-rose-50 hover:text-rose-700 cursor-pointer transition-colors"
                        >
                          <svg
                            className="w-3.5 h-3.5"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.25"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <line x1="18" y1="6" x2="6" y2="18" />
                            <line x1="6" y1="6" x2="18" y2="18" />
                          </svg>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <ContextMenu menu={contextMenu} onClose={() => setContextMenu(null)} />
    </div>
  );
};

const container = document.getElementById('root');
if (container) {
  createRoot(container).render(<ChatbotSettingsPage />);
}
