// 勉強タイマーの保存先。ふつうは端末（localStorage）。
// 読めない・書けない（プライベートモード、容量いっぱいなど）と分かったら、その後はこの画面の中のメモで続ける
// （書けたことにして読み直すと端末の古い値が出て、ボタンが効かないように見えるため）。

export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function createTimerStorage(getStorage: () => StorageLike) {
  const memory = new Map<string, string>();
  let useMemory = false;

  function read(key: string): string | null {
    if (useMemory) return memory.get(key) ?? null;
    try {
      return getStorage().getItem(key);
    } catch {
      useMemory = true;
      return memory.get(key) ?? null;
    }
  }

  function write(key: string, value: string | null) {
    if (!useMemory) {
      try {
        const s = getStorage();
        if (value === null) s.removeItem(key);
        else s.setItem(key, value);
        return;
      } catch {
        useMemory = true;
      }
    }
    if (value === null) memory.delete(key);
    else memory.set(key, value);
  }

  return { read, write };
}
