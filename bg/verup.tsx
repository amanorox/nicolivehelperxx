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

import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import browser from 'webextension-polyfill';
import '../styles/input.css';
import icon48 from '../icons/icon-48.png';

const VerupPage: React.FC = () => {
  const [version, setVersion] = useState<string>('');

  useEffect(() => {
    (async () => {
      try {
        const extensionInfo = await browser.management.getSelf();
        console.log(`New NicoLive Helper ${extensionInfo.version}`);
        setVersion(extensionInfo.version);
      } catch {
        const manifestVersion = browser.runtime.getManifest().version;
        setVersion(manifestVersion);
      }
    })();
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-sm p-6 text-center flex flex-col items-center gap-4">
        <div className="w-14 h-14 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center">
          <img src={icon48} alt="New NicoLive Helper" className="w-10 h-10" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-lg font-bold text-slate-900">New NicoLive Helper</h1>
          <p className="text-base text-slate-600">
            バージョン{' '}
            <span
              id="version"
              className="inline-block font-semibold text-blue-700 bg-blue-50 border border-blue-200/80 rounded-full px-2 py-0.5 tabular-nums"
            >
              {version}
            </span>{' '}
            がインストールされました。
          </p>
        </div>
        <a
          href="https://github.com/amanorox/nicolivehelperxx/releases"
          target="_blank"
          rel="noreferrer"
          className="btn btn-md btn-primary-soft no-underline"
        >
          更新履歴を見る
        </a>
      </div>
    </div>
  );
};

const container = document.getElementById('root');
if (container) {
  createRoot(container).render(<VerupPage />);
}
