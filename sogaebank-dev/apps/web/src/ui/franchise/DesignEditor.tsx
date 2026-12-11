'use client';
/* SEL-21 꾸미기: 왼쪽 입력을 바꾸면 오른쪽 미리보기에 바로 반영 (서버 저장 없음, 시안).
   견본 색은 화면 CSS 모듈이 만든 클래스 이름(swatches)으로 받아 브랜드 색을 tokens 밖에 둠 */
import { useState } from 'react';
import { Field, Input } from '../kit';
import { Card } from '../Card';
import { Button, ButtonLink } from '../Button';
import type { StoreItem } from '@/mock/franchise';
import { BrowserFrame, BtnRow, Help } from './parts';
import { StoreFront } from './StoreFront';
import d from './design.module.css';

export function DesignEditor({
  swatches,
  colorNames,
  slug,
  name,
  intro,
  items,
}: {
  swatches: (string | undefined)[];
  colorNames: string[];
  slug: string;
  name: string;
  intro: string;
  items: StoreItem[];
}) {
  const [color, setColor] = useState(0);
  const [banner, setBanner] = useState('갓 담근 김치, 주문 다음 날 받아 보세요');
  const [menu, setMenu] = useState('전체, 김치, 정육, 공지');
  const menus = menu
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean)
    .slice(0, 6);
  const tooLong = banner.length > 40;

  return (
    <div className={d.wrap}>
      <Card title="꾸미기 (PC 권장)" className={d.side}>
        <fieldset className={d.fs}>
          <legend className={d.legend}>대표 색</legend>
          <div className={d.swatches}>
            {swatches.map((cls, i) => (
              <label key={i} className={`${d.sw} ${cls ?? ''}`} data-on={i === color ? 'true' : 'false'}>
                <input type="radio" name="fr-color" checked={i === color} onChange={() => setColor(i)} className="sr-only" />
                <span className="sr-only">{colorNames[i]}</span>
              </label>
            ))}
          </div>
          <Help>고른 색: {colorNames[color]} · 손님 화면 머리말과 배너에 쓰입니다</Help>
        </fieldset>

        <Field label="로고">
          <div className={d.drop}>
            <b>로고 이미지 올리기</b>
            <small>PNG·JPG·SVG, 2MB 이하 · 가로 400px 권장</small>
          </div>
        </Field>
        <Field label="배너 문구" help={tooLong ? '배너 문구는 40자까지 입력할 수 있습니다' : `${banner.length}/40자`}>
          <Input value={banner} onChange={(e) => setBanner(e.target.value)} aria-label="배너 문구" aria-invalid={tooLong} />
        </Field>
        <Field label="상단 메뉴" help="쉼표로 구분, 최대 6개 · '전체'·'공지'는 고정 메뉴">
          <Input value={menu} onChange={(e) => setMenu(e.target.value)} aria-label="상단 메뉴" />
        </Field>
        <Field label="자기 도메인 연결 (2단계)" help="2단계에서 제공 · 연결하면 보안 인증서(SSL) 자동 발급">
          <Input placeholder="예: green.example.com" disabled aria-label="자기 도메인" />
        </Field>
        <BtnRow>
          <Button variant="ghost">임시 저장</Button>
          <ButtonLink href="/franchise/store/b">저장하고 오픈</ButtonLink>
        </BtnRow>
        <Help>임시 저장은 손님 화면에 반영되지 않습니다. [저장하고 오픈]은 확인 창을 거쳐 공개합니다(시안에서는 손님 화면으로 이동).</Help>
      </Card>

      <div className={d.preview}>
        <p className={d.previewLabel}>미리보기</p>
        <BrowserFrame url={`${slug}.sogaebank.com`}>
          <StoreFront
            variant="b"
            brandClass={swatches[color]}
            name={name}
            intro={intro}
            menus={menus.length ? menus : ['전체']}
            banner={banner || '배너 문구를 입력하세요'}
            bannerSub="소개뱅크 계정으로 로그인해서 바로 주문할 수 있어요."
            items={items}
            cart={0}
            headingLevel={2}
            footer={<p>판매자: {name} · 주문·결제는 (주)소개뱅크 시스템으로 처리됩니다.</p>}
          />
        </BrowserFrame>
      </div>
    </div>
  );
}
