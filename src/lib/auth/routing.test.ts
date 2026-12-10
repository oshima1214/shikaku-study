import { describe, expect, it } from 'vitest';
import { proxyRedirect, studentAreaRedirect, teacherAreaRedirect } from './routing';

describe('proxyRedirect（ログインしているかだけで決める振り分け）', () => {
  it('未ログインならログイン画面へ', () => {
    expect(proxyRedirect('/progress', false)).toBe('/login');
    expect(proxyRedirect('/teacher/chat', false)).toBe('/login');
    expect(proxyRedirect('/', false)).toBe('/login');
  });
  it('未ログインでもログイン画面とコールバックはそのまま', () => {
    expect(proxyRedirect('/login', false)).toBeNull();
    expect(proxyRedirect('/auth/callback', false)).toBeNull();
  });
  it('ログイン済みでもログイン画面はそのまま（プロフィールを読めたときだけ画面側でトップへ戻す。読めないときに行き来し続けないため）', () => {
    expect(proxyRedirect('/login', true)).toBeNull();
  });
  it('ログイン済みならほかの画面はそのまま（ロールの確認は各レイアウトで行う）', () => {
    expect(proxyRedirect('/progress', true)).toBeNull();
    expect(proxyRedirect('/teacher', true)).toBeNull();
    expect(proxyRedirect('/onboarding', true)).toBeNull();
    expect(proxyRedirect('/auth/callback', true)).toBeNull();
  });
  it('/login で始まるだけの別の道は、ログイン画面として扱わない', () => {
    expect(proxyRedirect('/loginx', false)).toBe('/login');
  });
});

describe('studentAreaRedirect（生徒の画面に入れるか）', () => {
  it('生徒ならそのまま', () => {
    expect(studentAreaRedirect('student')).toBeNull();
  });
  it('先生は先生の画面へ', () => {
    expect(studentAreaRedirect('teacher')).toBe('/teacher');
  });
  it('ロール未設定なら初回設定へ', () => {
    expect(studentAreaRedirect(null)).toBe('/onboarding');
  });
});

describe('teacherAreaRedirect（先生の画面に入れるか）', () => {
  it('先生ならそのまま', () => {
    expect(teacherAreaRedirect('teacher')).toBeNull();
  });
  it('生徒は進捗の画面へ', () => {
    expect(teacherAreaRedirect('student')).toBe('/progress');
  });
  it('ロール未設定なら初回設定へ', () => {
    expect(teacherAreaRedirect(null)).toBe('/onboarding');
  });
});
