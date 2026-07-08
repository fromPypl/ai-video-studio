# Architecture

## 1. 全体構成

```text
Browser
  |
  v
Next.js Web App
  |---- Supabase Auth
  |---- PostgreSQL
  |---- Object Storage
  |
  v
Application API
  |---- Claude Provider
  |---- Metadata Provider
  |---- Transcript Provider
  |---- TTS Provider
  |---- Asset Provider
  |
  v
Queue (Redis)
  |
  v
Python Media Worker
  |---- FFmpeg
  |---- ffprobe
  |---- Remotion Renderer
  |---- audio duration check
  |---- subtitle timing
  |
  v
Storage -> signed URL
```

## 2. Monorepo案

```text
apps/
  web/
  api/
  worker/
packages/
  db/
  schemas/
  ui/
  ai/
  media/
  providers/
  config/
  logger/
remotion/
  compositions/
  templates/
docs/
supabase/
  migrations/
scripts/
```

## 3. URL解析

### YouTube
- URLを正規化
- video ID抽出
- 公開メタデータの取得
- 埋め込み可否確認
- 認可なしに動画・音声ファイルを取得しない
- 字幕が取得できない場合は、ユーザーへ字幕貼付または動画アップロードを依頼

### TikTok
- URLを正規化
- 公式に取得可能なメタデータのみ取得
- 埋め込みまたはユーザー提供情報を使う
- 一般公開動画の無断ダウンロードを行わない

### SSRF対策
- 許可ドメイン方式
- DNS rebinding対策
- private IP拒否
- redirect回数制限
- response size制限
- timeout
- content type検証

## 4. AI処理の分離

AI処理を一つの巨大プロンプトにしない。

1. source intake
2. style analysis
3. creative brief
4. outline
5. script
6. storyboard
7. critic
8. change set
9. revised storyboard
10. quality review

各段階をJSON Schemaで固定する。

## 5. レンダリング方式

MVPはテンプレート方式に限定する。

### Template A: Talking Head Substitute
- 背景
- ナレーション
- 大きなテロップ
- B-roll
- 強調アニメーション

### Template B: Explainer
- 図解
- 箇条書き
- アイコン
- ナレーション
- セクション見出し

### Template C: Story / Listicle
- 連番
- フック
- 高速カット
- 大きな字幕
- CTA

レンダリング：
1. TTS生成
2. 音声尺取得
3. scene時間を再計算
4. caption timing生成
5. Remotion render
6. FFmpeg post-process
7. ffprobe検証
8. MP4保存
9. thumbnail生成

## 6. 尺合わせ

```text
target_duration
  -> initial script estimate
  -> TTS generation
  -> actual speech duration
  -> compare
  -> AI shorten/expand only when needed
  -> adjust pauses and visual durations
  -> final render
  -> ffprobe validation
```

TTS速度を極端に変更して無理に合わせない。
許容範囲を超えたら台本を再生成する。

## 7. Provider Interfaces

```ts
interface LlmProvider {
  generateStructured<T>(input: LlmInput, schema: JsonSchema): Promise<T>
}

interface MetadataProvider {
  supports(url: URL): boolean
  fetch(url: URL): Promise<ReferenceMetadata>
}

interface TranscriptProvider {
  transcribe(file: StoredFile): Promise<Transcript>
}

interface TtsProvider {
  synthesize(input: TtsInput): Promise<AudioResult>
}

interface AssetProvider {
  search(input: AssetSearchInput): Promise<AssetCandidate[]>
}

interface ImageGenerationProvider {
  generate(input: ImageGenerationInput): Promise<GeneratedAsset>
}
```

## 8. 状態管理

Project status：
- draft
- analyzing
- planned
- rendering
- ready
- revising
- failed
- archived

RenderJob status：
- queued
- running
- succeeded
- failed
- cancelled

## 9. Observability

- request ID
- user ID
- project ID
- revision ID
- job ID
- provider
- token usage
- render duration
- failure category
- retry count

プロンプト本文やユーザー素材を通常ログへ出さない。
