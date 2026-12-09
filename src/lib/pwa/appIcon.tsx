import { ImageResponse } from 'next/og';

// ログイン画面のアイコン（青→紫のグラデーションに白い3重の輪）と同じ絵
export function appIconResponse(size: number) {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'linear-gradient(135deg, #0A84FF, #5E5CE6)',
          borderRadius: size * 0.22,
        }}
      >
        <svg
          width={size * 0.54}
          height={size * 0.54}
          viewBox="0 0 24 24"
          fill="none"
          stroke="#ffffff"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="5" />
          <circle cx="12" cy="12" r="1.5" />
        </svg>
      </div>
    ),
    { width: size, height: size },
  );
}
