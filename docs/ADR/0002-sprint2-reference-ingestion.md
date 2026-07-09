# ADR-0002: Sprint 2 — 参考情報登録（URL / 字幕 / アップロード）の設計判断

## Status
Accepted

## Context
Sprint 2はCLAUDE.md 3.1（権利保護）・SECURITY_AND_RIGHTS.md（URL取得・アップロード）に基づき、参考動画の
「取得」ではなく「参照登録」を実装する。動画・音声ファイルの無断ダウンロードは絶対条件として禁止されている。

## Decisions

### 1. メタデータ取得はoEmbedのみ、動画ファイルには一切触れない
YouTube/TikTokはいずれも認証不要の公開oEmbedエンドポイント（`/oembed?url=...&format=json`）を提供しており、
title/author/thumbnail/embed html を返す。動画・音声バイナリを一切要求しないため、CLAUDE.md 3.1の
「無断ダウンロード禁止」を構造的に満たす。YOUTUBE_API_KEY等の追加キーは不要（Sprint 2時点では未使用）。

### 2. SSRF対策（lib/security/safe-fetch.ts）
- ホスト名の完全一致allowlist（サフィックス一致ではない — `youtube.com.evil.com`のような詐称を防ぐ）
- https限定、userinfo禁止
- DNS解決結果を検証してから、解決済みIPに接続を**ピン留め**する（DNS rebinding対策）。ホスト名チェック通過後に
  改めて名前解決される二重引きの隙間を悪用されないようにするため。
- リダイレクトは毎ホップ再検証（allowlist + DNS再解決）、最大3回
- タイムアウト5秒、応答サイズ上限2MB（Content-Lengthヘッダがない場合もストリーム読み取りで強制）

実装中に3つの重大な不具合を発見・修正した（すべて実際にサーバーを立てての結合テストで検出。モックのみでは
検出できなかった）：
1. **Node組み込みfetchと`undici`パッケージのAgentは別インスタンス** — `dispatcher`を渡しても
   `invalid onRequestStart method`で静かに壊れる。`undici`自身の`fetch`を使うことで解決。
2. **`vi.mock("node:dns/promises")`は本ファイルの別モジュールからのimportを実際には差し替えない**
   （モック呼び出し回数0のまま実DNSに流れ、一部テストが偶然の理由でパスしていた）。DNS lookup関数を
   明示的に注入可能な設計に変更し解消。
3. **`agent.close()`をレスポンスボディ読了前に呼んでいた** — 大きめの応答でストリーム読み取りがハングする
   実バグ。ボディ読了後にクローズするよう修正。

### 3. URL正規化（lib/references/url.ts）
YouTube/TikTokの標準的なURL形式のみサポート（youtu.be、shorts、@user/video/id等）。短縮リンク
（vm.tiktok.com等）はこの純粋関数では解決しない — 解決にはリダイレクト追跡が必要でありfetch層の責務のため。
非対応URLは「情報不足」と同様に字幕貼付/アップロードへ案内する。

### 4. rights attestation はSprint 1の範囲を超えて広く適用
API_SPEC.mdの`references/transcript`エンドポイント例に`rightsAttested`が含まれていたこと、CLAUDE.md 3.1が
ユーザー提供コンテンツ全般に権利確認を求めていることから、字幕貼付・アップロードの両方で
`rightsAttested: z.literal(true)`をZodスキーマで必須化した。false/未指定はバリデーション層で400。
URL参照（oEmbedメタデータのみ）はユーザー所有コンテンツではないため対象外。

### 5. アップロードのMIME偽装対策（AT-11）
クライアント申告のContent-Typeは信用せず、Storageへアップロード後に先頭64バイトをRangeリクエストで
読み取りマジックバイト判定（mp4/mov: `ftyp`ボックス、webm: EBMLヘッダ）。不一致ならasset行を`rejected`に
更新しStorageオブジェクトを削除、参照は作成しない。

### 6. Storage RLSは`public`スキーマとは別レイヤー（重要な気付き）
Supabase Storageの認可は`storage.objects`テーブルのRLSで行われ、`public`スキーマのテーブルとは
完全に独立した設定が必要。Sprint 1のGRANT漏れと同種の「設定した気になって実は抜けている」箇所になりやすい
ため、`${auth.uid()}/${random}`のフォルダ構成 + `storage.foldername(name)[1] = auth.uid()::text`の
RLSポリシー（insert/select/update/delete）を明示的に追加した（0004_storage_uploads_policies.sql）。
実際に無認証・別ユーザーでの直接オブジェクト取得を試み、`Bucket not found`（publicフラグなし）/
`Object not found`（RLSで不可視）を確認済み。

### 7. `supabase/config.toml`の宣言的バケット設定は効かなかった
`[storage.buckets.uploads]`をconfig.tomlに書いても、`supabase start`/`stop`→`start`をしても
`storage.buckets`にレコードが作成されなかった（このCLIバージョンでは未対応、またはローカル専用機能では
ない可能性）。実際に`select * from storage.buckets`で空を確認した上で、migration内で直接
`insert into storage.buckets`する方式に切り替えた（0005_uploads_bucket.sql）。config.toml側の記述は
将来のCLIで有効になる可能性を考慮しドキュメントとして残しつつ、SQLのinsertを正の情報源とした。

### 8. GRANTは今回、テーブル作成と同一migrationファイル内に記述
Sprint 1の「GRANT忘れ」再発防止のため、0003ではCREATE TABLE・RLSポリシー・GRANTを1ファイルにまとめた。
さらに`apps/web/test/supabase/migrations.test.ts`（Sprint 1で追加した静的検査）が新テーブルを
自動的に拾う設計だったため、`references`テーブル追加時にも自動的にチェック対象へ入った——はずが、
`references`はSQL予約語のためダブルクォートで作成しており（`public."references"`）、既存の正規表現が
クォート付き識別子にマッチせず**サイレントにスキップ**していたことが判明。正規表現を修正し、
「全migrationで作成されたテーブルの完全一致リスト」を検証する固定テストを追加して同種の見落としを防止した。

## Consequences
- 実DB・実ブラウザ（Playwright）・実YouTube oEmbedエンドポイントを使った結合検証により、
  URL登録／字幕登録／アップロード（正常系・AT-11不一致・AT-04権利バイパス試行・SSRF試行・他ユーザー分離）を
  すべて確認済み。
- YouTube・TikTok双方とも実ネットワーク経由でoEmbed取得を確認済み（YouTube: "Rick Astley - Never Gonna
  Give You Up"、TikTok: `@scout2015`の実動画）。いずれも201・`analysisStatus: metadata_only`で
  正しく参照登録できることを確認した。
- 短縮URL（vm.tiktok.com等）や、埋め込み無効な非公開/削除動画での「情報不足」フローの網羅的な検証は
  していない（`insufficient`分岐自体はユニットテストでカバー済み）。
