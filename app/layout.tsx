import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Seminar Architect — セミナー構成設計ツール',
  description: '販売セミナーの構成・スライド内容をAIで設計。Claude等に渡してスライドを作成',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}
