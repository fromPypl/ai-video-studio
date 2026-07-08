"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation } from "@tanstack/react-query";
import {
  PROJECT_ASPECT_RATIOS,
  PROJECT_DURATION_PRESETS_MS,
  PROJECT_PLATFORMS,
  createProjectSchema,
  targetDurationMsSchema,
} from "@ai-video-studio/schemas";
import { createProjectRequest } from "@/lib/projects/api-client";
import { PLATFORM_LABELS, formatDurationMs } from "@/lib/projects/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";

const wizardSchema = createProjectSchema
  .omit({ prohibitedTerms: true })
  .extend({ prohibitedTermsText: z.string().optional() });

type WizardValues = z.infer<typeof wizardSchema>;

const STEPS = [
  { id: "basics", title: "基本情報", fields: ["title", "platform", "aspectRatio"] as const },
  { id: "duration", title: "動画尺", fields: ["targetDurationMs"] as const },
  {
    id: "brief",
    title: "企画情報",
    fields: ["purpose", "audience", "topic", "cta", "brandTone", "prohibitedTermsText"] as const,
  },
] as const;

export function ProjectWizard() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [customDuration, setCustomDuration] = useState(false);

  const form = useForm<WizardValues>({
    resolver: zodResolver(wizardSchema),
    defaultValues: {
      title: "",
      platform: "youtube_shorts",
      aspectRatio: "9:16",
      targetDurationMs: 30_000,
      language: "ja",
      purpose: "",
      audience: "",
      topic: "",
      cta: "",
      brandTone: "",
      prohibitedTermsText: "",
    },
  });

  const mutation = useMutation({
    mutationFn: createProjectRequest,
    onSuccess: (project) => {
      router.push(`/projects/${project.id}`);
    },
  });

  const isLastStep = step === STEPS.length - 1;

  async function goNext() {
    const currentStep = STEPS[step];
    if (!currentStep) return;
    const valid = await form.trigger(currentStep.fields as unknown as (keyof WizardValues)[]);
    if (valid) setStep((s) => Math.min(s + 1, STEPS.length - 1));
  }

  function goBack() {
    setStep((s) => Math.max(s - 1, 0));
  }

  function onSubmit(values: WizardValues) {
    const prohibitedTerms = (values.prohibitedTermsText ?? "")
      .split(",")
      .map((term) => term.trim())
      .filter(Boolean);

    mutation.mutate({
      title: values.title,
      platform: values.platform,
      aspectRatio: values.aspectRatio,
      targetDurationMs: values.targetDurationMs,
      language: values.language,
      purpose: values.purpose,
      audience: values.audience,
      topic: values.topic,
      cta: values.cta || undefined,
      brandTone: values.brandTone || undefined,
      prohibitedTerms,
    });
  }

  const errors = form.formState.errors;

  return (
    <form
      onSubmit={form.handleSubmit(onSubmit)}
      className="flex flex-col gap-6"
      aria-label="project作成ウィザード"
    >
      <ol className="flex gap-4 text-sm">
        {STEPS.map((s, index) => (
          <li
            key={s.id}
            className={index === step ? "font-semibold" : "text-muted-foreground"}
            aria-current={index === step ? "step" : undefined}
          >
            {index + 1}. {s.title}
          </li>
        ))}
      </ol>

      {step === 0 ? (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="title">project名</Label>
            <Input id="title" {...form.register("title")} />
            {errors.title ? (
              <p className="text-sm text-destructive">{errors.title.message}</p>
            ) : null}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="platform">媒体</Label>
            <Select id="platform" {...form.register("platform")}>
              {PROJECT_PLATFORMS.map((platform) => (
                <option key={platform} value={platform}>
                  {PLATFORM_LABELS[platform]}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="aspectRatio">比率</Label>
            <Select id="aspectRatio" {...form.register("aspectRatio")}>
              {PROJECT_ASPECT_RATIOS.map((ratio) => (
                <option key={ratio} value={ratio}>
                  {ratio}
                </option>
              ))}
            </Select>
          </div>
        </div>
      ) : null}

      {step === 1 ? (
        <div className="flex flex-col gap-4">
          <Label>動画尺</Label>
          <div className="flex flex-wrap gap-2">
            {PROJECT_DURATION_PRESETS_MS.map((preset) => (
              <Button
                key={preset}
                type="button"
                variant={
                  !customDuration && form.watch("targetDurationMs") === preset
                    ? "default"
                    : "outline"
                }
                size="sm"
                onClick={() => {
                  setCustomDuration(false);
                  form.setValue("targetDurationMs", preset, { shouldValidate: true });
                }}
              >
                {formatDurationMs(preset)}
              </Button>
            ))}
            <Button
              type="button"
              variant={customDuration ? "default" : "outline"}
              size="sm"
              onClick={() => setCustomDuration(true)}
            >
              カスタム
            </Button>
          </div>
          {customDuration ? (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="customDuration">カスタム尺（秒）</Label>
              <Input
                id="customDuration"
                type="number"
                min={1}
                max={600}
                onChange={(e) => {
                  const seconds = Number(e.target.value);
                  const parsed = targetDurationMsSchema.safeParse(seconds * 1000);
                  form.setValue("targetDurationMs", parsed.success ? parsed.data : seconds * 1000, {
                    shouldValidate: true,
                  });
                }}
              />
            </div>
          ) : null}
          {errors.targetDurationMs ? (
            <p className="text-sm text-destructive">{errors.targetDurationMs.message}</p>
          ) : null}
        </div>
      ) : null}

      {step === 2 ? (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="purpose">動画の目的</Label>
            <Textarea id="purpose" {...form.register("purpose")} />
            {errors.purpose ? (
              <p className="text-sm text-destructive">{errors.purpose.message}</p>
            ) : null}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="audience">対象者</Label>
            <Input id="audience" {...form.register("audience")} />
            {errors.audience ? (
              <p className="text-sm text-destructive">{errors.audience.message}</p>
            ) : null}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="topic">テーマ</Label>
            <Input id="topic" {...form.register("topic")} />
            {errors.topic ? (
              <p className="text-sm text-destructive">{errors.topic.message}</p>
            ) : null}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="cta">CTA（任意）</Label>
            <Input id="cta" {...form.register("cta")} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="brandTone">ブランドトーン（任意）</Label>
            <Input id="brandTone" {...form.register("brandTone")} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="prohibitedTermsText">NG表現（カンマ区切り、任意）</Label>
            <Input id="prohibitedTermsText" {...form.register("prohibitedTermsText")} />
          </div>
        </div>
      ) : null}

      {mutation.isError ? (
        <p role="alert" className="text-sm text-destructive">
          {(mutation.error as Error).message}
        </p>
      ) : null}

      <div className="flex justify-between">
        <Button type="button" variant="outline" onClick={goBack} disabled={step === 0}>
          戻る
        </Button>
        {isLastStep ? (
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? "作成中..." : "作成する"}
          </Button>
        ) : (
          <Button type="button" onClick={goNext}>
            次へ
          </Button>
        )}
      </div>
    </form>
  );
}
