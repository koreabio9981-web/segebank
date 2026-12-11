import path from 'node:path';
import type { NextConfig } from 'next';

const config: NextConfig = {
  transpilePackages: ['@sogaebank/bonus-engine'],
  poweredByHeader: false,
  // Docker 이미지용: 실행에 필요한 파일만 .next/standalone 에 모음 (모노레포 루트 기준, 빌드는 apps/web 에서 실행)
  output: 'standalone',
  outputFileTracingRoot: path.resolve(process.cwd(), '../..'),
};
export default config;
