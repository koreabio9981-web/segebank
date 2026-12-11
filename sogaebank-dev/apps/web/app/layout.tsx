import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import '@/ui/tokens.css';
import './globals.css';

export const metadata: Metadata = {
  title: { default: '소개뱅크', template: '%s | 소개뱅크' },
  description: '소개뱅크 몰 · 회원 오피스 · 판매자센터',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f7f4ee' },
    { media: '(prefers-color-scheme: dark)', color: '#171513' },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <head>
        {/* 시안과 같은 글꼴. 빌드 때 네트워크가 필요 없도록 next/font 대신 일반 링크를 씀 (실패하면 시스템 글꼴로 표시) */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;700;800&family=Noto+Serif+KR:wght@600;700&display=swap"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
