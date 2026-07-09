import { NextResponse, type NextRequest } from "next/server";
import { analyzeRequestSchema } from "@ai-video-studio/schemas";
import { createClient } from "@/lib/supabase/server";
import { getProject } from "@/lib/projects/queries";
import { getReference, listReferences } from "@/lib/references/queries";
import { createStyleAnalysis } from "@/lib/revisions/queries";
import { createClaudeProvider } from "@/lib/ai/claude-provider";
import { LlmGenerationError } from "@/lib/ai/llm-provider";
import { runStyleAnalysis } from "@/lib/ai/pipeline/style-analysis";
import { apiError, notFound, unauthorized } from "@/lib/api/response";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, { params }: RouteContext) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return unauthorized();

  const project = await getProject(supabase, id);
  if (!project) return notFound();

  const body = await request.json().catch(() => ({}));
  const parsed = analyzeRequestSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "入力内容を確認してください");
  }

  const reference = parsed.data.referenceId
    ? await getReference(supabase, id, parsed.data.referenceId)
    : (await listReferences(supabase, id))[0];

  if (!reference) {
    return apiError(
      400,
      "REFERENCE_NOT_FOUND",
      "分析対象の参考情報が見つかりません",
      "先にURL登録・字幕貼付・動画アップロードのいずれかを行ってください。",
    );
  }

  let provider;
  try {
    provider = createClaudeProvider();
  } catch {
    return apiError(500, "AI_PROVIDER_UNAVAILABLE", "AI機能が利用できません（サーバー設定を確認してください）");
  }

  try {
    const analysis = await runStyleAnalysis(provider, reference);
    const saved = await createStyleAnalysis(supabase, reference.id, analysis);
    return NextResponse.json(
      { styleAnalysis: { id: saved.id, referenceId: reference.id, ...saved.analysis, createdAt: saved.createdAt } },
      { status: 201 },
    );
  } catch (err) {
    if (err instanceof LlmGenerationError) {
      return apiError(502, "ANALYSIS_FAILED", err.message);
    }
    throw err;
  }
}
