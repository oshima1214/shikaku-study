export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_BODY_LENGTH = 2000;

const BLOCKED_EXTENSIONS = new Set([
  'exe', 'bat', 'cmd', 'com', 'msi', 'scr', 'sh', 'ps1', 'vbs', 'js', 'jar', 'apk', 'app', 'dmg',
]);

/** NFKC・前後の空白・末尾のドットと空白を取り除いた名前（Windows は末尾のドットと空白を無視する）。 */
function normalizeName(fileName: string): string {
  let name = fileName.normalize('NFKC').trim();
  while (/[.\s]$/.test(name)) name = name.slice(0, -1);
  return name;
}

function extensionOf(fileName: string): string | null {
  const name = normalizeName(fileName);
  const i = name.lastIndexOf('.');
  if (i < 0) return null;
  return name.slice(i + 1).toLowerCase();
}

export function validateChatBody(
  body: string,
  hasAttachment: boolean,
): { ok: true; value: string | null } | { ok: false; error: string } {
  const trimmed = body.trim();
  if (trimmed === '') {
    return hasAttachment
      ? { ok: true, value: null }
      : { ok: false, error: 'メッセージを入れてください' };
  }
  if (trimmed.length > MAX_BODY_LENGTH) {
    return { ok: false, error: `メッセージは${MAX_BODY_LENGTH}文字までです` };
  }
  return { ok: true, value: trimmed };
}

export function checkFile(file: {
  name: string;
  size: number;
  type: string;
}): { ok: true } | { ok: false; error: string } {
  if (file.size > MAX_FILE_BYTES) return { ok: false, error: 'ファイルは10MBまでです' };
  const ext = extensionOf(file.name);
  if (ext !== null && BLOCKED_EXTENSIONS.has(ext)) {
    return { ok: false, error: 'このファイルは送れません' };
  }
  return { ok: true };
}

/** `${classId}/${id}${ext}`。ext は英数字1〜10文字のときだけ付ける（小文字）。 */
export function buildAttachmentPath(classId: string, fileName: string, id: string): string {
  const ext = extensionOf(fileName);
  const suffix = ext !== null && /^[a-z0-9]{1,10}$/.test(ext) ? `.${ext}` : '';
  return `${classId}/${id}${suffix}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export type AttachmentInput = { path: string; name: string; size: number; type: string };

const ATTACHMENT_ERROR = '送れませんでした。もう一度お試しください';

/** サーバーアクションは任意の引数で呼べるので、添付の中身を疑って確かめる。 */
export function checkAttachmentInput(
  classId: string,
  a: unknown,
): { ok: true; value: AttachmentInput } | { ok: false; error: string } {
  const fail = { ok: false as const, error: ATTACHMENT_ERROR };
  if (typeof a !== 'object' || a === null) return fail;
  const { path, name, size, type } = a as Record<string, unknown>;
  if (
    typeof path !== 'string' ||
    typeof name !== 'string' ||
    typeof type !== 'string' ||
    typeof size !== 'number' ||
    !Number.isFinite(size) ||
    size < 0
  ) {
    return fail;
  }
  if (name.length > 255 || type.length > 100) return fail;
  const prefix = `${classId}/`;
  if (
    !path.startsWith(prefix) ||
    path.length === prefix.length ||
    path.includes('..') ||
    path.slice(prefix.length).includes('/')
  ) {
    return fail;
  }
  const file = checkFile({ name, size, type });
  if (!file.ok) return file;
  const normalizedType = type.trim() === '' ? 'application/octet-stream' : type;
  return { ok: true, value: { path, name, size, type: normalizedType } };
}
