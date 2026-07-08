# Data Model

## users
Supabase Authを使用。公開プロフィールのみ別テーブル化。

## profiles
- id uuid PK -> auth.users
- display_name
- plan
- created_at
- updated_at

## projects
- id uuid PK
- user_id uuid FK
- title
- platform
- aspect_ratio
- target_duration_ms
- language
- purpose
- audience
- topic
- cta
- brand_tone
- prohibited_terms jsonb
- status
- current_revision_id nullable
- created_at
- updated_at
- deleted_at nullable

## references
- id uuid PK
- project_id uuid FK
- type: youtube_url | tiktok_url | uploaded_video | pasted_transcript
- original_url nullable
- canonical_url nullable
- platform nullable
- metadata jsonb
- transcript_text nullable
- uploaded_file_id nullable
- rights_attested boolean
- rights_attested_at nullable
- analysis_status
- created_at

## style_analyses
- id uuid PK
- reference_id uuid FK
- schema_version
- summary
- analysis jsonb
- confidence numeric
- missing_information jsonb
- created_at

## revisions
- id uuid PK
- project_id uuid FK
- parent_revision_id nullable
- revision_number integer
- creative_brief jsonb
- outline jsonb
- script jsonb
- storyboard jsonb
- target_duration_ms
- estimated_duration_ms
- actual_duration_ms nullable
- created_by: ai | user | system
- created_at

## scenes
revision内JSONでもよいが、検索・差分・再レンダリングを考慮して正規化する。
- id uuid PK
- revision_id uuid FK
- scene_index integer
- start_ms
- end_ms
- narration
- visual_instruction
- overlay_text
- transition
- asset_requirements jsonb
- created_at

## assets
- id uuid PK
- project_id uuid FK
- owner_user_id uuid FK
- source_type: upload | generated | stock | system
- storage_path
- mime_type
- duration_ms nullable
- width nullable
- height nullable
- license_info jsonb
- attribution_text nullable
- status
- created_at
- expires_at nullable

## revision_assets
- revision_id
- scene_id
- asset_id
- role
- order_index

## conversations
- id uuid PK
- project_id uuid FK
- revision_id uuid FK
- created_at

## messages
- id uuid PK
- conversation_id uuid FK
- role: user | assistant | system
- body
- structured_response jsonb nullable
- created_at

## change_sets
- id uuid PK
- conversation_id uuid FK
- base_revision_id uuid FK
- status: proposed | partially_approved | approved | rejected | applied
- summary
- impact_analysis jsonb
- created_at
- applied_revision_id nullable

## change_items
- id uuid PK
- change_set_id uuid FK
- category
- target_path
- before_value jsonb
- after_value jsonb
- rationale
- ai_position: agree | caution | disagree
- selected boolean
- created_at

## render_jobs
- id uuid PK
- project_id uuid FK
- revision_id uuid FK
- status
- progress integer
- current_step
- idempotency_key unique
- attempts integer
- error_code nullable
- error_message nullable
- started_at nullable
- finished_at nullable
- created_at

## exports
- id uuid PK
- revision_id uuid FK
- render_job_id uuid FK
- type: mp4 | srt | script | storyboard | thumbnail
- asset_id uuid FK
- created_at

## usage_events
- id uuid PK
- user_id uuid FK
- project_id nullable
- event_type
- provider
- input_units
- output_units
- cost_estimate
- metadata jsonb
- created_at

## audit_logs
- id uuid PK
- user_id nullable
- action
- resource_type
- resource_id
- metadata jsonb
- created_at

## RLS原則

すべてのユーザーデータは `auth.uid() = user_id/owner_user_id` を満たす場合のみアクセス可能。
workerはservice roleを使うが、jobに紐づくproject ownershipを毎回検証する。
