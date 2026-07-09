import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getProject } from "@/lib/projects/queries";
import { listReferences } from "@/lib/references/queries";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  PLATFORM_LABELS,
  STATUS_LABELS,
  formatDurationMs,
} from "@/lib/projects/format";
import { ReferencesSection } from "@/components/references/references-section";
import { StyleAnalysisPanel } from "@/components/revisions/style-analysis-panel";
import { RevisionPanel } from "@/components/revisions/revision-panel";

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const project = await getProject(supabase, id);

  if (!project) {
    notFound();
  }

  const references = await listReferences(supabase, id);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">{project.title}</h1>
      <Card>
        <CardHeader>
          <CardTitle>動画設定</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
          <div>媒体: {PLATFORM_LABELS[project.platform]}</div>
          <div>比率: {project.aspectRatio}</div>
          <div>尺: {formatDurationMs(project.targetDurationMs)}</div>
          <div>状態: {STATUS_LABELS[project.status]}</div>
          <div>目的: {project.purpose}</div>
          <div>対象者: {project.audience}</div>
          <div>テーマ: {project.topic}</div>
          {project.cta ? <div>CTA: {project.cta}</div> : null}
          {project.brandTone ? <div>トーン: {project.brandTone}</div> : null}
        </CardContent>
      </Card>
      <ReferencesSection projectId={project.id} initialReferences={references} />

      <StyleAnalysisPanel projectId={project.id} />
      <RevisionPanel projectId={project.id} />

      <p className="text-sm text-muted-foreground">
        レンダリングは次のSprintで実装予定です。
      </p>
    </div>
  );
}
