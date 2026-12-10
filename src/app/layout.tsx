import type { Metadata, Viewport } from 'next';
import './globals.css';
import { RegisterServiceWorker } from '@/components/pwa/RegisterServiceWorker';
import { ViewportVars } from '@/components/ViewportVars';

export const metadata: Metadata = {
  title: '資格学習',
  description: '資格取得をめざす学習の記録と進みぐあいの確認',
};

export const viewport: Viewport = {
  themeColor: '#F2F2F7',
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <body className="bg-ground text-ink antialiased">{children}
        <RegisterServiceWorker />
        <ViewportVars />
      </body>
    </html>
  );
}
