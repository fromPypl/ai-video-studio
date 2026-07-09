import type {
  Reference,
  RegisterUrlReferenceInput,
  TranscriptReferenceInput,
  UploadCompleteInput,
  UploadInitInput,
} from "@ai-video-studio/schemas";
import { createClient } from "@/lib/supabase/client";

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

export async function fetchReferences(projectId: string): Promise<Reference[]> {
  const res = await fetch(`/api/projects/${projectId}/references`);
  const { references } = await parseOrThrow<{ references: Reference[] }>(res);
  return references;
}

export type UrlReferenceResult = {
  reference: Reference;
  guidance: { code: string; message: string; action: string } | null;
};

export async function registerUrlReference(
  projectId: string,
  input: RegisterUrlReferenceInput,
): Promise<UrlReferenceResult> {
  const res = await fetch(`/api/projects/${projectId}/references/url`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  return parseOrThrow<UrlReferenceResult>(res);
}

export async function registerTranscriptReference(
  projectId: string,
  input: TranscriptReferenceInput,
): Promise<Reference> {
  const res = await fetch(`/api/projects/${projectId}/references/transcript`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const { reference } = await parseOrThrow<{ reference: Reference }>(res);
  return reference;
}

// Two-step upload: our server only ever issues a signed URL and validates
// after the fact — the file bytes go straight from the browser to Storage,
// never through our Next.js server (see ARCHITECTURE.md's upload flow).
export async function uploadVideoReference(
  projectId: string,
  file: File,
  rightsAttested: true,
  onProgress?: (fraction: number) => void,
): Promise<Reference> {
  const initInput: UploadInitInput = {
    fileName: file.name,
    mimeType: file.type as UploadInitInput["mimeType"],
    sizeBytes: file.size,
  };

  const initRes = await fetch(`/api/projects/${projectId}/references/upload/init`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(initInput),
  });
  const { fileId, path, token } = await parseOrThrow<{ fileId: string; path: string; token: string }>(
    initRes,
  );

  const supabase = createClient();
  const { error: uploadError } = await supabase.storage.from("uploads").uploadToSignedUrl(path, token, file);
  if (uploadError) {
    throw new Error(`アップロードに失敗しました: ${uploadError.message}`);
  }
  onProgress?.(1);

  const completeInput: UploadCompleteInput = { fileId, rightsAttested };
  const completeRes = await fetch(`/api/projects/${projectId}/references/upload/complete`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(completeInput),
  });
  const { reference } = await parseOrThrow<{ reference: Reference }>(completeRes);
  return reference;
}
