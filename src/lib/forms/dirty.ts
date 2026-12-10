/** 2つのフォームの値（同じキーの、文字・数・真偽値だけ）が同じか */
export function isSameValues<T extends Record<string, string | number | boolean>>(a: T, b: T): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) if (a[k] !== b[k]) return false;
  return true;
}

export type LinkClick = {
  href: string;
  target: string;
  download: boolean;
  button: number;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  defaultPrevented: boolean;
};

/**
 * 未保存のときに止めるべきリンクのクリックなら、移動先のパス（/progress?x#y）を返す。
 * 別のサイト・新しいタブ・ダウンロード・修飾キー付き・同じページ内の # への移動は止めない（null）。
 */
export function guardedHref(click: LinkClick, currentUrl: string): string | null {
  if (click.defaultPrevented || click.button !== 0) return null;
  if (click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) return null;
  if (click.download || (click.target && click.target !== '_self')) return null;
  if (!click.href) return null;
  let to: URL;
  let from: URL;
  try {
    to = new URL(click.href, currentUrl);
    from = new URL(currentUrl);
  } catch {
    return null;
  }
  if (to.origin !== from.origin) return null;
  if (to.pathname === from.pathname && to.search === from.search) return null;
  return `${to.pathname}${to.search}${to.hash}`;
}

/** 保存していない変更があるフォームの集まりを更新する。変わらないときは同じ Set を返す */
export function withDirtyKey(prev: ReadonlySet<string>, key: string, dirty: boolean): ReadonlySet<string> {
  if (prev.has(key) === dirty) return prev;
  const next = new Set(prev);
  if (dirty) next.add(key);
  else next.delete(key);
  return next;
}
