# Claude Code 実装指示

## 開始時に行うこと

1. 全ドキュメントを読む
2. 不整合を一覧化
3. ADR-001へ採用スタックを書く
4. monorepoを初期化
5. lint、typecheck、unit testを通す
6. READMEの起動コマンドを実態に合わせる

## Sprint 1
- Next.js
- Supabase local
- Auth
- project CRUD
- responsive project list
- project creation wizard
- tests

完了条件：
- 新規ユーザーがログインし、動画設定付きprojectを作成できる
- 他ユーザーのprojectへアクセスできない

## Sprint 2
- reference URL登録
- URL normalization
- allowlist
- metadata provider
- transcript paste
- upload flow
- rights attestation
- SSRF tests

完了条件：
- YouTube/TikTok URLを識別できる
- 不正URLを拒否する
- URLだけで解析不能な場合に次の操作を案内する

## Sprint 3
- Claude structured output
- style analysis
- creative brief
- outline
- script
- storyboard
- JSON schema tests

完了条件：
- 30秒設定で各scene秒数の合計が30秒になる
- 情報不足時に捏造しない
- 元動画の固有表現を再利用しない

## Sprint 4
- worker
- Redis queue
- TTS provider stub + real provider
- Remotion templates
- FFmpeg validation
- render progress
- signed download URL

完了条件：
- 15秒、30秒、60秒のテスト動画が生成できる
- 実測尺が許容範囲
- 失敗理由が画面へ出る

## Sprint 5
- conversations
- critic prompt
- change set
- item selection
- revision apply
- revision diff
- re-render

完了条件：
- AIが必要に応じて理由付きで反論する
- 承認していない変更は反映されない
- 元revisionが変更されない

## Sprint 6
- accessibility
- usage limits
- file cleanup
- account deletion
- audit logs
- E2E
- production deploy docs

## Claudeへの作業依頼テンプレート

```text
このリポジトリの CLAUDE.md と docs 配下をすべて読んでください。
今回は Sprint N だけを実装してください。
既存機能を壊さず、完了条件を自動テストで確認してください。
未確定部分は最も安全で単純な実装を選び、判断をADRへ記録してください。
実装後は、変更ファイル、起動方法、テスト結果、残課題を報告してください。
```

## やってはいけない進め方

- UIだけ作りAPIを未接続にする
- mockだけで完了扱いにする
- 一気に全Sprintを実装する
- APIキーをハードコード
- 動画URLから無断ダウンロード
- DBをmigrationなしで変更
- any型を多用
- エラーを握りつぶす
