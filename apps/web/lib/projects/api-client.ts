import type { CreateProjectInput, Project, UpdateProjectInput } from "@ai-video-studio/schemas";

type ApiErrorBody = {
  error: { code: string; message: string; action?: string; requestId: string };
};

async function parseOrThrow<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as ApiErrorBody | null;
    throw new Error(body?.error.message ?? `リクエストに失敗しました (${response.status})`);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export async function fetchProjects(): Promise<Project[]> {
  const res = await fetch("/api/projects");
  const { projects } = await parseOrThrow<{ projects: Project[] }>(res);
  return projects;
}

export async function createProjectRequest(input: CreateProjectInput): Promise<Project> {
  const res = await fetch("/api/projects", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const { project } = await parseOrThrow<{ project: Project }>(res);
  return project;
}

export async function updateProjectRequest(
  id: string,
  input: UpdateProjectInput,
): Promise<Project> {
  const res = await fetch(`/api/projects/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const { project } = await parseOrThrow<{ project: Project }>(res);
  return project;
}

export async function deleteProjectRequest(id: string): Promise<void> {
  const res = await fetch(`/api/projects/${id}`, { method: "DELETE" });
  await parseOrThrow<void>(res);
}
