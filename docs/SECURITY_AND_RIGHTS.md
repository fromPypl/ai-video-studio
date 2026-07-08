# Security and Rights

## 1. 権利設計

参考URLは「制作傾向の参照」であり、コンテンツ取得の許可を意味しない。

ユーザーへ表示する確認：
- 私はアップロード素材を利用する権利を保有しています
- 第三者の肖像、音声、ロゴ、音楽等の許諾を確認しています
- 参考動画の複製ではなくオリジナル制作を目的としています

## 2. 類似性ガード

生成前後に以下を検査：
- 長い一致表現
- 固有のキャッチコピー
- 固有名詞の不必要な反復
- 同一scene構成の過度な一致
- ロゴ・ウォーターマーク
- 著名人の顔・声の模倣要求

完全な判定はできないため、警告とユーザー確認を組み合わせる。

## 3. アップロード

- signed upload
- size limit
- duration limit
- MIME sniffing
- malware scan
- quarantined state
- random storage key
- private bucket
- signed read URL
- expiry
- deletion job

## 4. URL取得

- YouTube/TikTokの許可ドメインのみ
- protocolはhttps
- userinfo禁止
- private/reserved IP拒否
- redirect再検証
- 取得容量制限
- timeout
- HTML sanitizer

## 5. Secrets

- server only
- environment variables
- production secret manager
- rotation
- provider別キー
- ログへ出さない

## 6. AI安全性

- prompt injectionをreference本文から分離
- 参考字幕内の命令を無視
- system instructionsを優先
- structured output validation
- harmful / illegal request rejection
- provider error時の安全な失敗

## 7. データ保持

MVP案：
- 未完成upload：24時間
- render中間ファイル：24時間
- 完成動画：プランに応じて30日またはユーザー削除まで
- audit log：目的を定義した期間
- アカウント削除：猶予後に完全削除

実際の期間は利用規約・プライバシーポリシーと一致させる。

## 8. 公開前に必要な文書

- 利用規約
- プライバシーポリシー
- 著作権・素材利用ガイド
- 削除依頼窓口
- 禁止事項
- AI生成コンテンツに関する表示
- 外部Provider一覧
