/*
 Copyright (c) 2017-2026 amano <amano@miku39.jp>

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

import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../../styles/input.css';
import { getOpenerBridge } from '../bridge';
import { CCDB, type CCDatabaseInstance } from './ccdb';

const ContinuousCommentPage: React.FC = () => {
  const dbRef = useRef<CCDatabaseInstance | null>(null);
  const [command, setCommand] = useState('');
  const [commentText, setCommentText] = useState('');
  const [files, setFiles] = useState<string[]>([]);
  const [selectedFile, setSelectedFile] = useState('');

  const loadFiles = async () => {
    if (!dbRef.current) return;
    const result = await dbRef.current.ccfile.toArray();
    setFiles(result.map((f) => f.filename));
  };

  useEffect(() => {
    const opener = getOpenerBridge();
    if (opener) {
      const lvid = opener.NicoLiveHelper.getLiveId();
      if (lvid) {
        document.title = `連続コメント ${lvid}`;
      }
    }

    dbRef.current = CCDB.initDB();
    void loadFiles();
  }, []);

  const handleSendLine = () => {
    const lines = commentText.split(/\n|\r|\r\n/);
    if (lines.length === 0) return;

    let cmd = command;
    let comment = lines[0];

    comment = comment.replace(/\\([\\n])/g, (s, p) => {
      switch (p) {
        case 'n':
          return '\n';
        case '\\':
          return '\\';
        default:
          return s;
      }
    });

    if (comment.indexOf('/') === 0) {
      const tmp = comment.split('/');
      cmd += ' ' + tmp[1];
      tmp.splice(0, 2);
      comment = tmp.join('/');
    }

    const opener = getOpenerBridge();
    opener?.NicoLiveComment.sendCommentCore(comment, cmd);

    lines.splice(0, 1);
    setCommentText(lines.join('\r\n'));
  };

  const handleSelectFile = async (filename: string) => {
    setSelectedFile(filename);
    if (!filename || !dbRef.current) {
      setCommentText('');
      return;
    }
    const record = await dbRef.current.ccfile.get(filename);
    setCommentText(record?.text || '');
  };

  const handleSaveText = async () => {
    const name = window.prompt('名前を入力してください', selectedFile || 'noname');
    if (!name || !dbRef.current) return;
    await dbRef.current.ccfile.put({
      filename: name,
      text: commentText,
    });
    await loadFiles();
    setSelectedFile(name);
  };

  const handleRemoveFile = async () => {
    if (!selectedFile || !dbRef.current) return;
    await dbRef.current.ccfile.bulkDelete([selectedFile]);
    setSelectedFile('');
    await loadFiles();
  };

  const handleDropFile = (ev: React.DragEvent) => {
    ev.preventDefault();
    const dt = ev.dataTransfer;
    const droppedFiles: File[] = [];
    if (dt.items) {
      for (let i = 0; i < dt.items.length; i++) {
        if (dt.items[i].kind === 'file') {
          const f = dt.items[i].getAsFile();
          if (f) droppedFiles.push(f);
        }
      }
    } else if (dt.files) {
      for (let i = 0; i < dt.files.length; i++) {
        droppedFiles.push(dt.files[i]);
      }
    }

    for (const file of droppedFiles) {
      if (file.name.match(/\.txt$/i)) {
        const fileReader = new FileReader();
        fileReader.onload = async (loadEv) => {
          const txt = String(loadEv.target?.result ?? '');
          setCommentText(txt);
          if (dbRef.current) {
            await dbRef.current.ccfile.put({
              filename: file.name,
              text: txt,
            });
            await loadFiles();
            setSelectedFile(file.name);
          }
        };
        fileReader.readAsText(file);
      }
    }
  };

  return (
    <div
      className="text-[9pt] h-screen overflow-hidden bg-slate-50 text-slate-900 p-3 flex flex-col gap-2.5"
      onDragEnter={(ev) => ev.preventDefault()}
      onDragOver={(ev) => ev.preventDefault()}
      onDrop={handleDropFile}
    >
      <button
        id="btn-cc-send"
        type="button"
        onClick={handleSendLine}
        className="btn btn-md btn-primary w-full shrink-0 shadow-xs"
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
          <line x1="22" y1="2" x2="11" y2="13" />
          <polygon points="22 2 15 22 11 13 2 9 22 2" />
        </svg>
        1行送信
      </button>

      <div className="flex items-center gap-2 shrink-0">
        <label htmlFor="multiline-command" className="text-[9pt] font-medium text-slate-600 shrink-0">
          コマンド
        </label>
        <input
          id="multiline-command"
          type="text"
          className="field-input flex-1 min-w-0"
          placeholder="コマンド (例: cyan big)"
          value={command}
          onChange={(ev) => setCommand(ev.target.value)}
        />
      </div>

      <div className="flex-1 min-h-0 flex flex-col">
        <textarea
          id="multiline-comment"
          className="field-textarea flex-1 w-full resize-none leading-relaxed"
          placeholder="テキストを入力、または .txt ファイルをドロップ..."
          value={commentText}
          onChange={(ev) => setCommentText(ev.target.value)}
        />
      </div>

      <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
        <button
          id="save-text"
          type="button"
          onClick={() => void handleSaveText()}
          className="btn btn-sm btn-secondary shrink-0"
        >
          名前を付けて登録
        </button>
        <select
          id="sel-file"
          className="field-select flex-1 min-w-0"
          value={selectedFile}
          onChange={(ev) => void handleSelectFile(ev.target.value)}
        >
          <option value="">---</option>
          {files.map((filename) => (
            <option key={filename} value={filename}>
              {filename}
            </option>
          ))}
        </select>
        <button
          id="remove-file"
          type="button"
          title="削除"
          onClick={() => void handleRemoveFile()}
          className="btn btn-sm btn-danger-soft w-7 px-0 shrink-0"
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
            <polyline points="3 6 5 6 21 6" />
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
          </svg>
        </button>
      </div>
    </div>
  );
};

const container = document.getElementById('root');
if (container) {
  createRoot(container).render(<ContinuousCommentPage />);
}
