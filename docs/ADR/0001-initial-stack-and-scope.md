# ADR-0001: 採用スタックとSprint 1のスコープ

## Status
Accepted

## Context
CLAUDE.md 4章の推奨技術構成と、IMPLEMENTATION_PLAN.md のSprint 1（Next.js / Supabase local / Auth / project CRUD / responsive project list / project creation wizard / tests）を実装する。
ユーザーからの追加指示として、認証方式は最初からメール+パスワードで開始する。

## Decision

### 技術構成
- Web: Next.js 15 (App Router) / TypeScript strict / Tailwind CSS
- UI: shadcn/uiが生成する構成（Radix UI + class-variance-authority + tailwind-merge）と同じ依存関係を用い、必要なプリミティブ（Button/Input/Label/Card等）を手動追加する。CLIの対話実行が本セッションでは行えないための代替。
- データ取得/更新: TanStack Query（クライアント側の一覧再取得・楽観更新）
- フォーム: React Hook Form + Zod（zodResolver）
- 認証: Supabase Auth、**メール+パスワード**（`@supabase/ssr` によるCookieベースセッション）
- DB: Supabase Postgres、Row Level Security必須
- パッケージマネージャ: pnpm workspaces（corepack経由で導入。turborepoは現時点では導入せず、Sprintが進みビルドが複雑化した時点で再検討する）
- テスト: Vitest + @testing-library/react

### モノレポ構成（Sprint 1時点）
ARCHITECTURE.mdのmonorepo案のうち、Sprint 1で不要な `apps/api`, `apps/worker`, `remotion/`, `packages/media`, `packages/providers`, `packages/ai`, `packages/logger` は作成しない。動画解析・レンダリング・キューが必要になるSprint 2以降で追加する。
API自体はNext.jsのRoute Handlers（`apps/web/app/api/**`）に実装し、将来的に独立した`apps/api`へ切り出す前提でロジックを`lib/`配下に薄く分離する。

作成する構成：
```
docs/ADR/
supabase/{config.toml, migrations/}
packages/schemas/
apps/web/
.github/workflows/ci.yml
```

### Sprint 1のスコープ縮小に関する判断
- `projects.current_revision_id` はrevisionsテーブルがまだ存在しない（Sprint 3で追加）ため、Sprint 1のmigrationには含めない。Sprint 3のmigrationで追加する。
- project削除は論理削除（`deleted_at`）とする。DATA_MODEL.mdの定義に合わせる。
- project「複製」機能はSprint 1の完了条件（ログイン・project作成・他ユーザーからの分離）に含まれないため実装しない。次Sprint以降の候補とする。
- Supabase local（Docker Compose）は本作業環境でDocker daemonが起動していないため実行できない。migrationとRLSポリシーはSQLとして作成し、アプリケーションロジックはモックを用いたユニットテストで検証する。実DBでのRLS検証はユーザー環境で`supabase start`後に行う。

## Consequences
- Sprint 1完了条件（新規ユーザーがログインし動画設定付きprojectを作成できる／他ユーザーのprojectへアクセスできない）は、RLSポリシー（DB層）とAPI Route Handlerでのowner検証（アプリ層）の二重防御で満たす。
- 実DBを使ったRLSの統合テストは未実施。次回、Docker起動可能な環境で `supabase start` → integration testを追加する必要がある。

## Update（ローカルDB起動後の追記）

`supabase start` を実際に実行したところ、`0001_init.sql` がRLSポリシーのみでテーブルへの`GRANT`を行っていなかったため、`permission denied for table projects`（42501）が発生した。このCLIバージョンの既定では新規テーブルはData APIロール（`authenticated`/`anon`）へ自動公開されない（`supabase/config.toml`の`api.auto_expose_new_tables`参照）。

対応：
- `supabase/migrations/0002_grants.sql` を追加し、`authenticated`ロールへ`profiles`（select, update）・`projects`（select, insert, update, delete）・`schema public`のUSAGEを明示的に付与した。`0001_init.sql`は手編集せず、新規migrationで追加する方針（CLAUDE.md「DB migrationを手編集で壊さない」）に従った。
- `apps/web/test/supabase/migrations.test.ts` を追加。migration群を静的パースし、`create table public.X`されたテーブルすべてに`authenticated`へのGRANT（最低SELECT）が存在することを検証する。GRANTを一時的に空にして意図的に落ちることを確認済み（回帰検知の実効性を確認）。
- 実ブラウザ（Playwright）でのE2E検証により、Sprint 1完了条件（ログイン→project作成、他ユーザーからの分離、rename/delete、レスポンシブ一覧）を確認済み。

この静的テストが検知できるのは「GRANT漏れ」クラスのみ。RLSポリシー自体の論理誤り（USING句の条件間違いなど）は検知できないため、将来的にローカルSupabaseを使った実DB統合テスト（CI含む）の追加を推奨事項として残す。
