import type { Metadata } from 'next';
import { pvOf } from '@sogaebank/bonus-engine';
import { Card } from '@/ui/Card';
import { Button } from '@/ui/Button';
import { Badge, PageHead, SampleNote, Stats, Table, num, type Col } from '@/ui/kit';
import { Callout, DropZone, Steps, sx } from '@/ui/seller';
import { bulkRows, seller, type BulkRow } from '@/mock/seller';

export const metadata: Metadata = { title: '상품 일괄 등록' };

const RULES: [string, string, string][] = [
  ['상품명 *', '1~60자', '유기농 사과 5kg'],
  ['카테고리 *', '식품 · 건강 · 생활 · 뷰티 · 가전 중 하나', '식품'],
  ['판매가 *', '숫자(원), 0보다 큼, 상한 20,000,000원', '39000'],
  ['정가', '비우면 판매가와 같음, 판매가 이상', '45000'],
  ['재고 *', '0 이상 숫자, 0이면 품절', '100'],
  ['옵션', '옵션명:값1/값2 (옵션끼리 세미콜론)', '크기:중/대'],
  ['대표이미지URL', 'http(s) 주소', 'https://example.com/a.jpg'],
  ['배송비', '숫자, 비우면 0원', '3000'],
  ['상세설명', '자유 입력', '경북 청송 사과'],
];

const pvCell = (r: BulkRow) => {
  const n = Number(r.price.replace(/,/g, ''));
  if (r.errors.length || !Number.isSafeInteger(n) || n <= 0) return <span className={sx.muted}>-</span>;
  return num(pvOf(n, seller.defaultMode));
};

const cols: Col<BulkRow>[] = [
  {
    key: 'line',
    label: '줄',
    render: (r) => <span className={`${sx.lineNo} ${r.errors.length ? sx.bad : ''}`}>{r.line}</span>,
  },
  {
    key: 'name',
    label: '상품명',
    render: (r) => (r.name ? r.name : <span className={sx.muted}>(빈칸)</span>),
  },
  { key: 'category', label: '카테고리' },
  { key: 'price', label: '판매가', align: 'num' },
  { key: 'stock', label: '재고', align: 'num' },
  { key: 'pv', label: 'PV(자동)', align: 'num', render: pvCell },
  {
    key: 'result',
    label: '결과',
    render: (r) =>
      r.errors.length ? (
        <span className={sx.chips}>
          <Badge tone="bad">오류</Badge>
          <span className={sx.errRow}>{r.errors.join(', ')}</span>
        </span>
      ) : (
        <span className={sx.chips}>
          <Badge tone="ok">정상</Badge>
          {r.stock === '0' ? <span className={sx.muted}>품절로 등록</span> : null}
        </span>
      ),
  },
];

export default function SellerBulk() {
  const bad = bulkRows.filter((r) => r.errors.length).length;
  const ok = bulkRows.length - bad;
  return (
    <>
      <SampleNote screen="SEL-06" />
      <PageHead title="상품 일괄 등록" desc="양식 파일 한 번으로 상품을 여러 개(최대 1,000줄) 등록합니다. 오류 줄은 등록되지 않습니다." />
      <Steps items={['양식 내려받기', '작성 후 올리기', '검사 결과 확인', '등록 완료']} current={3} />

      <div className={sx.mobileOnly}>
        <Callout tone="warn">
          <p>상품 일괄 등록은 PC에서 이용해 주세요. 아래 [양식 메일로 받기]로 양식을 받을 수 있습니다.</p>
        </Callout>
      </div>

      <Card title="1 · 2. 양식 내려받기 · 올리기">
        <div className={sx.btnStart}>
          <Button variant="ghost">엑셀 양식 내려받기 (.xlsx)</Button>
          <Button variant="ghost">CSV 양식 내려받기</Button>
          <Button variant="ghost">양식 메일로 받기</Button>
        </div>
        <DropZone
          title={
            <>
              여기에 엑셀·CSV 파일을 끌어다 놓거나 <b>눌러서 선택</b>하세요
            </>
          }
          help="필수 열: 상품명, 카테고리, 판매가, 재고 · 한 번에 최대 1,000줄 · 5MB 이하"
        />
        <p className={sx.muted}>
          올린 파일: <b>예시상회_상품_1211.xlsx</b> (8줄 · 12KB) · PV·판매 방식 열은 없습니다(자동 적용).
        </p>
        <details className={sx.fold}>
          <summary>
            <span className={sx.foldTitle}>양식 작성 규칙 보기</span>
          </summary>
          <div className={sx.foldBody}>
            <Table
              cols={[
                { key: '0', label: '열 이름' },
                { key: '1', label: '규칙' },
                { key: '2', label: '예시' },
              ]}
              rows={RULES.map(([a, b, c]) => ({ '0': a, '1': b, '2': c }))}
            />
          </div>
        </details>
      </Card>

      <Card title={`3. 검사 결과: 전체 ${bulkRows.length}줄 · 정상 ${ok} · 오류 ${bad}`}>
        <Stats
          items={[
            { label: '전체 줄', value: `${bulkRows.length}줄` },
            { label: '정상', value: `${ok}줄`, tone: 'pri' },
            { label: '오류', value: `${bad}줄`, tone: bad ? 'bad' : undefined },
          ]}
        />
        {bad ? (
          <Callout tone="bad">
            <p>오류가 있는 {bad}줄은 등록되지 않습니다. 정상 줄만 먼저 등록하거나, 파일을 고쳐서 다시 올리세요.</p>
          </Callout>
        ) : (
          <Callout tone="ok">
            <p>모든 줄이 정상입니다.</p>
          </Callout>
        )}
        <div className={sx.errTable}>
          <Table cols={cols} rows={bulkRows} />
        </div>
        <div className={sx.formActions}>
          <Button variant="ghost">취소</Button>
          {bad ? <Button variant="ghost">오류 줄 내려받기</Button> : null}
          <Button disabled={ok === 0}>정상 {ok}건 등록</Button>
        </div>
      </Card>
    </>
  );
}
