"use client";

import { useQuery } from "@tanstack/react-query";
import type { Reference } from "@ai-video-studio/schemas";
import { fetchReferences } from "@/lib/references/api-client";
import { REFERENCE_STATUS_LABELS, REFERENCE_TYPE_LABELS } from "@/lib/references/format";
import { Card, CardContent } from "@/components/ui/card";

export function ReferenceList({
  projectId,
  initialReferences,
}: {
  projectId: string;
  initialReferences: Reference[];
}) {
  const query = useQuery({
    queryKey: ["references", projectId],
    queryFn: () => fetchReferences(projectId),
    initialData: initialReferences,
  });

  const references = query.data ?? [];

  if (references.length === 0) {
    return <p className="text-sm text-muted-foreground">まだ参考情報が登録されていません。</p>;
  }

  return (
    <div className="flex flex-col gap-2">
      {references.map((reference) => (
        <Card key={reference.id}>
          <CardContent className="flex flex-col gap-1 p-4 text-sm">
            <div className="flex items-center justify-between">
              <span className="font-medium">{REFERENCE_TYPE_LABELS[reference.type]}</span>
              <span className="text-muted-foreground">
                {REFERENCE_STATUS_LABELS[reference.analysisStatus]}
              </span>
            </div>
            {reference.canonicalUrl ? (
              <a
                href={reference.canonicalUrl}
                target="_blank"
                rel="noreferrer"
                className="truncate text-muted-foreground underline"
              >
                {reference.canonicalUrl}
              </a>
            ) : null}
            {reference.transcriptText ? (
              <p className="line-clamp-2 text-muted-foreground">{reference.transcriptText}</p>
            ) : null}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
