import type { SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";

type AnySupabaseClient = SupabaseClient;

export const UPLOADS_BUCKET = "uploads";

// Random key under the uploading user's own folder — required for the
// storage.objects RLS policies (0004_storage_uploads_policies.sql), which
// scope access by the first path segment matching auth.uid(). "Random
// storage key" is also an explicit requirement in SECURITY_AND_RIGHTS.md.
export function buildUploadStoragePath(userId: string, fileName: string): string {
  const ext = fileName.includes(".") ? fileName.split(".").pop() : undefined;
  const safeExt = ext && /^[a-zA-Z0-9]{1,10}$/.test(ext) ? `.${ext.toLowerCase()}` : "";
  return `${userId}/${randomUUID()}${safeExt}`;
}

export async function createSignedUploadUrl(supabase: AnySupabaseClient, path: string) {
  const { data, error } = await supabase.storage.from(UPLOADS_BUCKET).createSignedUploadUrl(path);
  if (error) throw error;
  return data;
}

// Reads only the first `byteCount` bytes of an already-uploaded object via
// a short-lived signed URL + Range request, so mime-sniffing (AT-11) never
// has to pull a whole (up to 500MB) file through the server just to read a
// handful of magic-number bytes. This is a request to OUR OWN storage
// bucket with a server-generated path, not a user-supplied URL, so it is
// intentionally outside safe-fetch.ts's SSRF allowlist (that guard exists
// for external, user-controlled URLs only).
export async function readObjectPrefix(
  supabase: AnySupabaseClient,
  path: string,
  byteCount: number,
): Promise<Buffer> {
  const { data, error } = await supabase.storage.from(UPLOADS_BUCKET).createSignedUrl(path, 60);
  if (error) throw error;

  const response = await fetch(data.signedUrl, {
    headers: { Range: `bytes=0-${byteCount - 1}` },
  });
  if (!response.ok) {
    throw new Error(`failed to read uploaded object (status ${response.status})`);
  }
  const arrayBuffer = await response.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

export async function removeUploadedObject(supabase: AnySupabaseClient, path: string): Promise<void> {
  const { error } = await supabase.storage.from(UPLOADS_BUCKET).remove([path]);
  if (error) throw error;
}
