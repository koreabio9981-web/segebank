'use client';
/* 위 바 검색창: 검색 결과 화면에서는 현재 검색어를 채워 둠 (MALL-03 1번) */
import { usePathname, useSearchParams } from 'next/navigation';
import { Icon } from '../Icon';
import s from './mall.module.css';

export function SearchInput() {
  const path = usePathname();
  const params = useSearchParams();
  const q = path === '/search' ? (params.get('q') ?? '') : '';
  return <SearchField key={q} defaultValue={q} />;
}

export function SearchField({ defaultValue = '' }: { defaultValue?: string }) {
  return (
    <>
      <label htmlFor="mall-q" className="sr-only">
        상품 검색
      </label>
      <input
        id="mall-q"
        name="q"
        type="search"
        placeholder="상품을 검색하세요"
        autoComplete="off"
        maxLength={50}
        defaultValue={defaultValue}
        enterKeyHint="search"
      />
      <button type="submit" aria-label="검색">
        <Icon name="search" size={18} />
        <span className={s.searchLabel}>검색</span>
      </button>
    </>
  );
}
