"use client";

import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import type { Revision } from "@ai-video-studio/schemas";
import { fetchRevisions, generateRevision } from "@/lib/revisions/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

function formatMs(ms: number): string {
  const totalSeconds = ms / 1000;
  return `${totalSeconds.toFixed(1)}s`;
}

export function RevisionPanel({ projectId }: { projectId: string }) {
  const [latestRevision, setLatestRevision] = useState<Revision | null>(null);

  const revisionsQuery = useQuery({
    queryKey: ["revisions", projectId],
    queryFn: () => fetchRevisions(projectId),
  });

  const mutation = useMutation({
    mutationFn: () => generateRevision(projectId),
    onSuccess: (revision) => setLatestRevision(revision),
  });

  const revision = latestRevision ?? revisionsQuery.data?.[0] ?? null;
  const durationSumMs =
    revision && revision.scenes.length > 0
      ? revision.scenes[revision.scenes.length - 1]!.endMs - revision.scenes[0]!.startMs
      : null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>台本・ストーリーボード</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">
          スタイル分析の結果と動画設定から、企画・構成・台本・ストーリーボードを生成します（先にスタイル分析が必要です）。
        </p>
        <Button onClick={() => mutation.mutate()} disabled={mutation.isPending} className="w-fit">
          {mutation.isPending ? "生成中..." : "台本・ストーリーボードを生成"}
        </Button>

        {mutation.isError ? (
          <p role="alert" className="text-sm text-destructive">
            {(mutation.error as Error).message}
          </p>
        ) : null}

        {revision ? (
          <div className="flex flex-col gap-3">
            {revision.creativeBrief ? (
              <div className="rounded-md border border-border p-4 text-sm">
                <p className="font-medium">コアメッセージ</p>
                <p>{revision.creativeBrief.coreMessage}</p>
              </div>
            ) : null}

            <div className="text-sm text-muted-foreground">
              目標尺: {formatMs(revision.targetDurationMs)} / 実測尺（テキスト上の合計）:{" "}
              {durationSumMs !== null ? formatMs(durationSumMs) : "-"}
            </div>

            <div className="flex flex-col gap-2">
              {revision.scenes.map((scene) => (
                <div key={scene.id} className="rounded-md border border-border p-3 text-sm">
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span>
                      scene {scene.sceneIndex + 1}: {formatMs(scene.startMs)} - {formatMs(scene.endMs)}
                    </span>
                  </div>
                  <p className="mt-1">{scene.narration}</p>
                  <p className="mt-1 text-muted-foreground">画面: {scene.visualInstruction}</p>
                  {scene.overlayText ? <p className="text-muted-foreground">テロップ: {scene.overlayText}</p> : null}
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
