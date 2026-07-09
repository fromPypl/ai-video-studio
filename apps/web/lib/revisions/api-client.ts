import type { Revision, StyleAnalysis } from "@ai-video-studio/schemas";

type ApiErrorBody = {
  error: { code: string; message: string; action?: string; requestId: string };
};

async function parseOrThrow<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as ApiErrorBody | null;
    throw new Error(body?.error.message ?? `リクエストに失敗しました (${response.status})`);
  }
  return response.json() as Promise<T>;
}

export type StyleAnalysisResult = StyleAnalysis & {
  id: string;
  referenceId: string;
  createdAt: string;
};

export async function runStyleAnalysis(projectId: string): Promise<StyleAnalysisResult> {
  const res = await fetch(`/api/projects/${projectId}/analyze`, { method: "POST" });
  const { styleAnalysis } = await parseOrThrow<{ styleAnalysis: StyleAnalysisResult }>(res);
  return styleAnalysis;
}

export async function generateRevision(projectId: string): Promise<Revision> {
  const res = await fetch(`/api/projects/${projectId}/revisions/generate`, { method: "POST" });
  const { revision } = await parseOrThrow<{ revision: Revision }>(res);
  return revision;
}

export async function fetchRevisions(projectId: string): Promise<Revision[]> {
  const res = await fetch(`/api/projects/${projectId}/revisions`);
  const { revisions } = await parseOrThrow<{ revisions: Revision[] }>(res);
  return revisions;
}
