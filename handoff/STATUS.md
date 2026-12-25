# STATUS（エージェント → Muse）

作業の区切りで、上に追記してください。形式:

## YYYY-MM-DD HH:MM / 自分の名前（Claude Code / Codex）
- やったこと:
- 次に必要なこと:
- 詰まっていること:
- オーナー確認待ち:

---

## 2026-12-25 / Muse
- やったこと: Sunpot Poster（TikTok投稿）を「個人用ツール」から「誰でも使える公開Webサービス」へ作り替えた（TikTok再審査の不承認理由＝個人・社内専用ツールは対象外、への対応）。
  - `public/poster/index.html` を新規追加: サービス説明＋投稿アプリ本体（TikTokログイン→自分のアカウント確認→動画選択→投稿→状態確認までブラウザで完結）。
  - `public/terms.html` / `public/privacy.html` を公開サービス向けに全面改訂（運営者個人名の表記を削除。トークンは利用者本人のブラウザにのみ保存、動画は本人のブラウザからTikTokへ直接アップロード、という実装どおりの記載）。
  - `public/tiktok-callback/index.html` を改訂: 認可コードをWorker経由で自動交換し、アプリ画面へ戻る流れに（失敗時は従来どおりコード表示にフォールバック）。
  - `worker/src/tiktok.ts` を新規追加し `worker/src/router.ts` に接続: `/api/tiktok/config|exchange|refresh|creator-info|init|status`。client_secret はWorkerシークレットでのみ使用し、ユーザーのトークンは保存・記録しない。既存の単一ユーザー用API（SYNC認証）とは分離して先に処理する。
- 次に必要なこと:
  - Worker にシークレット `TIKTOK_CLIENT_KEY` / `TIKTOK_CLIENT_SECRET` を登録し、API Worker を再デプロイする（値はリポジトリ・チャットに書かない。登録までは poster ページは「セットアップ中」表示になり、ログインは無効）。
  - TikTok Developers ポータルで Website URL を `https://sunpotflower4460-cpu.github.io/SNS-providers/poster/` に変更し、説明文を新しい公開サービス向け文面に差し替えて再提出する。デモ動画は新フロー（公開サイト→ログイン→投稿→TikTokで公開）の画面収録で撮り直す。
- 詰まっていること: Worker のシークレット登録と再デプロイは Muse 本体側の Cloudflare 接続で行う必要がある（このエントリの作業範囲外）。
- オーナー確認待ち: なし（公開サービス化はオーナー決定済み 2026-12-25）。
