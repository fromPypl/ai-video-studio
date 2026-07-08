# AI Video Studio

参考動画のURL・字幕・権利保有動画をもとに、構成やテンポを分析し、オリジナル動画を生成するWebアプリ。

## MVPでできること

- YouTube / TikTok URLの登録
- 参考動画の公開情報またはユーザー提供情報からスタイル分析
- 動画の目的、テーマ、媒体、尺の設定
- 台本・ストーリーボード生成
- テンプレートベースの動画レンダリング
- AI批評チャット
- 合意した変更の差分確認
- revisionを保持した再生成
- MP4出力

## 重要な設計思想

このアプリは「動画コピーアプリ」ではない。
元動画の映像、音声、台本、字幕をそのまま取得・再利用せず、抽象的な構成・テンポ・演出傾向だけを参考にする。

## ドキュメント

- `CLAUDE.md`：Claude Codeへの総合指示
- `docs/PRD.md`：製品要件
- `docs/ARCHITECTURE.md`：技術構成
- `docs/DATA_MODEL.md`：データモデル
- `docs/API_SPEC.md`：API仕様
- `docs/AI_PROMPTS.md`：AIプロンプト
- `docs/IMPLEMENTATION_PLAN.md`：実装手順
- `docs/ACCEPTANCE_TESTS.md`：受入条件
- `docs/SECURITY_AND_RIGHTS.md`：安全性・権利設計

## ローカル起動予定

```bash
cp .env.example .env
docker compose up -d
pnpm install
pnpm db:migrate
pnpm dev
```

実際のコマンドは実装時にpackage.jsonと一致させること。
