import { NextResponse, type NextRequest } from "next/server";
import { generateRevisionRequestSchema } from "@ai-video-studio/schemas";
import { createClient } from "@/lib/supabase/server";
import { getProject } from "@/lib/projects/queries";
import { getReference, listReferences } from "@/lib/references/queries";
import { createRevision, getLatestStyleAnalysisForReference, getNextRevisionNumber } from "@/lib/revisions/queries";
import { createClaudeProvider } from "@/lib/ai/claude-provider";
import { LlmGenerationError } from "@/lib/ai/llm-provider";
import { runCreativeAndOutline } from "@/lib/ai/pipeline/creative-and-outline";
import { runScriptAndStoryboard } from "@/lib/ai/pipeline/script-and-storyboard";
import { SimilarityGuardError } from "@/lib/ai/similarity-guard";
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
  const parsed = generateRevisionRequestSchema.safeParse(body);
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
      "参考情報が見つかりません",
      "先にURL登録・字幕貼付・動画アップロードのいずれかを行ってください。",
    );
  }

  const styleAnalysisRecord = await getLatestStyleAnalysisForReference(supabase, reference.id);
  if (!styleAnalysisRecord) {
    return apiError(
      400,
      "STYLE_ANALYSIS_REQUIRED",
      "この参考情報はまだスタイル分析されていません",
      "先に /analyze でスタイル分析を実行してください。",
    );
  }

  let provider;
  try {
    provider = createClaudeProvider();
  } catch {
    return apiError(500, "AI_PROVIDER_UNAVAILABLE", "AI機能が利用できません（サーバー設定を確認してください）");
  }

  try {
    const { creativeBrief, outline } = await runCreativeAndOutline(
      provider,
      styleAnalysisRecord.analysis,
      project,
    );

    const { script, storyboard, timedScenes } = await runScriptAndStoryboard(
      provider,
      creativeBrief,
      outline,
      project,
      reference.transcriptText,
    );

    const mergedScenes = storyboard.scenes.map((scene, index) => ({
      sceneIndex: timedScenes[index]!.sceneIndex,
      startMs: timedScenes[index]!.startMs,
      endMs: timedScenes[index]!.endMs,
      narration: scene.narration,
      visualInstruction: scene.visualInstruction,
      overlayText: scene.overlayText,
      transition: scene.transition,
      assetRequirements: scene.assetRequirements,
    }));

    const revisionNumber = await getNextRevisionNumber(supabase, id);

    const revision = await createRevision(supabase, {
      projectId: id,
      parentRevisionId: project.currentRevisionId,
      revisionNumber,
      creativeBrief,
      outline,
      script,
      storyboard,
      targetDurationMs: project.targetDurationMs,
      estimatedDurationMs: project.targetDurationMs, // guaranteed exact by normalizeSceneTimings
      scenes: mergedScenes,
    });

    return NextResponse.json({ revision }, { status: 201 });
  } catch (err) {
    if (err instanceof SimilarityGuardError) {
      return apiError(
        422,
        "SIMILARITY_GUARD_TRIGGERED",
        err.message,
        "参考動画の固有表現を避け、抽象的な構成のみを参考にするよう調整してから再度お試しください。",
      );
    }
    if (err instanceof LlmGenerationError) {
      return apiError(502, "GENERATION_FAILED", err.message);
    }
    throw err;
  }
}
