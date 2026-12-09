import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '資格学習',
  description: '資格取得をめざす学習の記録と進みぐあいの確認',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}
