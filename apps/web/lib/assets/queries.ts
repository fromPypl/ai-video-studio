import type { SupabaseClient } from "@supabase/supabase-js";

type AnySupabaseClient = SupabaseClient;

export type AssetStatus = "pending_upload" | "validating" | "ready" | "rejected" | "quarantined";

export type Asset = {
  id: string;
  projectId: string;
  ownerUserId: string;
  storagePath: string;
  mimeType: string;
  sizeBytes: number | null;
  status: AssetStatus;
};

type AssetRow = {
  id: string;
  project_id: string;
  owner_user_id: string;
  storage_path: string;
  mime_type: string;
  size_bytes: number | null;
  status: AssetStatus;
};

const ASSET_COLUMNS = "id, project_id, owner_user_id, storage_path, mime_type, size_bytes, status";

function toAsset(row: AssetRow): Asset {
  return {
    id: row.id,
    projectId: row.project_id,
    ownerUserId: row.owner_user_id,
    storagePath: row.storage_path,
    mimeType: row.mime_type,
    sizeBytes: row.size_bytes,
    status: row.status,
  };
}

export async function createPendingUploadAsset(
  supabase: AnySupabaseClient,
  input: { projectId: string; ownerUserId: string; storagePath: string; mimeType: string; sizeBytes: number },
): Promise<Asset> {
  const { data, error } = await supabase
    .from("assets")
    .insert({
      project_id: input.projectId,
      owner_user_id: input.ownerUserId,
      source_type: "upload",
      storage_path: input.storagePath,
      mime_type: input.mimeType,
      size_bytes: input.sizeBytes,
      status: "pending_upload",
    })
    .select(ASSET_COLUMNS)
    .single();

  if (error) throw error;
  return toAsset(data as AssetRow);
}

// RLS scopes this to the caller's own assets (owner_user_id = auth.uid()),
// so an asset id belonging to another user simply comes back null — the
// caller must treat that the same as "not found", not "forbidden".
export async function getOwnedAsset(supabase: AnySupabaseClient, assetId: string): Promise<Asset | null> {
  const { data, error } = await supabase
    .from("assets")
    .select(ASSET_COLUMNS)
    .eq("id", assetId)
    .maybeSingle();

  if (error) throw error;
  return data ? toAsset(data as AssetRow) : null;
}

export async function updateAssetStatus(
  supabase: AnySupabaseClient,
  assetId: string,
  status: AssetStatus,
): Promise<void> {
  const { error } = await supabase.from("assets").update({ status }).eq("id", assetId);
  if (error) throw error;
}

export async function deleteAsset(supabase: AnySupabaseClient, assetId: string): Promise<void> {
  const { error } = await supabase.from("assets").delete().eq("id", assetId);
  if (error) throw error;
}
