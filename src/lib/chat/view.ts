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
  /** 名前を出すか（同じ人が続くときは最初だけ。自分は常に false） */
  showName: boolean;
  /** 話す人が変わる所（前の吹き出しとの間を広げる） */
  gapBefore: boolean;
  /** 日付が変わる所の見出し（「今日」「12月9日」）。変わらなければ null */
  dayLabel: string | null;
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

function jstDay(iso: string) {
  const p: Record<string, string> = {};
  for (const part of jstParts.formatToParts(new Date(iso))) p[part.type] = part.value;
  const date = `${p.year}-${p.month.padStart(2, '0')}-${p.day.padStart(2, '0')}`;
  return { p, date };
}

function formatTime(iso: string, today: string): string {
  const { p, date } = jstDay(iso);
  const hm = `${p.hour}:${p.minute}`;
  return date === today ? hm : `${Number(p.month)}/${Number(p.day)} ${hm}`;
}

/** 日付の見出し。日本時間で今日なら「今日」、ほかは「M月D日」 */
export function dayLabel(iso: string, today: string): string {
  const { p, date } = jstDay(iso);
  return date === today ? '今日' : `${Number(p.month)}月${Number(p.day)}日`;
}

export function toChatItems(rows: ChatMessageRow[], meId: string, today: string): ChatItem[] {
  const sorted = [...rows].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
  let prev: ChatMessageRow | null = null;
  return sorted.map((r) => {
    const mine = r.sender_id !== null && r.sender_id === meId;
    const day = jstDay(r.created_at).date;
    const newDay = prev === null || jstDay(prev.created_at).date !== day;
    const sameSender = prev !== null && prev.sender_id === r.sender_id;
    const item: ChatItem = {
      id: r.id,
      mine,
      senderLabel: r.sender_id === null ? '退会したユーザー' : r.sender_name,
      isTeacher: r.sender_is_teacher,
      showName: !mine && (newDay || !sameSender),
      gapBefore: prev !== null && !sameSender,
      dayLabel: newDay ? dayLabel(r.created_at, today) : null,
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
    };
    prev = r;
    return item;
  });
}

/** 署名付き URL に download を付け、保存するときの名前を元のファイル名にする（別オリジンでは download 属性が効かない）。 */
export function withDownloadName(url: string, name: string): string {
  return `${url}${url.includes('?') ? '&' : '?'}download=${encodeURIComponent(name)}`;
}
