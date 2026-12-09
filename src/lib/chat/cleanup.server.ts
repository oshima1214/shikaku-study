import 'server-only';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { pickFilesToDelete, STORAGE_LIMIT_BYTES } from './cleanup';

const REMOVE_BATCH = 100;
const PAGE_SIZE = 1000;

/** 容量が上限の90%を超えていたら、古い添付から消して 80% まで減らす。service role。 */
export async function runStorageCleanup(): Promise<{ deleted: number }> {
  const admin = createAdminSupabase();

  // PostgREST は1回に返す行数に上限があるので、短いページが返るまで読む
  const files: { path: string; size: number; created_at: string }[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await admin
      .rpc('chat_storage_files')
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw new Error(error.message);
    const rows = data ?? [];
    for (const r of rows) {
      files.push({ path: r.path, size: Number(r.size), created_at: r.created_at });
    }
    if (rows.length < PAGE_SIZE) break;
  }

  const targets = pickFilesToDelete(files, STORAGE_LIMIT_BYTES);
  let deleted = 0;
  for (let i = 0; i < targets.length; i += REMOVE_BATCH) {
    const batch = targets.slice(i, i + REMOVE_BATCH);
    const { error: rmError } = await admin.storage.from('chat-files').remove(batch);
    if (rmError) {
      throw new Error(`容量の掃除に失敗しました（削除 ${deleted} 件の後）: ${rmError.message}`);
    }
    const { error: markError } = await admin.rpc('mark_attachments_deleted', { p_paths: batch });
    deleted += batch.length;
    if (markError) {
      throw new Error(
        `容量の掃除の記録に失敗しました（ファイル削除 ${deleted} 件の後）: ${markError.message}`,
      );
    }
  }
  return { deleted };
}
