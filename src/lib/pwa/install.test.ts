import { describe, expect, it } from 'vitest';
import { installState } from './install';

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';
const ANDROID =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36';
const OLD_DESKTOP = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/60.0 Safari/537.36';

describe('installState', () => {
  it('iPhone でホーム画面から開いていない → ios-needs-install（hasPush が false でも）', () => {
    expect(installState({ userAgent: IPHONE, standalone: false, hasPush: false, permission: null })).toBe('ios-needs-install');
    expect(installState({ userAgent: IPHONE, standalone: false, hasPush: true, permission: 'default' })).toBe('ios-needs-install');
  });
  it('iPhone でホーム画面から開いている → 許可の状態そのまま', () => {
    expect(installState({ userAgent: IPHONE, standalone: true, hasPush: true, permission: 'granted' })).toBe('granted');
  });
  it('Android Chrome・未選択 → default、null も default', () => {
    expect(installState({ userAgent: ANDROID, standalone: false, hasPush: true, permission: 'default' })).toBe('default');
    expect(installState({ userAgent: ANDROID, standalone: false, hasPush: true, permission: null })).toBe('default');
  });
  it('拒否されている → denied', () => {
    expect(installState({ userAgent: ANDROID, standalone: false, hasPush: true, permission: 'denied' })).toBe('denied');
  });
  it('通知に対応していないブラウザ → unsupported', () => {
    expect(installState({ userAgent: OLD_DESKTOP, standalone: false, hasPush: false, permission: null })).toBe('unsupported');
  });
});
