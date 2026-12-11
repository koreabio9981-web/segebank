import type { Metadata } from 'next';
import { pvOf } from '@sogaebank/bonus-engine';
import { Card } from '@/ui/Card';
import { Button } from '@/ui/Button';
import { Badge, PageHead, SampleNote, Table, cx, num, won } from '@/ui/kit';
import { ConfirmBox, Notice, SmallButton, Switch, ax } from '@/ui/admin/AdminKit';
import { SALE_MODE_LABEL, locks, modeSwitches, products, sellers } from '@/mock/admin';

export const metadata: Metadata = { title: '판매 방식 설정' };

export default function SalesModePage() {
  const sample = 110_000;
  return (
    <>
      <SampleNote screen="ADM-12" />
      <PageHead
        title="판매 방식 설정"
        desc="직매입·위탁·중개 판매 방식을 켜고 끄며, 판매자·상품별 기본 방식을 정합니다. 바꾼 값은 새로 등록하는 상품부터 적용됩니다."
      />

      <Card title="판매 방식 켜기 · 끄기">
        {modeSwitches.map((m) => (
          <Switch key={m.mode} label={SALE_MODE_LABEL[m.mode]} code={m.mode} on={m.on} desc={`${m.desc} · 정산: ${m.settle}`} />
        ))}
        <div style={{ height: 8 }} />
        <Notice title="PV 비율 7/11 (고정)">
          PV = 판매가 ÷ 1.1(부가세 제외) × 70% = 판매가 × 7 ÷ 11, 원 미만 버림. 예: 판매가 {won(sample)} → {num(pvOf(sample, 'DIRECT'))} PV
          · 중개 상품은 {num(pvOf(sample, 'MARKET'))} PV. 판매자는 PV를 정할 수 없습니다.
        </Notice>
        <ConfirmBox title="판매 방식 변경 저장" action="변경 저장" totp danger={false}>
          끈 판매 방식의 판매중 상품은 그대로 팔리고, 새 등록만 막힙니다. 변경 내용은 이력에 남습니다.
        </ConfirmBox>
      </Card>

      <Card title="판매자별 기본 판매 방식">
        <Table
          cols={[
            { key: 'name', label: '판매자', render: (r) => <b>{r.name}</b> },
            { key: 'status', label: '상태', render: (r) => <Badge tone={r.status === '승인' ? 'ok' : 'bad'}>{r.status}</Badge> },
            {
              key: 'mode',
              label: '기본 방식',
              render: (r) => (
                <select className={ax.inlineInput} defaultValue={r.mode} aria-label={`${r.name} 기본 방식`}>
                  <option value="DIRECT">직매입</option>
                  <option value="CONSIGN">위탁 판매</option>
                  <option value="MARKET">중개 (오픈마켓)</option>
                </select>
              ),
            },
            { key: 'commission', label: '수수료', align: 'num', render: (r) => `${r.commission}%` },
          ]}
          rows={sellers.filter((s) => s.status === '승인' || s.status === '정지').map((s) => ({ ...s }))}
        />
        <label className={ax.check}>
          <input type="checkbox" /> 기존 상품에도 적용 (끄면 새로 등록하는 상품부터)
        </label>
      </Card>

      <Card title="상품별 판매 방식 · PV · 포인트">
        <Table
          cols={[
            { key: 'name', label: '상품' },
            { key: 'seller', label: '판매자' },
            { key: 'mode', label: '판매 방식', render: (r) => SALE_MODE_LABEL[r.mode] },
            { key: 'price', label: '판매가', align: 'num', render: (r) => won(r.price) },
            {
              key: 'pv',
              label: 'PV',
              align: 'num',
              render: (r) => (r.mode === 'MARKET' ? <span className={cx.muted}>없음</span> : num(pvOf(r.price, r.mode))),
            },
            { key: 'pointPay', label: '포인트 결제', render: (r) => (r.pointPay ? <Badge tone="ok">가능</Badge> : <Badge>불가</Badge>) },
          ]}
          rows={products.map((p) => ({ ...p }))}
        />
        <p className={cx.muted}>상품별로 바꾸려면 전체 상품 화면의 상세에서 바꿉니다.</p>
      </Card>

      <Card title="잠금 (위험한 설정)">
        <Table
          cols={[
            { key: 'name', label: '설정', render: (r) => <b>{r.name}</b> },
            { key: 'cond', label: '잠금 해제 조건' },
            {
              key: 'open',
              label: '상태',
              render: (r) => (r.open ? <Badge tone="warn">열림 · {r.since}</Badge> : <Badge tone="bad">잠김</Badge>),
            },
            { key: 'act', label: '', render: () => <SmallButton>잠금 해제 신청</SmallButton> },
          ]}
          rows={locks.map((l) => ({ ...l }))}
        />
        <p className={cx.muted}>잠금 해제 신청은 최고관리자에게만 보이며, 의견서·등록번호와 2단계 인증이 필요합니다.</p>
        <Button variant="ghost">변경·해제 이력 보기</Button>
      </Card>
    </>
  );
}
