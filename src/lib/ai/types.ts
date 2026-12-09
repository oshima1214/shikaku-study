import type { Database } from '@/lib/supabase/types';

export type AiMessageRow = Database['public']['Tables']['ai_messages']['Row'];
