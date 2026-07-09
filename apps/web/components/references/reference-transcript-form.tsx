"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { registerTranscriptReference } from "@/lib/references/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RightsAttestationCheckboxes } from "@/components/references/rights-attestation-checkboxes";

export function ReferenceTranscriptForm({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const [text, setText] = useState("");
  const [sourceLabel, setSourceLabel] = useState("");
  const [rightsChecked, setRightsChecked] = useState(false);

  const mutation = useMutation({
    mutationFn: () => {
      if (!rightsChecked) {
        // Defensive — the submit button is disabled in this state, but a
        // programmatic form submit shouldn't be able to bypass it either.
        throw new Error("権利確認のチェックが必要です");
      }
      return registerTranscriptReference(projectId, {
        text,
        sourceLabel: sourceLabel || undefined,
        rightsAttested: true,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["references", projectId] });
      setText("");
      setSourceLabel("");
    },
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        mutation.mutate();
      }}
      className="flex flex-col gap-3"
      aria-label="字幕・文字起こし登録フォーム"
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="transcript-text">字幕・文字起こし</Label>
        <Textarea
          id="transcript-text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={6}
          required
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="transcript-source">出典メモ（任意）</Label>
        <Input
          id="transcript-source"
          value={sourceLabel}
          onChange={(e) => setSourceLabel(e.target.value)}
          placeholder="例: 自分でメモした字幕"
        />
      </div>

      <RightsAttestationCheckboxes onAllCheckedChange={setRightsChecked} />

      {mutation.isError ? (
        <p role="alert" className="text-sm text-destructive">
          {(mutation.error as Error).message}
        </p>
      ) : null}

      <Button type="submit" disabled={!rightsChecked || !text.trim() || mutation.isPending}>
        {mutation.isPending ? "登録中..." : "文字起こしを登録"}
      </Button>
    </form>
  );
}
