"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Project } from "@ai-video-studio/schemas";
import {
  deleteProjectRequest,
  fetchProjects,
  updateProjectRequest,
} from "@/lib/projects/api-client";
import { Button } from "@/components/ui/button";
import { ProjectCard } from "@/components/projects/project-card";

export function ProjectList({ initialProjects }: { initialProjects: Project[] }) {
  const queryClient = useQueryClient();
  const projectsQuery = useQuery({
    queryKey: ["projects"],
    queryFn: fetchProjects,
    initialData: initialProjects,
  });

  const renameMutation = useMutation({
    mutationFn: ({ id, title }: { id: string; title: string }) =>
      updateProjectRequest(id, { title }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["projects"] }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteProjectRequest(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["projects"] }),
  });

  const projects = projectsQuery.data ?? [];

  if (projectsQuery.isError) {
    return (
      <p role="alert" className="text-sm text-destructive">
        projectの取得に失敗しました。再読み込みしてください。
      </p>
    );
  }

  if (projects.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-lg border border-dashed border-border p-12 text-center">
        <p className="text-muted-foreground">まだprojectがありません</p>
        <Button asChild>
          <Link href="/projects/new">新しいprojectを作成</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {projects.map((project) => (
        <ProjectCard
          key={project.id}
          project={project}
          isMutating={renameMutation.isPending || deleteMutation.isPending}
          onRename={(title) => renameMutation.mutate({ id: project.id, title })}
          onDelete={() => {
            if (window.confirm(`「${project.title}」を削除しますか？`)) {
              deleteMutation.mutate(project.id);
            }
          }}
        />
      ))}
    </div>
  );
}
