# New NicoLive Helper 全面書き換え実装計画 (`PLAN.md`)

## 1. 目的・基本方針

`amanorox/vite-web-extension` の構成（Vite 6 + `@crxjs/vite-plugin` + React 19 + TypeScript + Tailwind CSS v4 + Chrome / Firefox 両対応ビルド）をベースとして、`nicolivehelperxx` を全面的に書き換える。

### 遵守する原則

1. **ディレクトリ構造の可能な限りの維持**
   - 現行のトップレベル構成（`bg/`、`content_scripts/`、`icons/`、`libs/`、`main/`、`main/cc/`、`main/db/`、`main/mylistmanager/`、`main/q/`、`options/`、`styles/`）をそのまま維持する。
   - テンプレート側の `src/pages/...` へ強制移動せず、Vite の `root`（プロジェクトルート）と `build.rollupOptions.input` を活用して、現行パス構成のままビルド・出力できるようにする。
   - ビルド出力先（`dist_chrome/`・`dist_firefox/`）内でも `main/main.html`、`bg/verup.html`、`main/cc/continuouscomment.html` 等の相対パスが一致するため、画面遷移・サブウィンドウ起動パスを変更せずに維持できる。
2. **処理ロジックの可能な限りの維持**
   - ニコニコ生放送 WebSocket / Protobuf コメント取得 / 動画引用再生 API / マイリスト API / リクエスト判定・キュー処理 / ストック管理 / マクロ展開・P名抽出 / コメントリフレクション / チャットボット / 音声読み上げ / IndexedDB 検索などの業務ロジックは、現行実装を忠実に TypeScript 化する。
   - 既存のユーザーデータ（`browser.storage.local` / `browser.storage.session` / `localStorage` / IndexedDB）との **100% 後方互換** を維持し、バージョンアップ時に設定・ストック・リクエスト・履歴・動画DB・連続コメント等が失われないようにする。
3. **UI・外部ライブラリのモダン化**
   - DOM 操作（jQuery / jQuery UI / `jquery.contextMenu` / Tabulator / `libs/ui.js`）は React 19 コンポーネント + Tailwind CSS v4 に置き換える。
   - ベンダー同梱していた `libs/browser-polyfill.js`、`libs/external/dexie/`、`libs/protobuf.js` 等は npm パッケージへ移行する。

---

## 2. 技術スタック比較（現行 vs 移行後）

| 項目 | 現行 (`master`) | 移行後 (`vite-web-extension` ベース) |
| --- | --- | --- |
| ビルドツール | なし（CSS のみ `@tailwindcss/cli`） | Vite 6 + `@crxjs/vite-plugin` 2 |
| 言語 | Vanilla JS（グローバル変数共有） | TypeScript 5（ESM） |
| UI フレームワーク | HTML `<template>` + jQuery 3.3.1 | React 19 (`react`, `react-dom`) |
| スタイリング | Tailwind CSS v4 (`styles/input.css` → `styles/tailwind.css`) | Tailwind CSS v4 (`@tailwindcss/vite` で直接ビルド) |
| WebExtension API | 同梱 `libs/browser-polyfill.js` | npm `webextension-polyfill` + `@types/webextension-polyfill` |
| IndexedDB | 同梱 `libs/external/dexie/dexie.js` | npm `dexie` |
| Protobuf | 同梱 `libs/protobuf.js` + `libs/schema.js` | npm `protobufjs` + `libs/schema.js`（ESM ラッパー経由） |
| スライダー | jQuery UI Slider | React カスタムスライダー（Tailwind） |
| コンテキストメニュー | `jquery.contextMenu` + `<menu type="context">` | React 共通 `ContextMenu` コンポーネント |
| ドロップダウン・タブ・開閉 | `libs/ui.js` | React 状態管理 + 共通 UI コンポーネント |
| チャットボット設定表 | Tabulator | React 編集・並び替え対応テーブル |
| ビルドターゲット | 単一ルート（手動パッケージング） | `dist_chrome/`（MV3 Service Worker）・`dist_firefox/`（MV3 `background.scripts` + Gecko 設定） |
| 開発ウォッチ | `npm run watch:css` | `nodemon` による Chrome / Firefox 別ウォッチビルド |

---

## 3. ディレクトリ・ファイル対応表

現行のディレクトリ構造を維持しつつ、設定ファイル（ルート直下）と React コンポーネント層を追加する。

```text
nicolivehelperxx/
├── manifest.json                     # 共通 MV3 マニフェスト（背景・Gecko固有設定は vite.config.* で注入）
├── manifest.dev.json                 # 開発ビルド用差分（※ action.default_popup は設定しないこと）
├── package.json                      # 依存関係・build:chrome / build:firefox / dev:* / typecheck / test
├── tsconfig.json                     # TypeScript 設定（パスエイリアス含む）
├── vite.config.base.ts               # 共通 Vite 設定（Tailwind / React / マルチHTML input / 静的アセット）
├── vite.config.chrome.ts             # Chrome 用（dist_chrome, service_worker: bg/background.ts）
├── vite.config.firefox.ts            # Firefox 用（dist_firefox, scripts: [bg/background.ts], gecko設定）
├── custom-vite-plugins.ts            # アイコン等のアセット処理・開発アイコン除去プラグイン
├── nodemon.chrome.json               # Chrome 開発ウォッチ設定
├── nodemon.firefox.json              # Firefox 開発ウォッチ設定
├── eslint.config.js (または .eslintrc) # ESLint 設定（libs/schema.js 等は除外）
├── vite-env.d.ts / global.d.ts       # Vite・型定義
├── PLAN.md                           # 本計画書
│
├── icons/                            # 【維持】アイコン類（icon-16/32/48/96/128.png 等）
├── styles/
│   └── input.css                     # 【維持】Tailwind v4 エントリ（不要な jQuery UI/ContextMenu 上書きは整理、生成物 tailwind.css は削除）
│
├── bg/
│   ├── background.ts                 # 【移行】bg/background.js（MV3 Service Worker / Firefox background）
│   ├── verup.html                    # 【維持】React マウント用 HTML
│   └── verup.tsx                     # 【移行】bg/verup.js
│
├── content_scripts/
│   ├── nicolivehelperx.ts            # 【移行】視聴ページ連携・自動延長/開始/起動・再生動画監視
│   ├── autocreate.ts                 # 【移行】番組作成ページ自動作成・Part番号インクリメント
│   ├── nicovideosearch.ts            # 【移行】検索・タグ・ランキングページの動画IDコピー
│   └── jwidsearch.ts                 # 【移行】JASRAC J-WID 自動検索
│
├── libs/
│   ├── utils.ts                      # 【移行】汎用ユーティリティ（HttpFetch, 日時/文字列変換, 乱数, ダウンロード等）
│   ├── nicoapi.ts                    # 【移行】ニコニコ動画・生放送 API ラッパー
│   ├── webspeech.ts                  # 【移行】Web Speech API ラッパー（Talker）
│   ├── schema.js                     # 【維持】dwango.nicolive.chat Protobuf 定義（生成済みコード）
│   ├── protobuf-schema.ts            # 【新規】npm protobufjs と schema.js を接続する ESM ラッパー
│   └── components/                   # 【新規】画面共通 React UI 部品
│       ├── ContextMenu.tsx           #   右クリックメニュー（サブメニュー・Ctrl/Meta修飾キー対応）
│       ├── Dropdown.tsx              #   ドロップダウン＆サブメニュー（旧 libs/ui.js 代替）
│       └── Slider.tsx                #   水平/垂直スライダー（旧 jQuery UI Slider 代替）
│   # ※ 廃止: libs/browser-polyfill.js, libs/protobuf.js, libs/ui.js, libs/external/*
│   # ※ 未使用確認済みの整理候補: libs/csvparser.js, libs/sha1.js
│
├── main/
│   ├── main.html                     # 【維持】メインウィンドウ HTML（React マウント）
│   ├── main.css                      # 【維持】メインウィンドウ固有スタイル
│   ├── main.tsx                      # 【新規】React エントリポイント
│   ├── App.tsx                       # 【新規】メイン画面ルート（状態管理・タブ切替・openerブリッジ公開）
│   ├── config.ts                     # 【移行】設定デフォルト値・型定義
│   ├── datastruct.ts                 # 【移行】VideoInformation / Comment / LiveProp 等の型定義
│   ├── comm.ts                       # 【移行】WebSocket ラッパー（Comm）
│   ├── windowmanage.ts               # 【移行】ウィンドウ位置・サイズ・アクティブタブ保存復元
│   ├── keyboardshortcut.ts           # 【移行】キーボードショートカット基盤
│   ├── mylist.ts                     # 【移行】マイリストグループ取得・マイリスト/あとで見る追加ロジック
│   ├── videolisthelper.ts            # 【移行】リクエスト・ストック共通リスト操作＆ストレージ読み書き
│   ├── request.ts                    # 【移行】リクエストキュー・NG/重複/上限判定・コンパクション・ソート
│   ├── stock.ts                      # 【移行】ストックキュー・中断・マイリスト取込・ソート・D&D解析
│   ├── comment.ts                    # 【移行】コメントログ・配色・コテハン・リフレクション・ファイル保存
│   ├── history.ts                    # 【移行】再生履歴（テキスト/リスト）管理・保存
│   ├── usermanage.ts                 # 【移行】視聴者一覧集計・コテハン/リフレクション編集ロジック
│   ├── nicolivehelper.ts             # 【移行】main/main.js の業務ロジック本体（接続・Protobuf・再生・マクロ・P名・チャットボット等）
│   ├── bridge.ts                     # 【新規】サブウィンドウ(window.opener)との型付き連携ブリッジ
│   ├── components/                   # 【新規】メイン画面の UI コンポーネント群
│   │   ├── HostPermissionAlert.tsx   #   Firefox MV3 host_permissions 許可バナー
│   │   ├── Header.tsx                #   タイトルバー・メニュー・再生コントロールデッキ・タブバー
│   │   ├── VideoListItem.tsx         #   動画行コンポーネント（旧 #template-video-info）
│   │   ├── RequestTab.tsx            #   リクエストタブ
│   │   ├── StockTab.tsx              #   ストックタブ（D&D・キュー中断UI含む）
│   │   ├── CommentTab.tsx            #   コメントタブ（入力・コマンド・コメントテーブル）
│   │   ├── HistoryTab.tsx            #   再生履歴タブ（テキスト/リスト切替）
│   │   ├── UserManageTab.tsx         #   視聴者管理タブ（ダブルクリック編集含む）
│   │   ├── Footer.tsx                #   音量スライダー・状態バッジ・来場者数・経過時間・マイク音量
│   │   ├── AlertBanner.tsx           #   下部トースト通知（#my-alert）
│   │   └── ThumbnailPreview.tsx      #   サムネイルホバー用 iframe プレビュー
│   │
│   ├── cc/
│   │   ├── ccdb.ts                   # 【移行】Dexie CCDatabase ラッパー
│   │   ├── continuouscomment.html    # 【維持】連続コメント HTML
│   │   └── continuouscomment.tsx     # 【移行】連続コメント React UI + ロジック
│   │
│   ├── db/
│   │   ├── initdb.ts                 # 【移行】Dexie NicoVideoDatabase ラッパー + choice()
│   │   ├── videodb.css               # 【維持】動画DB 固有スタイル
│   │   ├── videodb.html              # 【維持】動画DB HTML
│   │   └── videodb.tsx               # 【移行】動画DB React UI + 検索/登録/中断/D&Dロジック
│   │
│   ├── mylistmanager/
│   │   ├── mylistmanager.css         # 【維持】マイリストマネージャー固有スタイル
│   │   ├── mylistmanager.html        # 【維持】マイリストマネージャー HTML
│   │   └── mylistmanager.tsx         # 【移行】マイリストマネージャー React UI + ロジック
│   │
│   └── q/
│       ├── enquete.html              # 【維持】アンケート HTML
│       └── enquete.tsx               # 【移行】アンケート React UI + ロジック
│
└── options/
    ├── options.css                   # 【維持】設定画面固有スタイル（Tabulator 用CSSは削除）
    ├── options.html                  # 【維持】設定画面 HTML
    ├── options.tsx                   # 【移行】設定画面 React UI + 保存/読込/読み上げテスト
    ├── chatbot_settings.html         # 【維持】チャットボット設定 HTML
    └── chatbot_settings.tsx          # 【移行】チャットボット設定 React UI（Tabulator 代替）
```

---

## 4. 重要設計ポイント・互換性・注意点

### 4.1 データストレージ後方互換の完全保証

以下のキー名・DB スキーマは現行バージョン（0.28.1）と完全に一致させる。

- **`browser.storage.session`**（非対応時は `local` へフォールバック）
  - `windowList`: `{ [lvid: string]: browser.Windows.Window }`
  - `liveProp`: `{ [lvid: string]: LiveProp }`
- **`browser.storage.local`**
  - `config`: 設定オブジェクト（※ 既存のキー名 `'comment-dispay-lines'` の綴りも後方互換のため維持する）
  - `chatbot`: `Array<{ msg_from: string; keyword: string; reply: string; regexp: boolean }>`
  - `playstyle`: `number` (`0` | `1` | `2`)
  - `request`, `request1`〜`request9`: `VideoInformation[]`
  - `stock`, `stock1`〜`stock9`: `VideoInformation[]`
  - `history`: `string`（タブ区切りテキスト）
  - `history_list`: `VideoInformation[]`
  - `saved-search`: `{ [name: string]: Array<{ type: string; cond: string; value: string }> }`
  - `autocreate`: `boolean`
  - `jwid`: `{ code: string; title: string }`
- **`window.localStorage`**
  - `window_position`: `{ x: number; y: number; w: number; h: number }`
  - `active_tab`: `'#tab-request' | '#tab-stock' | '#tab-comment' | '#tab-history' | '#tab-user-manage'`
  - `stock-random`: `'true' | 'false'`
  - `request-setno`, `stock-setno`: `'0'`〜`'9'`
  - `kotehan`: `{ [userId: string]: { name?: string; time?: number } }`
- **IndexedDB (Dexie)**
  - `CCDatabase` (v1): `ccfile: "&filename,text"`
  - `NicoVideoDatabase` (v1): `videodb: "&video_id,user_id,user_nickname,title,description,first_retrieve,length,view_counter,comment_num,mylist_counter,*tags_array,highbitrate,lowbitrate,movie_type,no_live_play"`

### 4.2 `@crxjs/vite-plugin` とマルチ HTML エントリポイント

- `manifest.json` に直接記載される HTML は `options/options.html` のみ。
- 動的に開かれる以下の 7 つの HTML は、`vite.config.base.ts` の `build.rollupOptions.input` に明示的に登録する。
  - `bg/verup.html`
  - `main/main.html`
  - `main/cc/continuouscomment.html`
  - `main/db/videodb.html`
  - `main/mylistmanager/mylistmanager.html`
  - `main/q/enquete.html`
  - `options/chatbot_settings.html`
- **注意**: `manifest.dev.json` には `action.default_popup` を絶対に書かないこと（`browser.action.onClicked` でメインウィンドウを開く仕様と競合するため）。
- Firefox 固有の `browser_specific_settings.gecko`（アドオン ID `nicolivehelperxx@miku39.jp`、`strict_min_version: "115.0"`、`data_collection_permissions`）は `vite.config.firefox.ts` 側でマージし、Chrome ビルドで警告が出ないようにする。

### 4.3 サブウィンドウ間連携（`window.opener` ブリッジ）

ESM 化するとトップレベル変数が `window` に自動公開されなくなるため、サブウィンドウ（連続コメント・アンケート・動画DB・マイリストマネージャー）から親メインウィンドウへの呼び出しを `main/bridge.ts` として型定義・明示公開する。

- **純粋・独立呼び出しへ移行するもの**（`window.opener` 依存を解消）
  - `getVideoInfo(id)` / `sortVideoList(...)`（動画DB で使用 → 直接 ESM インポート）
- **複数枠同時起動時の対象ウィンドウ特定のため `window.opener` ブリッジを維持するもの**
  - `getLiveId()`
  - `sendCommentCore(comment, cmd)`（連続コメント）
  - `getHistory()` / `enquete(...)` / `enqueteShowResult()` / `enqueteEnd()`（アンケート）
  - `addStocks(videoIds)` / `addRequests(videoIds)`（動画DB・マイリストマネージャー）

### 4.4 Protobuf (`libs/protobuf.js` + `libs/schema.js`) の ESM 対応

- `libs/schema.js`（約 18,300 行、`pbjs` 生成コード）は末尾で `(protobuf)` を引数に受け取る IIFE 構造になっている。
- npm の `protobufjs` を導入し、`libs/protobuf-schema.ts` 経由で `protobuf` を供給・型付きエクスポートすることで、`ChunkedMessage` / `ChunkedEntry` / `Reader` を安全に利用できるようにする（`libs/protobuf.js` は削除）。
- `libs/schema.js` は ESLint / TypeScript のチェック対象外に設定し、ビルド速度と保守性を保つ。

### 4.5 既存コードで確認された軽微な不具合・ブラウザ互換点の対処

ロジックを壊さない範囲で、TypeScript 厳格化・Chrome/Firefox 両対応の過程で以下を安全に整理する。

1. `content_scripts/autocreate.js:32`: 未宣言グローバル `countdown` → `const countdown` に修正。
2. `main/main.js:402`: `catch(e)` 内でスコープ外変数 `err` を参照 → 例外オブジェクトに応じた安全なエラー表示に修正。
3. `main/stock.js` / `main/mylistmanager/mylistmanager.js`: Firefox 独自の `application/x-moz-file` / `mozGetDataAt` を標準の `DataTransfer.files` / `DataTransfer.items` / `getData` に対応させ、Chrome・Firefox 双方で D&D が動作するようにする。
4. `main/main.html`: 廃止された `<menu type="context">`（再生履歴テキストからの動画IDコピー）を React の共通 `ContextMenu` で実装し、Chrome・Firefox 両対応にする。
5. `main/windowmanage.js`: `unload` イベントに加え `pagehide` / `beforeunload` で確実に位置・サイズ・アクティブタブを保存する。
6. `main/db/initdb.js:136`: `DB.choice()` 内の未使用 jQuery 参照（`$( '#display-num' )`）を除去。
7. `libs/utils.ts`: `HttpFetch` 内の `NicoLiveHelper.version` グローバル参照をモジュール経由（設定可能なバージョン変数）に変更し、Background Script やサブウィンドウからも安全に呼べるようにする。

---

## 5. 段階的な実装フロー（フェーズ計画）

大きく以下の **7 フェーズ** に分けて実装を進め、各フェーズ終了時点でビルド・型チェックが通る状態を維持する。

### Phase 1: プロジェクト基盤・ビルド環境構築
1. `amanorox/vite-web-extension` をベースに `package.json` を更新（Vite 6, `@crxjs/vite-plugin`, React 19, TypeScript 5, Tailwind CSS v4, `webextension-polyfill`, `dexie`, `protobufjs`, Vitest 等）。
   - `package.json` のバージョンを現行 `manifest.json` に合わせて `0.28.1` に同期。
   - ロックファイル管理（`npm` / `package-lock.json` を維持するか `yarn` に統一するか確定）。
2. `tsconfig.json`, `vite.config.base.ts`, `vite.config.chrome.ts`, `vite.config.firefox.ts`, `custom-vite-plugins.ts`, `nodemon.*.json`, `vite-env.d.ts`, `global.d.ts`, ESLint 設定を作成。
3. `manifest.json` を CRXJS 用に更新し、`manifest.dev.json` を作成。`.gitignore` に `dist_chrome/`, `dist_firefox/` を追加。
4. `styles/input.css` の `@source` を TS/TSX/HTML 対象に更新し、不要なビルド済み `styles/tailwind.css` および旧 `libs/external/`・`libs/browser-polyfill.js`・`libs/protobuf.js`・`libs/ui.js` の整理計画を確定（全移行完了まで段階的に削除）。

### Phase 2: 共通ライブラリ・型定義・データ層の TypeScript 化
1. `main/datastruct.ts`（`VideoInformation`, `Comment`, `LiveProp`, `ChatbotRule` 等）および `main/config.ts` を作成。
2. `libs/utils.ts`, `libs/nicoapi.ts`, `libs/webspeech.ts`, `libs/protobuf-schema.ts` を実装。
3. `main/comm.ts`, `main/cc/ccdb.ts`, `main/db/initdb.ts` を実装（Dexie の型付き定義、既存スキーマ完全維持）。
4. 共通 React UI 部品 `libs/components/`（`Dropdown.tsx`, `ContextMenu.tsx`, `Slider.tsx`）を実装。

### Phase 3: Background Script & Content Scripts & Verup ページの移行
1. `bg/background.ts` を移行（`webextension-polyfill` と `libs/utils` を ESM インポート、`importScripts` 廃止）。
2. `bg/verup.html` + `bg/verup.tsx` を React 化。
3. `content_scripts/` の 4 スクリプト（`nicolivehelperx.ts`, `autocreate.ts`, `nicovideosearch.ts`, `jwidsearch.ts`）を TS 化。
4. この時点で `build:chrome` / `build:firefox` が通り、`background`・`content_scripts` が正しくバンドルされることを確認。

### Phase 4: 設定画面・チャットボット設定画面の移行（React 化）
1. `options/options.html` + `options/options.tsx` を実装（全 5 セクション：進行 / 動画情報 / リクエスト / コメント / 音声読み上げ、CCDB からのスタートアップコメント一覧読込、読み上げテスト、`config` 保存）。
2. `options/chatbot_settings.html` + `options/chatbot_settings.tsx` を実装（Tabulator 依存を除去し、行追加・インライン編集・ドラッグ/ボタン並び替え・右クリック/ボタン削除に対応した React テーブル）。

### Phase 5: メインウィンドウのロジック層・React UI 移行
1. ドメインロジック層を現行構造に沿って TypeScript 化（状態を React へ購読通知できる設計にする）：
   - `main/mylist.ts`
   - `main/videolisthelper.ts`
   - `main/request.ts`
   - `main/stock.ts`
   - `main/comment.ts`
   - `main/history.ts`
   - `main/usermanage.ts`
   - `main/nicolivehelper.ts`（WebSocket / Protobuf コメント受信 / 動画再生 / 自動再生タイマー / マクロ展開 / P名抽出 / チャットボット / アンケート API / 権限チェック）
   - `main/windowmanage.ts`, `main/keyboardshortcut.ts`, `main/bridge.ts`
2. React UI コンポーネント実装：
   - `main/main.html`, `main/main.tsx`, `main/App.tsx`
   - `HostPermissionAlert.tsx`, `Header.tsx`, `VideoListItem.tsx`, `RequestTab.tsx`, `StockTab.tsx`, `CommentTab.tsx`, `HistoryTab.tsx`, `UserManageTab.tsx`, `Footer.tsx`, `AlertBanner.tsx`, `ThumbnailPreview.tsx`
3. 各コンテキストメニュー（プログレスバー・リクエスト行・権利コード J-WID・ストック行・DB 削除・コメントユーザー名・再生履歴リスト/テキスト）を React `ContextMenu` で再現。

### Phase 6: サブウィンドウ群の移行（React 化）
1. `main/cc/continuouscomment.html` + `main/cc/continuouscomment.tsx`（1行送信、`/`コマンド解析、`\\`/`\n`エスケープ、`.txt` D&D、IndexedDB 保存・読込・削除）。
2. `main/q/enquete.html` + `main/q/enquete.tsx`（再生履歴から4件セット、出題・結果表示・終了・クリア）。
3. `main/db/videodb.html` + `main/db/videodb.tsx`（動画ID/マイリストからの登録・中断、複数条件検索・保存検索、ソート/ランダム、複数選択（Ctrl/Cmd/Shift）、D&D、コンテキストメニュー、ストック追加）。
4. `main/mylistmanager/mylistmanager.html` + `main/mylistmanager/mylistmanager.tsx`（マイリスト一覧・内容表示、ソート、複数選択、リスト間 D&D コピー/移動、外部 D&D 登録、削除、ファイル保存、ストック追加）。

### Phase 7: 旧ファイル削除・テスト・ビルド検証
1. 移行完了後、不要になった旧 `.js` ファイル・`libs/external/`・`libs/browser-polyfill.js`・`libs/protobuf.js`・`libs/ui.js`・`styles/tailwind.css`（生成物）を削除。
2. 主要ロジックの単体テスト（Vitest）を追加して検証：
   - `libs/utils.ts`（日時フォーマット、全角半角、マクロ補助、シャッフル等）
   - `main/nicolivehelper.ts`（`replaceMacros`, `isPName`, `getPName`, `extractVideoInfo`, `sortVideoList`, `calcBackoffTime`）
   - `main/request.ts`（`checkRequest`, `compactRequest`, `sortRequestByCommentNo`）
   - `main/videolisthelper.ts`（`countPlayable`, `getPlayableTime`, 移動・削除操作）
3. 型チェック（`tsc --noEmit`）、Lint、プロダクションビルド（`build:chrome` & `build:firefox`）を実行し、出力された `manifest.json`・全 HTML・JS・アイコン・CSS の整合性を検証。
4. 実ブラウザ（Chrome / Firefox）での手動確認チェックリストを用いて動作確認。

---

## 6. 動作確認チェックリスト（移行完了時）

- [ ] **ビルド成果物**: `dist_chrome/` および `dist_firefox/` がエラーなく生成され、各 `manifest.json` のパス・権限・Gecko 設定・background 定義が正しいこと
- [ ] **拡張機能起動**: ツールバーアイコンクリック・コンテキストメニューから `main/main.html` がポップアップウィンドウで開き、重複起動時は既存ウィンドウにフォーカスすること
- [ ] **バージョンアップ通知**: インストール/更新時に `bg/verup.html` が開き、バージョン番号が表示されること
- [ ] **生放送接続**: 視聴ページから `liveProp` が渡され、WebSocket・Protobuf コメントサーバーへ接続し、コメント受信・来場者数・経過時間が更新されること
- [ ] **再生コントロール**: 再生・次を再生（手動/自動順次/自動ランダム/枠内収め）・停止・音量/マイク音量・動画情報コメント送信・プログレスバー表示切替・右クリックメニューが動作すること
- [ ] **リクエスト / ストック**: 追加（動画ID・マイリスト・D&D）・セット切替(0〜9)・シャッフル・ソート・並び替え・削除・コンパクション・キュー中断・J-WID 検索・マイリスト追加が動作すること
- [ ] **コメント / 視聴者管理**: 運営/視聴者コメント送信、コテハン手動/自動登録、コメントリフレクション、チャットボット応答、音声読み上げ、コメントログ保存が動作すること
- [ ] **サブウィンドウ連携**: 連続コメント・アンケート・動画DB・マイリストマネージャーが親ウィンドウと正しく連携し、IndexedDB・`storage.local` データが既存データと互換性を持つこと
- [ ] **設定画面**: `options/options.html` および `options/chatbot_settings.html` で設定の読み込み・保存・リアルタイム反映（`storage.onChanged`）が動作すること
- [ ] **Content Scripts**: 自動延長/開始/起動、番組作成ページ自動作成、検索ページ動画IDコピー、J-WID 自動入力が動作すること

---

## 7. 確定方針

1. **パッケージマネージャ**: `npm`（`package-lock.json`）を使用する。
2. **未使用ファイル（`libs/csvparser.js`, `libs/sha1.js`）**: 参照箇所がないため Phase 7 で削除する。
3. **既存バグ・レガシー互換の修正範囲**: セクション 4.5 に挙げた軽微な不具合（`autocreate` の未宣言変数、`main.js` の `err` スコープ、`mozGetDataAt` の標準化、`<menu type="context">` の React 化等）を移行時に合わせて修正する。
