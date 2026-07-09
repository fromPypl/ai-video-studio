"use client";

import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ALLOWED_UPLOAD_MIME_TYPES } from "@ai-video-studio/schemas";
import { uploadVideoReference } from "@/lib/references/api-client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RightsAttestationCheckboxes } from "@/components/references/rights-attestation-checkboxes";

export function ReferenceUploadForm({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [rightsChecked, setRightsChecked] = useState(false);

  const mutation = useMutation({
    mutationFn: () => {
      if (!file) throw new Error("ファイルを選択してください");
      if (!rightsChecked) throw new Error("権利確認のチェックが必要です");
      return uploadVideoReference(projectId, file, true);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["references", projectId] });
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    },
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        mutation.mutate();
      }}
      className="flex flex-col gap-3"
      aria-label="動画アップロードフォーム"
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="upload-file">権利を持つ動画ファイル（mp4 / mov / webm）</Label>
        <input
          id="upload-file"
          ref={fileInputRef}
          type="file"
          accept={ALLOWED_UPLOAD_MIME_TYPES.join(",")}
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="text-sm"
        />
      </div>

      <RightsAttestationCheckboxes onAllCheckedChange={setRightsChecked} />

      {mutation.isError ? (
        <p role="alert" className="text-sm text-destructive">
          {(mutation.error as Error).message}
        </p>
      ) : null}

      <Button type="submit" disabled={!file || !rightsChecked || mutation.isPending}>
        {mutation.isPending ? "アップロード中..." : "アップロード"}
      </Button>
    </form>
  );
}
