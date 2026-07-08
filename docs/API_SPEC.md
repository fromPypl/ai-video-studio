# API Specification

すべて `/api/v1`。
認証必須。JSONはZodで検証する。

## Projects

### POST /projects
Request:
```json
{
  "title": "新商品紹介",
  "platform": "tiktok",
  "aspectRatio": "9:16",
  "targetDurationMs": 30000,
  "language": "ja",
  "purpose": "商品理解",
  "audience": "20代会社員",
  "topic": "新しいタスク管理アプリ",
  "cta": "無料登録",
  "brandTone": "率直で軽快"
}
```

### GET /projects
### GET /projects/:id
### PATCH /projects/:id
### DELETE /projects/:id

## References

### POST /projects/:id/references/url
```json
{
  "url": "https://...",
  "featuresToReference": ["hook", "structure", "tempo", "captions"]
}
```

### POST /projects/:id/references/transcript
```json
{
  "text": "...",
  "sourceLabel": "ユーザー提供字幕",
  "rightsAttested": true
}
```

### POST /projects/:id/references/upload/init
署名付きアップロードURLを返す。

### POST /projects/:id/references/upload/complete
```json
{
  "fileId": "...",
  "rightsAttested": true
}
```

## Analysis

### POST /projects/:id/analyze
非同期。
Response:
```json
{ "jobId": "..." }
```

### GET /jobs/:jobId

## Planning

### POST /projects/:id/revisions/generate
style analysisとproject settingsからrevision 1を生成。

### GET /projects/:id/revisions
### GET /revisions/:revisionId
### GET /revisions/:a/diff/:b

## Render

### POST /revisions/:revisionId/render
Headers:
- `Idempotency-Key`

Response:
```json
{ "jobId": "..." }
```

### POST /render-jobs/:jobId/cancel
### POST /render-jobs/:jobId/retry
### GET /render-jobs/:jobId

## Chat

### POST /revisions/:revisionId/conversations
### GET /conversations/:conversationId/messages

### POST /conversations/:conversationId/messages
```json
{
  "message": "冒頭が弱い。もっと煽ってほしい"
}
```

Response:
```json
{
  "message": {
    "understanding": "...",
    "agreements": ["..."],
    "concerns": ["..."],
    "counterarguments": ["..."],
    "durationImpact": "...",
    "recommendation": "...",
    "proposedChanges": ["..."]
  },
  "changeSetId": "..."
}
```

### PATCH /change-sets/:id/items
```json
{
  "selections": [
    { "changeItemId": "...", "selected": true }
  ]
}
```

### POST /change-sets/:id/apply
選択済み変更から新revisionを作る。既存revisionは不変。

## Export

### GET /revisions/:id/exports
### POST /revisions/:id/exports/srt
### POST /revisions/:id/exports/script
### POST /revisions/:id/exports/storyboard

## Error format

```json
{
  "error": {
    "code": "REFERENCE_INFORMATION_INSUFFICIENT",
    "message": "URLだけでは構成分析に必要な情報を取得できませんでした。",
    "action": "字幕を貼り付けるか、権利を持つ動画をアップロードしてください。",
    "requestId": "..."
  }
}
```
