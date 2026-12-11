/* 영역의 전체 메뉴 바로가기 (시안의 '전체 메뉴' 카드) */
import Link from 'next/link';
import { Card } from './Card';
import { Icon } from './Icon';
import { AREAS, type AreaKey } from './nav/menus';
import s from './ui.module.css';

export function MenuGrid({ area }: { area: AreaKey }) {
  const { groups, base } = AREAS[area];
  return (
    <>
      {groups.map((g) => {
        const items = g.items.filter((i) => i.href !== base);
        if (!items.length) return null;
        return (
          <Card key={g.label} title={g.label}>
            <ul className={s.mgrid}>
              {items.map((i) => (
                <li key={i.href + i.label}>
                  <Link href={i.href} className={s.mg}>
                    <span className={s.mgi}>
                      <Icon name={i.icon ?? 'chevronRight'} size={20} />
                    </span>
                    <span>{i.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        );
      })}
    </>
  );
}
