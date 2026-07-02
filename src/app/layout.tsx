import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'DOJEON 콘텐츠 관리',
  description: 'DOJEON 학습 콘텐츠 관리 대시보드',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
