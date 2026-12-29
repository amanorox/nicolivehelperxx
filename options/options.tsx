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
import './options.css';
import icon32 from '../icons/icon-32.png';
import { Talker } from '../libs/webspeech';
import { CCDB } from '../main/cc/ccdb';
import { createDefaultConfig, type ConfigType } from '../main/config';

const OptionsPage: React.FC = () => {
  const [config, setConfig] = useState<ConfigType>(() => createDefaultConfig());
  const [ccFiles, setCcFiles] = useState<string[]>([]);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [testText, setTestText] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    Talker.init();

    const refreshVoices = () => {
      setVoices([...Talker.getVoices()]);
    };
    refreshVoices();
    if (typeof speechSynthesis !== 'undefined') {
      speechSynthesis.addEventListener?.('voiceschanged', refreshVoices);
    }

    (async () => {
      try {
        const db = CCDB.initDB();
        const files = await db.ccfile.toArray();
        setCcFiles(files.map((f) => f.filename));
      } catch (e) {
        console.log(e);
      }

      const result = await browser.storage.local.get('config');
      console.log(result);
      const saved = (result.config as Partial<ConfigType> | undefined) || {};
      const defaults = createDefaultConfig();
      const merged: ConfigType = { ...defaults };

      (Object.keys(defaults) as Array<keyof ConfigType>).forEach((key) => {
        if (saved[key] !== undefined) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (merged as any)[key] = saved[key];
        }
      });
      setConfig(merged);
    })();

    return () => {
      if (typeof speechSynthesis !== 'undefined') {
        speechSynthesis.removeEventListener?.('voiceschanged', refreshVoices);
      }
    };
  }, []);

  const updateField = <K extends keyof ConfigType>(key: K, value: ConfigType[K]) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async (ev: React.FormEvent | React.MouseEvent) => {
    ev.preventDefault();
    console.log('save settings');

    const toSave: ConfigType = {
      ...config,
      'play-default-volume': parseInt(String(config['play-default-volume']), 10) || 0,
      'autoplay-interval': parseInt(String(config['autoplay-interval']), 10) || 0,
      'max-request': parseInt(String(config['max-request']), 10) || 0,
      'request-allow-n-min-elapsed': parseInt(String(config['request-allow-n-min-elapsed']), 10) || 0,
      'comment-dispay-lines': parseInt(String(config['comment-dispay-lines']), 10) || 500,
      'comment-backlog-num': parseInt(String(config['comment-backlog-num']), 10) || 50,
      'videoinfo-interval': parseInt(String(config['videoinfo-interval']), 10) || 7,
      'webspeech-select-voice': String(config['webspeech-select-voice']),
      'webspeech-volume': Number(config['webspeech-volume']),
      'webspeech-speed': Number(config['webspeech-speed']),
    };

    await browser.storage.local.set({ config: toSave });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleTestTalk = () => {
    const n = Number(config['webspeech-select-voice']) || 0;
    const vol = Number(config['webspeech-volume']);
    const spd = Number(config['webspeech-speed']);
    Talker.speech2(testText, n, vol, spd);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* スティッキーヘッダー */}
      <div className="sticky top-0 z-20 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-4 py-2.5">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <img src={icon32} alt="" className="w-6 h-6 rounded-md" />
            <div>
              <h1 className="text-lg font-bold text-slate-900 leading-tight">
                New NicoLive Helper 設定
              </h1>
              <p className="text-sm text-slate-500">
                進行・動画情報・リクエスト・コメント・音声読み上げ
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

      {/* 設定セクション一覧 */}
      <div className="max-w-3xl mx-auto p-4 space-y-4">
        {/* 進行 */}
        <section className="bg-white rounded-xl border border-slate-200/90 shadow-2xs p-4 space-y-3">
          <h2 className="text-base font-bold text-slate-800 pb-2 border-b border-slate-100 flex items-center gap-2">
            <span className="w-1.5 h-4 rounded-full bg-blue-600 inline-block" />
            進行
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {(
              [
                ['auto-open', '自動でNicoLive Helperを開く'],
                ['auto-start', '自動で番組開始する'],
                ['auto-extend', '放送時に自動延長ボタンON'],
                ['auto-create-next', '番組終了時に番組作成ページを開く'],
                ['auto-close-livepage', '番組終了時に生放送ページを閉じる'],
                ['auto-close', '番組終了時にNicoLive Helperを閉じる'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex items-center gap-2 text-base text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  id={key}
                  className="field-checkbox"
                  checked={Boolean(config[key])}
                  onChange={(ev) => updateField(key, ev.target.checked)}
                />
                <span>{label}</span>
              </label>
            ))}
          </div>

          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <label htmlFor="play-default-volume" className="text-base font-medium text-slate-600">
                デフォルト音量
              </label>
              <input
                id="play-default-volume"
                type="number"
                min={0}
                max={100}
                step={10}
                value={config['play-default-volume']}
                onChange={(ev) => updateField('play-default-volume', Number(ev.target.value))}
                className="field-input w-20 text-right tabular-nums"
              />
            </div>
            <div className="flex items-center gap-2">
              <label htmlFor="autoplay-interval" className="text-base font-medium text-slate-600">
                自動再生インターバル
              </label>
              <input
                id="autoplay-interval"
                type="number"
                min={0}
                max={60}
                value={config['autoplay-interval']}
                onChange={(ev) => updateField('autoplay-interval', Number(ev.target.value))}
                className="field-input w-20 text-right tabular-nums"
                placeholder="秒数"
              />
              <span className="text-base text-slate-500">秒</span>
            </div>
          </div>

          <div>
            <label className="flex items-center gap-2 text-base text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                id="play-in-time"
                className="field-checkbox"
                checked={config['play-in-time']}
                onChange={(ev) => updateField('play-in-time', ev.target.checked)}
              />
              <span>枠内に収まるように再生する動画を選択する</span>
            </label>
          </div>

          <div className="pt-2 border-t border-slate-100 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <label
                htmlFor="startup-comment"
                title="放送接続時に定型文をコメントします"
                className="text-base font-medium text-slate-600"
              >
                スタートアップコメント
              </label>
              <select
                id="startup-comment"
                className="field-select min-w-[160px]"
                value={config['startup-comment']}
                onChange={(ev) => updateField('startup-comment', ev.target.value)}
              >
                <option value="">なし</option>
                {ccFiles.map((filename) => (
                  <option key={filename} value={filename}>
                    {filename}
                  </option>
                ))}
              </select>
              <span className="text-sm text-slate-400">
                ※連続コメント機能を使ってテキストを用意します
              </span>
            </div>
            <label
              title="連続コメントで coXXX の名前で保存したテキストを使用します"
              className="flex items-center gap-2 text-base text-slate-700 cursor-pointer"
            >
              <input
                type="checkbox"
                id="startup-comment-by-community"
                className="field-checkbox"
                checked={config['startup-comment-by-community']}
                onChange={(ev) => updateField('startup-comment-by-community', ev.target.checked)}
              />
              <span>コミュニティ別スタートアップコメントを行う</span>
            </label>
          </div>
        </section>

        {/* 動画情報 */}
        <section className="bg-white rounded-xl border border-slate-200/90 shadow-2xs p-4 space-y-3">
          <h2 className="text-base font-bold text-slate-800 pb-2 border-b border-slate-100 flex items-center gap-2">
            <span className="w-1.5 h-4 rounded-full bg-sky-500 inline-block" />
            動画情報
          </h2>

          <div className="flex items-center gap-2">
            <label htmlFor="videoinfo-interval" className="text-base font-medium text-slate-600">
              送信間隔
            </label>
            <input
              id="videoinfo-interval"
              type="number"
              min={1}
              max={60}
              value={config['videoinfo-interval']}
              onChange={(ev) => updateField('videoinfo-interval', Number(ev.target.value))}
              className="field-input w-20 text-right tabular-nums"
            />
            <span className="text-base text-slate-500">秒</span>
          </div>

          <div className="space-y-1.5">
            {([1, 2, 3, 4] as const).map((idx) => {
              const cmdKey = `vinfo-command-${idx}` as keyof ConfigType;
              const cmtKey = `vinfo-comment-${idx}` as keyof ConfigType;
              return (
                <div key={idx} className="flex items-center gap-1.5">
                  <input
                    id={cmdKey}
                    type="text"
                    className="field-input w-32 shrink-0"
                    placeholder="コマンド"
                    value={String(config[cmdKey] ?? '')}
                    onChange={(ev) => updateField(cmdKey, ev.target.value as never)}
                  />
                  <input
                    id={cmtKey}
                    type="text"
                    className="field-input flex-1 min-w-0"
                    placeholder={`動画情報 ${idx}行目`}
                    value={String(config[cmtKey] ?? '')}
                    onChange={(ev) => updateField(cmtKey, ev.target.value as never)}
                  />
                </div>
              );
            })}
          </div>

          <div className="pt-1 space-y-1">
            <label htmlFor="pname-whitelist" className="block text-base font-medium text-slate-600">
              P名ホワイトリスト
            </label>
            <textarea
              id="pname-whitelist"
              className="field-textarea w-full h-24 font-mono"
              placeholder="1行ずつP名を列挙してください"
              value={config['pname-whitelist']}
              onChange={(ev) => updateField('pname-whitelist', ev.target.value)}
            />
          </div>
        </section>

        {/* リクエスト */}
        <section className="bg-white rounded-xl border border-slate-200/90 shadow-2xs p-4 space-y-3">
          <h2 className="text-base font-bold text-slate-800 pb-2 border-b border-slate-100 flex items-center gap-2">
            <span className="w-1.5 h-4 rounded-full bg-emerald-500 inline-block" />
            リクエスト
          </h2>

          <div className="flex items-center gap-2">
            <label
              htmlFor="max-request"
              title="1枠あたりの最大リクエスト回数を指定します"
              className="text-base font-medium text-slate-600"
            >
              最大リクエスト回数
            </label>
            <input
              id="max-request"
              type="number"
              min={0}
              max={99}
              value={config['max-request']}
              onChange={(ev) => updateField('max-request', Number(ev.target.value))}
              className="field-input w-20 text-right tabular-nums"
            />
            <span className="text-base text-slate-500">回（0: 無制限）</span>
          </div>

          <div className="space-y-1.5">
            <label className="flex items-center gap-2 text-base text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                id="request-no-duplicated"
                className="field-checkbox"
                checked={config['request-no-duplicated']}
                onChange={(ev) => updateField('request-no-duplicated', ev.target.checked)}
              />
              <span>重複したリクエストを受け付けない</span>
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-2 text-base text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  id="request-no-played"
                  className="field-checkbox"
                  checked={config['request-no-played']}
                  onChange={(ev) => updateField('request-no-played', ev.target.checked)}
                />
                <span>再生済み動画のリクエストを受け付けない</span>
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  id="request-allow-n-min-elapsed"
                  type="number"
                  min={0}
                  max={9999}
                  value={config['request-allow-n-min-elapsed']}
                  onChange={(ev) => updateField('request-allow-n-min-elapsed', Number(ev.target.value))}
                  className="field-input w-20 text-right tabular-nums"
                />
                <span className="text-base text-slate-500">分経過無効</span>
              </div>
            </div>
            <label className="flex items-center gap-2 text-base text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                id="request-no-ngvideo"
                className="field-checkbox"
                checked={config['request-no-ngvideo']}
                onChange={(ev) => updateField('request-no-ngvideo', ev.target.checked)}
              />
              <span>NG動画を受け付けない</span>
            </label>
          </div>

          <div className="pt-2 border-t border-slate-100 space-y-2">
            <label className="flex items-center gap-2 text-base font-medium text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                id="request-send-reply"
                className="field-checkbox"
                checked={config['request-send-reply']}
                onChange={(ev) => updateField('request-send-reply', ev.target.checked)}
              />
              <span>リクエストへ応答コメントする</span>
            </label>
            <p className="text-sm text-slate-500 bg-slate-50 border border-slate-200/80 rounded-md px-2.5 py-1.5">
              短期間に連続して運営コメントを送信できないため、リクエスト等が殺到した場合に送信されない場合があります。
            </p>

            <div className="space-y-1.5 pt-1">
              {(
                [
                  ['request-accept', 'リクエスト受付時', 'リクエストを受け付けたとき'],
                  ['request-not-allow', 'リクエストを受け付けていない時', 'リクエストを受け付けていないとき'],
                  ['request-no-live-play', '生放送で引用再生できない動画の時', '生放送で引用できない動画のとき'],
                  ['request-deleted', '削除または見つからない時', '削除または見つからない動画のとき'],
                  ['request-duplicated', 'リクエスト済み動画の時', 'リクエスト済み動画を受け取った時'],
                  ['request-played', '再生済み動画の時', '再生済み動画を受け取った時'],
                  ['request-max-request', 'リクエスト回数の上限の時', 'リクエスト回数超過の時'],
                  ['request-ngvideo', 'NG動画の時', 'NG動画を受け取った時'],
                ] as const
              ).map(([key, label, placeholder]) => (
                <div key={key} className="flex items-center gap-2">
                  <div className="label text-base text-slate-600 shrink-0">{label}</div>
                  <input
                    id={key}
                    type="text"
                    className="field-input flex-1 min-w-0"
                    placeholder={placeholder}
                    value={config[key]}
                    onChange={(ev) => updateField(key, ev.target.value)}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="pt-1 space-y-1">
            <label htmlFor="ng-video-list" className="block text-base font-medium text-slate-600">
              NG動画
            </label>
            <textarea
              id="ng-video-list"
              className="field-textarea w-full h-24 font-mono"
              placeholder="NG動画のIDを列挙してください"
              value={config['ng-video-list']}
              onChange={(ev) => updateField('ng-video-list', ev.target.value)}
            />
          </div>
        </section>

        {/* コメント */}
        <section className="bg-white rounded-xl border border-slate-200/90 shadow-2xs p-4 space-y-3">
          <h2 className="text-base font-bold text-slate-800 pb-2 border-b border-slate-100 flex items-center gap-2">
            <span className="w-1.5 h-4 rounded-full bg-amber-500 inline-block" />
            コメント
          </h2>

          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2 text-base text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                id="comment-184"
                className="field-checkbox"
                checked={config['comment-184']}
                onChange={(ev) => updateField('comment-184', ev.target.checked)}
              />
              <span>184(匿名)でコメントする</span>
            </label>
            <label className="flex items-center gap-2 text-base text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                id="auto-kotehan"
                className="field-checkbox"
                checked={config['auto-kotehan']}
                onChange={(ev) => updateField('auto-kotehan', ev.target.checked)}
              />
              <span>自動でコテハン登録する</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-base font-medium text-slate-600">
              <span>コメント表示行数</span>
              <input
                id="comment-dispay-lines"
                type="number"
                min={1}
                max={5000}
                value={config['comment-dispay-lines']}
                onChange={(ev) => updateField('comment-dispay-lines', Number(ev.target.value))}
                className="field-input w-24 text-right tabular-nums"
                placeholder="コメントの表示行数"
              />
            </label>
            <label className="flex items-center gap-2 text-base font-medium text-slate-600">
              <span>過去ログ取得行数</span>
              <input
                id="comment-backlog-num"
                type="number"
                min={50}
                max={500}
                value={config['comment-backlog-num']}
                onChange={(ev) => updateField('comment-backlog-num', Number(ev.target.value))}
                className="field-input w-24 text-right tabular-nums"
                placeholder="過去ログ取得行数"
              />
            </label>
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-center gap-3">
            <label className="flex items-center gap-2 text-base text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                id="enable-chatbot"
                className="field-checkbox"
                checked={config['enable-chatbot']}
                onChange={(ev) => updateField('enable-chatbot', ev.target.checked)}
              />
              <span>チャットボット有効</span>
            </label>
            <a
              href="chatbot_settings.html"
              target="_blank"
              rel="noreferrer"
              className="btn btn-xs btn-primary-soft no-underline"
            >
              チャットボット設定を開く
              <svg
                className="w-3 h-3"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                <polyline points="15 3 21 3 21 9" />
                <line x1="10" y1="14" x2="21" y2="3" />
              </svg>
            </a>
          </div>
        </section>

        {/* 音声読み上げ */}
        <section className="bg-white rounded-xl border border-slate-200/90 shadow-2xs p-4 space-y-3">
          <h2 className="text-base font-bold text-slate-800 pb-2 border-b border-slate-100 flex items-center gap-2">
            <span className="w-1.5 h-4 rounded-full bg-indigo-500 inline-block" />
            音声読み上げ
          </h2>

          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2 text-base text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                id="do-speech"
                className="field-checkbox"
                checked={config['do-speech']}
                onChange={(ev) => updateField('do-speech', ev.target.checked)}
              />
              <span>コメント読み上げを行う</span>
            </label>
            <label className="flex items-center gap-2 text-base text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                id="do-speech-caster-comment"
                className="field-checkbox"
                checked={config['do-speech-caster-comment']}
                onChange={(ev) => updateField('do-speech-caster-comment', ev.target.checked)}
              />
              <span>運営コメントも読み上げる</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label htmlFor="webspeech-select-voice" className="text-base font-medium text-slate-600">
                話者
              </label>
              <select
                id="webspeech-select-voice"
                className="field-select min-w-[180px]"
                value={String(config['webspeech-select-voice'])}
                onChange={(ev) => updateField('webspeech-select-voice', ev.target.value)}
              >
                {voices.map((v, i) => (
                  <option key={`${v.name}-${i}`} value={String(i)}>
                    {v.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2">
              <label htmlFor="webspeech-volume" className="text-base font-medium text-slate-600">
                ボリューム
              </label>
              <input
                id="webspeech-volume"
                type="number"
                step={0.1}
                min={0}
                max={1}
                value={config['webspeech-volume']}
                onChange={(ev) => updateField('webspeech-volume', Number(ev.target.value))}
                className="field-input w-20 text-right tabular-nums"
                placeholder="ボリューム"
              />
            </div>
            <div className="flex items-center gap-2">
              <label htmlFor="webspeech-speed" className="text-base font-medium text-slate-600">
                スピード
              </label>
              <input
                id="webspeech-speed"
                type="number"
                step={0.1}
                min={0}
                max={10}
                value={config['webspeech-speed']}
                onChange={(ev) => updateField('webspeech-speed', Number(ev.target.value))}
                className="field-input w-20 text-right tabular-nums"
                placeholder="スピード"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-center gap-2">
            <input
              id="webspeech-test-text"
              type="text"
              className="field-input flex-1 min-w-0"
              placeholder="読み上げテスト用テキスト..."
              value={testText}
              onChange={(ev) => setTestText(ev.target.value)}
            />
            <button
              id="btn-test-talk"
              type="button"
              onClick={handleTestTalk}
              className="btn btn-sm btn-secondary shrink-0"
            >
              読み上げテスト
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};

const container = document.getElementById('root');
if (container) {
  createRoot(container).render(<OptionsPage />);
}
