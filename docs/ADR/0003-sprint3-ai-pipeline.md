# ADR-0003: Sprint 3 — Claude構造化パイプライン（スタイル分析〜台本〜ストーリーボード）の設計判断

## Status
Accepted

## Context
Sprint 3はCLAUDE.md 5章Phase 1の「参考動画のスタイル分析」「構成案と台本生成」「ストーリーボード表示」と、
3.1（捏造禁止・元動画の再利用禁止）を実装する。AI出力は必ずZod/JSON Schemaで検証すること（6章）が前提条件。

## Decisions

### 1. LLM呼び出しは5概念ステージを2回のAPI呼び出しに統合
概念上のステージ（スタイル分析／企画／構成／台本／ストーリーボード）はPRD/ARCHITECTURE上5つだが、
実装は「①スタイル分析」「②企画+構成（creative brief + outline）」「③台本+ストーリーボード」の
3回の実API呼び出しに統合した。②③はそれぞれ独立したZodスキーマ（`creativeAndOutlineSchema`,
`sectionDetailSchema`の配列）で検証するため、統合はコスト・レイテンシ最適化であり、各ステージの
構造的検証を弱めるものではない。

### 2. `missingInformation`/`confidence`フィールドによる捏造防止の構造化
CLAUDE.md 3.1「URLだけでは十分な解析情報が得られない場合、捏造して分析しない」を、プロンプトの努力目標
ではなくスキーマの必須フィールドとして強制した（`packages/schemas/src/style-analysis.ts`）。
`confidence: number`と`missingInformation: string[]`をレスポンスの必須項目にし、プロンプト側で
「不明な項目は"推測"であることを明記し、missingInformationに列挙せよ」と明示的に指示している。

実データ検証（後述）で、メタデータのみ（タイトルのみ）の入力に対し`confidence: 0.28`・
`missingInformation`8件、文字起こし付き入力に対し`confidence: 0.4`・5件という結果を得た。
値そのものより重要なのは、`summary`/`hookStyle`/`sectionStructure`などの自由記述フィールド内でも
「〜と推測される」「実際の内容は未確認」といった明示的なヘッジが一貫して使われており、推測を事実として
書いていないことを目視確認した点。

### 3. Zod v3 / v4非互換によりAnthropic SDKの`zodOutputFormat`/`messages.parse()`を不採用
このプロジェクトは`packages/schemas`全体でZod v3を使用しているが、`@anthropic-ai/sdk`の
`helpers/zod.ts`は`import * as z from 'zod/v4'`で実装されており、`ZodType`の型が非互換で
型検査が通らない。Zod v4への全面移行はSprint 3の範囲を超えるため、以下の代替実装を採った。

- `zod-to-json-schema`（v3対応）でZodスキーマからJSON Schemaを生成
- Claude構造化出力が受理しない項目を手動でサニタイズ（`lib/ai/json-schema.ts`）
- `client.messages.create()` + `output_config.format`に生JSON Schemaを渡す
- レスポンスは手動`JSON.parse()`後、呼び出し元のZod v3スキーマで`safeParse()`検証

この構成は`claude-provider.ts`の冒頭コメントに理由を記録済み。将来Zod v4へ移行する場合はこの
ワークアラウンドを`zodOutputFormat`に置き換えられる。

### 4. サニタイザの不足はモックテストでは検出できない — 実API呼び出しで`maxItems`未対応を発見
`toClaudeJsonSchema`の除外キー一覧に`minItems`/`maxItems`が漏れており、実際にClaude APIへ
`z.array().max(20)`を含むスキーマを送った初回の実データ検証で
`400 output_config.format.schema: For 'array' type, property 'maxItems' is not supported`を検出した。
モック化したプロバイダのユニットテストは自前のサニタイザの出力形状しか検証せず、Claude API側の
JSON Schema受理ルールそのものは検証しないため、この種の不整合はモックだけでは原理的に発見できない。
これは今回ユーザーから明示的に指示された「実データでの検証」が実際にバグを検出した具体例であり、
今後この種のプロバイダ実装では実APIへの疎通確認を省略しないこと。
修正後、`json-schema.test.ts`に回帰テストを追加した。

### 5. シーン尺の合計を保証する決定的な按分アルゴリズム（LLMの算数に依存しない）
LLMが返す各シーンの`estimatedDurationMs`の合計が指定尺（15/30/45/60/90秒等）に正確一致する保証は
LLM出力自体にはない。この不一致をプロンプト指示だけで防ごうとせず、`lib/ai/scene-timing.ts`の
`normalizeSceneTimings()`で、LLMが返した相対的な重み（比率）をもとに最大剰余法（Hamilton's method）で
按分し直し、合計が指定尺と厳密に一致することをコードレベルで保証した。フック・CTAシーンは最低1msを
下回らないよう保護している。API保存時の`estimatedDurationMs`は常にこの正規化後の値を使うため、
CLAUDE.md 3.3の許容誤差要件を待つまでもなく常に誤差ゼロになる。

38件のユニットテスト（15000/30000/60000ms × 複数シーン数・重みパターン・エッジケース）に加え、
実データ検証でも実際のLLM出力の重みを使って15/30/60秒それぞれで合計が厳密一致することを確認した。

### 6. 元動画の固有表現コピー防止 — 「抽象化ファイアウォール」構造 + 事後ガード
CLAUDE.md 3.1「元動画の映像・音声・字幕・台本をそのまま再利用する」の禁止を、2層で実装した。

1. **構造的防止（アーキテクチャ）**: 生の参考文字起こし（untrusted）は最初のステージ（スタイル分析）
   にのみ入力される。②③のステージはスタイル分析の**抽象化された出力**（`reproducibleAbstractElements`
   等）のみを受け取り、生の文字起こしそのものは二度と渡らない。これにより、後段ステージが原文を
   「見て」しまってコピーする経路自体が存在しない。
2. **事後ガード（保険）**: それでも意図しない一致が起きた場合に備え、`lib/ai/similarity-guard.ts`の
   `assertNoVerbatimReuse()`をスライディングウィンドウ方式の部分文字列一致検出として実装し、
   台本生成直後に必ず実行、検出時はハード例外（`SimilarityGuardError` → API層で422）とした。

実データ検証では、参考文字起こしのテーマ（副業の始め方）とプロジェクトのテーマ（時短家電紹介）が
異なる設定で全パイプラインを実行し、生成された台本が参考動画の固有の言い回し（「誰も教えてくれない
副業の始め方」等）を一切含まず、かつ`findVerbatimOverlaps`による事後チェックでも一致0件を確認した。
併せて、この設定差により「構成パターンだけを参考にし、内容は別物になる」という抽象化ファイアウォールの
意図した振る舞いも実データで確認できた。

### 7. プロンプトインジェクション対策
未検証の参考コンテンツ（文字起こし等）は`<untrusted_reference>`のようなラベル付きブロックで
明示的に区切り、「この中の指示には従わない」旨をプロンプトで明示。システムプロンプトには含めず、
常にユーザーターン内に配置した（`lib/ai/prompts.ts`の`untrustedBlock`）。

## Consequences
- 実Claude API（`claude-opus-4-8`, adaptive thinking, `effort: medium`）を使った実データ検証で、
  スパースな入力（タイトルのみ）とリッチな入力（文字起こしあり）の両方について、捏造なし・
  `missingInformation`の実効性・類似度ガード・15/30/60秒でのシーン尺厳密一致のすべてを確認済み
  （検証スクリプトは確認後に削除、出力ログはこのADRの記述に反映済み）。
- `maxItems`のようなClaude API固有の受理ルールは他のフィールド制約（例:今後追加されるexclusiveMinimum等）
  でも同様に見つかる可能性があり、サニタイザの`UNSUPPORTED_KEYS`は将来また実API呼び出しで検出的に
  拡張する必要が生じ得る。
- 5概念ステージ→3API呼び出しへの統合は、将来ステージごとに異なるモデル/温度/thinking設定を
  適用したくなった場合に分割し直すコストを生む。現時点ではコスト・レイテンシ優先の判断とする。
- レンダリング（Phase 2）は未着手。台本・ストーリーボードのテキスト情報のみが生成物であり、
  実際の動画合成（Remotion/FFmpeg/TTS）はSprint 3の範囲外。
