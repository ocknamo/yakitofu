# AGENTS.md

AIエージェント向けプロジェクトガイド

## 概要

**Yakitofu（やきとーふ）** は、Nostrプロトコルの[NIP-58](https://github.com/nostr-protocol/nips/blob/master/58.md)バッジシステムを実装したWebアプリケーションです。ユーザーはバッジを定義（kind 30009）し、他のユーザーにバッジを授与（kind 8）できます。ログインと署名には `keytten` を使用します。

アプリのディレクトリは `yakitofu-app/` です。以下のコマンドはすべてそのサブディレクトリで実行してください。

### 主な機能

- **ログイン**: [keytten](https://www.npmjs.com/package/keytten) によるログイン画面。拡張機能（NIP-07）・Nosskey・リモートサイナー（NIP-46）・秘密鍵（nsec）に対応し、アカウントの切り替えもできる
- **バッジ定義作成**: カスタムバッジの作成と管理（kind 30009）
- **バッジ付与**: npub形式でユーザーにバッジを授与（kind 8）
- **プロフィールバッジ管理**: 受け取ったバッジをプロフィールに表示（kind 10008）
- **バッジ検索**: バッジID（dTag）またはnpubでバッジ・ユーザーを検索
- **OGP対応**: バッジ・ユーザーページごとにSSRでOGPメタタグを動的生成
- **リレー管理**: カスタムリレーサーバーの追加・削除
- **多言語対応**: 日本語・英語の切り替え（i18nストア実装）
- **画像プレビュー**: バッジ画像の検証とプレビュー（推奨1024x1024px）

## 使用スタック

### コア技術

- **フレームワーク**: SvelteKit 3 + **@sveltejs/adapter-cloudflare** — SSR対応ファイルベースルーティング。Cloudflare Pages + Workersにデプロイ
- **UIライブラリ**: Svelte 5（Runes構文: `$state()`, `$derived()`, `$effect()`）。`stores/` 配下は `writable`/`derived`（svelte/store）によるハイブリッド方式
- **言語**: TypeScript（strictモード）
- **ビルドツール**: Vite 8 + `@tailwindcss/vite` プラグイン
- **スタイリング**: Tailwind CSS 4

### Nostr関連

- **rx-nostr**: RxJSベースのリアクティブなNostrリレー通信（クライアントサイドのみ）
- **rx-nostr-crypto**: 暗号化・署名処理
- **keytten**: ログイン画面・セッション管理・署名（クライアントサイドのみ）

### 開発ツール

- **Biome**: リント・フォーマット（ESLint/Prettierは使用しない）
- **svelte-check**: Svelte型チェック
- **Vitest**: テストランナー

### Node.js環境

- Node.js 22.17以上（Voltaで24.22.1を固定）

## コマンド

コマンド一覧は `yakitofu-app/package.json` の `scripts` を参照。すべて `cd yakitofu-app` 後に `npm run <script>` で実行する。

## 変更後の検証（必須）

コード変更後は以下をすべて実行して問題がないことを確認する：

```bash
cd yakitofu-app

npm run check        # 型チェック
npm run lint         # リント
npm run build        # ビルド
npm run test         # テスト
```

## アーキテクチャ

### ルーティング（`src/routes/`）

SvelteKitのファイルベースルーティング。旧ハッシュURL（`#/badge/...`）は `+layout.svelte` でパスベースURLにリダイレクト。

| URL | 説明 |
|-----|------|
| `/` | ホーム（バッジ作成・付与・設定タブ） |
| `/badge/[id]` | バッジ詳細。`id` = `npub1xxx:encodedDTag` |
| `/user/[npub]` | ユーザープロフィール |
| `/search/[query]` | バッジ検索結果 |

`badge/[id]/+page.server.ts`、`user/[npub]/+page.server.ts` でSSR時にOGPメタタグを生成。取得失敗時はデフォルトOGPにフォールバック。

### サービス層（`src/lib/services/`）

クライアントサイド専用。`nostr.ts` が rx-nostr シングルトンとしてリレー通信を担う。各リゾルバー（`badgeDefinitionResolver.ts` 等）はメモリ → IndexedDB → リレーの3層キャッシュでデータを取得する。`indexedDbCache.ts` がキャッシュDBを管理。

### サーバーサイド（`src/lib/server/`）

`nostrFetch.ts` は Cloudflare Workers 環境向けの軽量 WebSocket Nostr クライアント。`rx-nostr`・IndexedDB・`window.nostr` は使用不可。

### NIP準拠

- kind **30009**: バッジ定義（`d` タグ = バッジID）
- kind **8**: バッジ付与（`a` タグでバッジ参照、`p` タグが受取人hex公開鍵）
- kind **10008**: プロフィールバッジ
- 認証: NIP-07（拡張機能）、NIP-46（リモートサイナー）、NIP-49（秘密鍵の暗号化保存）、Nosskey。いずれも `keytten` 経由

## ファイル構成

アプリ本体は `yakitofu-app/src/` 配下。主要ディレクトリ：

- `routes/` — SvelteKitファイルベースルーティング（`+page.svelte` / `+page.server.ts`）
- `lib/server/` — サーバーサイド専用（SSR用軽量Nostrクライアント `nostrFetch.ts`）
- `lib/components/` — UIコンポーネント（PascalCase.svelte）
- `lib/stores/` — Svelteストア（`auth.ts`, `relay.ts`, `i18n.ts`）
- `lib/services/` — クライアント専用ビジネスロジック（rx-nostrシングルトン・3層キャッシュリゾルバー群）
- `lib/utils/` — ユーティリティ・パーサー（テストは `.spec.ts`）
- `types/nostr.d.ts` — `NostrEvent` 型定義

ルート直下：`docs/` にNIP仕様書・rx-nostrドキュメント、`.github/workflows/ci.yml` にCI設定。

## 重要な実装詳細

### インポートと設定

- `src/lib/` は `#lib/...` で参照する（`package.json` の `imports`）。`.ts` / `.svelte` の拡張子が必要
- SvelteKit の設定は `vite.config.ts` の `sveltekit()` に書く（`svelte.config.js` は使わない）

### Svelte 5 Runesの使用

コンポーネントはSvelte 5の新しいrunes構文を使用する：
- `$state()`: リアクティブな状態管理（`let` での宣言が必須）
- `$derived()`: 派生状態の計算
- `$effect()`: 副作用の実行

`stores/` 配下のみ従来の `writable`/`derived`（svelte/store）APIを使用するハイブリッド方式。

**Biome設定で以下のルールを無効化済み：**
- `noUnusedImports`: テンプレート内の使用を検知できないため
- `noUnusedVariables`: `$state()`変数の誤検知を防止
- `useConst`: `$state()`は`let`での宣言が必須

### 認証フロー（keytten）

ログイン・セッション・署名はすべて `keytten` に任せる。`window.nostr` を直接呼ばないこと。

1. `services/keytten.ts` がブラウザでのみ `keytten` を動的importし、1ページに1つだけ生成する。`import.meta.env.SSR` の分岐は、サーバー用バンドルから `keytten` を除くために必要（混入すると Pages のデプロイが失敗する）
2. `+layout.svelte` が `authStore.init()` で前回のログインを復元する。保存済みのログインがなければ `keytten` を読み込まない（閲覧だけの人の通信量を抑えるため）
3. `authStore.login()` がログイン画面、`authStore.openAccount()` がアカウント画面（切り替え・追加・ログアウト）を開く
4. `auth.ts` ストアは keytten のセッションを写すだけで、独自の認証状態は持たない
5. イベント署名は `services/signer.ts` の `signEvent()` を使う

注意点：
- ログイン中にアカウントが切り替わることがある。アカウントに紐づくフォームの状態は `pubkey` の変化で消す（`$authStore` は同じアカウントでも再通知されるため、`$derived($authStore.pubkey)` を監視する）
- 署名するイベントのkindを増やしたら、`services/keytten.ts` の `SIGNED_KINDS` にも追加する
- keytten は0.xでAPIが変わりやすく秘密鍵も扱うため、バージョンを完全固定している。更新時は変更履歴を確認する

### 3層キャッシュパターン

サービス層（`badgeDefinitionResolver.ts` 等）はメモリ → IndexedDB → リレーの順でデータを取得する：
1. **メモリキャッシュ**: `BehaviorSubject` ベースのインメモリキャッシュ（TTL付き）
2. **IndexedDBキャッシュ**: `indexedDbCache.ts` による永続キャッシュ
3. **リレー取得**: `nostr.ts` 経由でNostrリレーからフェッチ

### rx-nostrの基本パターン

```typescript
import { createRxNostr } from 'rx-nostr';

const rxNostr = createRxNostr({ connectionStrategy: 'aggressive' });
rxNostr.setRelays(relays);

// イベント送信
rxNostr.send(event).subscribe({
  next: (packet) => console.log('Success:', packet),
  error: (err) => console.error('Error:', err)
});
```

### バリデーション

- バッジID: 空白文字を含まない任意のUnicode文字（絵文字含む）、または空文字列
- npub形式の検証: `utils/npubConverter.ts`
- 画像サイズ: 1024x1024px推奨

## コードスタイル（Biome）

- シングルクォート、インデント2スペース、最大行幅100文字、末尾カンマ（ES5スタイル）
- インポートはBiome assistにより自動整理される
- テストファイルは `.spec.ts` 拡張子を使用

## デプロイ

Cloudflare Pages + Workersにデプロイ。GitHubリポジトリとCloudflare Pagesを連携し、`main` ブランチへのpush時に自動ビルド・デプロイ。

**Cloudflare Pagesビルド設定：**
- Root directory: `yakitofu-app`
- Build command: `npm run build`
- Build output directory: `.svelte-kit/cloudflare`

**`@sveltejs/adapter-cloudflare` は 8 系に留めること。** 9 以降は Cloudflare Pages に対応しておらず、`npm audit fix --force` が勧める版を入れると本番デプロイが壊れる。上げる場合は Cloudflare Workers への移行が必要。

依存関係を追加・大きく更新したときは、`npm run build` の後に次の2つも確認する（ビルドとテストだけでは気づけない失敗がある）：
- `npx wrangler@3 pages functions build --build-output-directory .svelte-kit/cloudflare --outdir /tmp/pages-fn` — Pages がデプロイ時に行う `_worker.js` のバンドル。Pages は wrangler 3 系を使い、この `wrangler.toml` の `nodejs_compat` を読まない
- `npx wrangler pages dev .svelte-kit/cloudflare` — 実行時の動作

CIはNode.js 22.xと24.xで実行。Voltaが `package.json` でNode.js 24.22.1を固定している。

---

**最終更新**: 2026/12/31
**Node.js**: 22.17+
