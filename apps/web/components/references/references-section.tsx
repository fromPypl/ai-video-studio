"use client";

import type { Reference } from "@ai-video-studio/schemas";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ReferenceUrlForm } from "@/components/references/reference-url-form";
import { ReferenceTranscriptForm } from "@/components/references/reference-transcript-form";
import { ReferenceUploadForm } from "@/components/references/reference-upload-form";
import { ReferenceList } from "@/components/references/reference-list";

export function ReferencesSection({
  projectId,
  initialReferences,
}: {
  projectId: string;
  initialReferences: Reference[];
}) {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-lg font-semibold">参考情報を登録</h2>
        <p className="text-sm text-muted-foreground">
          動画ファイルの無断取得は行いません。URLからは公開メタデータのみ取得します。
          十分な情報が得られない場合は、字幕の貼り付けまたは権利を持つ動画のアップロードをご利用ください。
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>URLで登録</CardTitle>
          </CardHeader>
          <CardContent>
            <ReferenceUrlForm projectId={projectId} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>字幕を貼り付け</CardTitle>
          </CardHeader>
          <CardContent>
            <ReferenceTranscriptForm projectId={projectId} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>動画をアップロード</CardTitle>
          </CardHeader>
          <CardContent>
            <ReferenceUploadForm projectId={projectId} />
          </CardContent>
        </Card>
      </div>

      <div>
        <h3 className="mb-2 text-base font-semibold">登録済みの参考情報</h3>
        <ReferenceList projectId={projectId} initialReferences={initialReferences} />
      </div>
    </div>
  );
}
