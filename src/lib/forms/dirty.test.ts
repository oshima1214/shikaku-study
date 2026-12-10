import { describe, expect, it } from 'vitest';
import { guardedHref, isSameValues } from './dirty';

describe('isSameValues', () => {
  const base = { a: true, t: '20:00', n: 2, m: '文面' };
  it('同じ値なら true', () => expect(isSameValues(base, { ...base })).toBe(true));
  it('1つでも違えば false', () => {
    expect(isSameValues(base, { ...base, a: false })).toBe(false);
    expect(isSameValues(base, { ...base, t: '21:00' })).toBe(false);
    expect(isSameValues(base, { ...base, n: 3 })).toBe(false);
    expect(isSameValues(base, { ...base, m: '文面 ' })).toBe(false);
  });
  it('元に戻せば true に戻る', () => {
    const changed = { ...base, n: 3 };
    expect(isSameValues(base, { ...changed, n: 2 })).toBe(true);
  });
});

describe('guardedHref', () => {
  const here = 'https://app.example/settings';
  const click = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, defaultPrevented: false };
  it('同じサイトの別ページへのふつうのクリックはパスを返す', () => {
    expect(guardedHref({ ...click, href: 'https://app.example/progress', target: '', download: false }, here)).toBe('/progress');
    expect(guardedHref({ ...click, href: 'https://app.example/chat?tab=ai#x', target: '', download: false }, here)).toBe('/chat?tab=ai#x');
  });
  it('止めなくてよいものは null', () => {
    expect(guardedHref({ ...click, href: 'https://other.example/', target: '', download: false }, here)).toBeNull();
    expect(guardedHref({ ...click, href: 'https://app.example/settings#a', target: '', download: false }, here)).toBeNull();
    expect(guardedHref({ ...click, href: 'https://app.example/progress', target: '_blank', download: false }, here)).toBeNull();
    expect(guardedHref({ ...click, href: 'https://app.example/f.pdf', target: '', download: true }, here)).toBeNull();
    expect(guardedHref({ ...click, metaKey: true, href: 'https://app.example/progress', target: '', download: false }, here)).toBeNull();
    expect(guardedHref({ ...click, button: 1, href: 'https://app.example/progress', target: '', download: false }, here)).toBeNull();
    expect(guardedHref({ ...click, defaultPrevented: true, href: 'https://app.example/progress', target: '', download: false }, here)).toBeNull();
    expect(guardedHref({ ...click, href: '', target: '', download: false }, here)).toBeNull();
  });
});
