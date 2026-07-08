"use client";

import { useState } from "react";
import Link from "next/link";
import type { Project } from "@ai-video-studio/schemas";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  PLATFORM_LABELS,
  STATUS_LABELS,
  formatDateTime,
  formatDurationMs,
} from "@/lib/projects/format";

type ProjectCardProps = {
  project: Project;
  onRename: (title: string) => void;
  onDelete: () => void;
  isMutating?: boolean;
};

export function ProjectCard({ project, onRename, onDelete, isMutating }: ProjectCardProps) {
  const [isRenaming, setIsRenaming] = useState(false);
  const [title, setTitle] = useState(project.title);

  function submitRename() {
    const trimmed = title.trim();
    if (trimmed && trimmed !== project.title) {
      onRename(trimmed);
    }
    setIsRenaming(false);
  }

  return (
    <Card>
      <CardHeader>
        {isRenaming ? (
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={submitRename}
            onKeyDown={(e) => {
              if (e.key === "Enter") submitRename();
              if (e.key === "Escape") {
                setTitle(project.title);
                setIsRenaming(false);
              }
            }}
            autoFocus
            aria-label="project名"
          />
        ) : (
          <CardTitle>
            <Link href={`/projects/${project.id}`} className="hover:underline">
              {project.title}
            </Link>
          </CardTitle>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-1 text-sm text-muted-foreground">
        <span>
          {PLATFORM_LABELS[project.platform]} / {project.aspectRatio} /{" "}
          {formatDurationMs(project.targetDurationMs)}
        </span>
        <span>状態: {STATUS_LABELS[project.status]}</span>
        <span>更新: {formatDateTime(project.updatedAt)}</span>
      </CardContent>
      <CardFooter className="gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setIsRenaming(true)}
          disabled={isMutating}
        >
          名称変更
        </Button>
        <Button variant="destructive" size="sm" onClick={onDelete} disabled={isMutating}>
          削除
        </Button>
      </CardFooter>
    </Card>
  );
}
