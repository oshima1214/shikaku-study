import 'server-only';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { pickFilesToDelete, STORAGE_LIMIT_BYTES } from './cleanup';

const REMOVE_BATCH = 100;

/** 容量が上限の90%を超えていたら、古い添付から消して 80% まで減らす。service role。 */
export async function runStorageCleanup(): Promise<{ deleted: number }> {
  const admin = createAdminSupabase();
  const { data, error } = await admin.rpc('chat_storage_files');
  if (error) throw new Error(error.message);

  const targets = pickFilesToDelete(
    (data ?? []).map((r) => ({ path: r.path, size: Number(r.size), created_at: r.created_at })),
    STORAGE_LIMIT_BYTES,
  );
  const removed: string[] = [];
  for (let i = 0; i < targets.length; i += REMOVE_BATCH) {
    const batch = targets.slice(i, i + REMOVE_BATCH);
    const { error: rmError } = await admin.storage.from('chat-files').remove(batch);
    if (rmError) break;
    removed.push(...batch);
  }
  if (removed.length > 0) {
    const { error: markError } = await admin.rpc('mark_attachments_deleted', { p_paths: removed });
    if (markError) throw new Error(markError.message);
  }
  return { deleted: removed.length };
}
