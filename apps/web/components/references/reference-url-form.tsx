"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { REFERENCE_FEATURES, registerUrlReferenceSchema, type RegisterUrlReferenceInput } from "@ai-video-studio/schemas";
import { registerUrlReference } from "@/lib/references/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const FEATURE_LABELS: Record<(typeof REFERENCE_FEATURES)[number], string> = {
  hook: "冒頭のフック",
  structure: "構成",
  tempo: "テンポ",
  captions: "テロップ",
  tone: "トーン",
  cut: "カット",
  cta: "CTA",
};

export function ReferenceUrlForm({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const [guidance, setGuidance] = useState<string | null>(null);

  const form = useForm<RegisterUrlReferenceInput>({
    resolver: zodResolver(registerUrlReferenceSchema),
    defaultValues: { url: "", featuresToReference: [] },
  });

  const mutation = useMutation({
    mutationFn: (input: RegisterUrlReferenceInput) => registerUrlReference(projectId, input),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["references", projectId] });
      setGuidance(result.guidance?.message ? `${result.guidance.message} ${result.guidance.action}` : null);
      form.reset({ url: "", featuresToReference: [] });
    },
  });

  const selected = form.watch("featuresToReference") ?? [];

  function toggleFeature(feature: (typeof REFERENCE_FEATURES)[number]) {
    const next = selected.includes(feature)
      ? selected.filter((f) => f !== feature)
      : [...selected, feature];
    form.setValue("featuresToReference", next);
  }

  return (
    <form
      onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
      className="flex flex-col gap-3"
      aria-label="参考URL登録フォーム"
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="reference-url">参考動画のURL（YouTube / TikTok）</Label>
        <Input
          id="reference-url"
          placeholder="https://www.youtube.com/watch?v=..."
          {...form.register("url")}
        />
        {form.formState.errors.url ? (
          <p className="text-sm text-destructive">{form.formState.errors.url.message}</p>
        ) : null}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label>参考にしたい特徴（任意）</Label>
        <div className="flex flex-wrap gap-2">
          {REFERENCE_FEATURES.map((feature) => (
            <Button
              key={feature}
              type="button"
              size="sm"
              variant={selected.includes(feature) ? "default" : "outline"}
              onClick={() => toggleFeature(feature)}
            >
              {FEATURE_LABELS[feature]}
            </Button>
          ))}
        </div>
      </div>

      {mutation.isError ? (
        <p role="alert" className="text-sm text-destructive">
          {(mutation.error as Error).message}
        </p>
      ) : null}
      {guidance ? (
        <p role="status" className="text-sm text-muted-foreground">
          {guidance}
        </p>
      ) : null}

      <Button type="submit" disabled={mutation.isPending}>
        {mutation.isPending ? "登録中..." : "URLを登録"}
      </Button>
    </form>
  );
}
