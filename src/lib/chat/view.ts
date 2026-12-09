import { formatFileSize } from './validation';

export type ChatMessageRow = {
  id: string;
  class_id: string;
  sender_id: string | null;
  sender_name: string;
  sender_is_teacher: boolean;
  body: string | null;
  attachment_path: string | null;
  attachment_name: string | null;
  attachment_size: number | null;
  attachment_type: string | null;
  attachment_deleted_at: string | null;
  created_at: string;
};

export type ChatItem = {
  id: string;
  mine: boolean;
  senderLabel: string;
  isTeacher: boolean;
  time: string;
  body: string | null;
  attachment: null | {
    kind: 'image' | 'file' | 'deleted';
    path: string;
    name: string;
    sizeLabel: string;
  };
};

const jstParts = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Tokyo',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function formatTime(iso: string, today: string): string {
  const p: Record<string, string> = {};
  for (const part of jstParts.formatToParts(new Date(iso))) p[part.type] = part.value;
  const date = `${p.year}-${p.month.padStart(2, '0')}-${p.day.padStart(2, '0')}`;
  const hm = `${p.hour}:${p.minute}`;
  return date === today ? hm : `${Number(p.month)}/${Number(p.day)} ${hm}`;
}

export function toChatItems(rows: ChatMessageRow[], meId: string, today: string): ChatItem[] {
  return [...rows]
    .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at))
    .map((r) => ({
      id: r.id,
      mine: r.sender_id !== null && r.sender_id === meId,
      senderLabel: r.sender_id === null ? '退会したユーザー' : r.sender_name,
      isTeacher: r.sender_is_teacher,
      time: formatTime(r.created_at, today),
      body: r.body,
      attachment:
        r.attachment_path === null
          ? null
          : {
              kind: r.attachment_deleted_at
                ? 'deleted'
                : r.attachment_type?.startsWith('image/')
                  ? 'image'
                  : 'file',
              path: r.attachment_path,
              name: r.attachment_name ?? '',
              sizeLabel: formatFileSize(r.attachment_size ?? 0),
            },
    }));
}

/** 署名付き URL に download を付け、保存するときの名前を元のファイル名にする（別オリジンでは download 属性が効かない）。 */
export function withDownloadName(url: string, name: string): string {
  return `${url}${url.includes('?') ? '&' : '?'}download=${encodeURIComponent(name)}`;
}
