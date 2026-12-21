import type { Metadata } from 'next';
import { checkWithdrawal, payoutNet, withholding } from '@sogaebank/bonus-engine';
import { Card } from '@/ui/Card';
import { Button } from '@/ui/Button';
import { Badge, Field, KV, PageHead, SampleNote, Select, Stats, Table, Toolbar, cx, num, won, type Tone } from '@/ui/kit';
import { ConfirmBox, Notice, SmallButton, Steps, ax } from '@/ui/admin/AdminKit';
import { batches, withdrawals, type WdStatus } from '@/mock/admin';

export const metadata: Metadata = { title: '출금 승인 · 배치' };

const tone: Record<WdStatus, Tone> = {
  신청: 'warn',
  '1차 승인': 'pri',
  보류: 'bad',
  '배치 포함': 'acc',
  출금완료: 'ok',
  실패: 'bad',
};
const CHECK_MSG: Record<string, string> = {
  MIN_10000: '최소 10,000원 미만',
  UNIT_1000: '1,000원 단위 아님',
  INSUFFICIENT_BALANCE: '잔액 부족',
};

export default function AdminWithdrawalsPage() {
  const rows = withdrawals.map((w) => {
    const chk = checkWithdrawal(w.amount, w.available);
    return { ...w, tax: withholding(w.amount), net: payoutNet(w.amount), check: chk.ok ? '' : (CHECK_MSG[chk.code] ?? chk.code) };
  });
  const pending = rows.filter((r) => r.status === '신청' || r.status === '1차 승인');
  const held = rows.filter((r) => r.status === '보류');
  const failed = rows.filter((r) => r.status === '실패');
  const sel = pending.reduce((a, r) => ({ amount: a.amount + r.amount, tax: a.tax + r.tax, net: a.net + r.net }), {
    amount: 0,
    tax: 0,
    net: 0,
  });

  return (
    <>
      <SampleNote screen="ADM-11" />
      <PageHead
        title="출금 승인 · 배치"
        desc="영업일 16:00 마감 → 다음 영업일 입금. 1차·2차 승인을 서로 다른 관리자가 해야 은행 이체 배치 파일이 만들어집니다."
        actions={<Button variant="ghost">자동 승인 적용</Button>}
      />

      <Stats
        items={[
          { label: '승인 대기', value: `${pending.length}건`, sub: won(sel.amount), tone: 'pri' },
          { label: '보류', value: `${held.length}건`, sub: '계좌·이상치 확인', tone: held.length ? 'bad' : undefined },
          { label: '이체 실패 (최근)', value: `${failed.length}건`, sub: '잔액 복원됨', tone: failed.length ? 'bad' : undefined },
          { label: '오늘 마감', value: '16:00', sub: '다음 영업일 12/14 입금' },
        ]}
      />

      <Card title="오늘 출금 신청">
        <Steps items={['신청 접수', '1차 승인', '2차 승인 · 배치 파일 생성', '은행 전송', '결과 반영']} current={1} />
        <Toolbar>
          <Field label="상태">
            <Select options={['승인 대기', '전체', '신청', '1차 승인', '보류', '배치 포함', '출금완료', '실패']} />
          </Field>
          <Field label="구분">
            <Select options={['전체', '회원 신청', '월말 자동']} />
          </Field>
          <Field label="신청일">
            <Select options={['오늘까지', '최근 7일', '이번 달']} />
          </Field>
        </Toolbar>
        <Table
          cols={[
            {
              key: 'sel',
              label: '선택',
              align: 'center',
              render: (r) =>
                r.status === '신청' || r.status === '1차 승인' ? (
                  <input type="checkbox" defaultChecked aria-label={`${r.no} 선택`} style={{ width: 20, height: 20 }} />
                ) : (
                  <span className={cx.muted}>-</span>
                ),
            },
            { key: 'no', label: '번호' },
            { key: 'member', label: '판매원' },
            { key: 'amount', label: '신청액', align: 'num', render: (r) => won(r.amount) },
            { key: 'tax', label: '원천징수 3.3%', align: 'num', render: (r) => <span className={ax.neg}>−{num(r.tax)}</span> },
            { key: 'net', label: '실지급', align: 'num', render: (r) => <b>{won(r.net)}</b> },
            { key: 'bank', label: '계좌' },
            { key: 'date', label: '신청일' },
            { key: 'kind', label: '구분' },
            {
              key: 'status',
              label: '상태',
              render: (r) => (
                <>
                  <Badge tone={tone[r.status]}>{r.status}</Badge>
                  {r.note ? <div className={cx.muted}>{r.note}</div> : null}
                  {r.check ? <div className={ax.neg}>{r.check}</div> : null}
                </>
              ),
            },
            {
              key: 'act',
              label: '조치',
              render: (r) =>
                r.status === '보류' ? (
                  <SmallButton>등록 안내</SmallButton>
                ) : r.status === '실패' ? (
                  <SmallButton>다시 신청 안내</SmallButton>
                ) : r.status === '신청' ? (
                  <SmallButton danger>반려</SmallButton>
                ) : (
                  <span className={cx.muted}>-</span>
                ),
            },
          ]}
          rows={rows}
        />
        <Notice title="원천징수 안내">
          원천징수 3.3%(소득세 3% + 지방소득세 0.3%, 10원 단위 반올림)를 뗀 뒤 이체합니다. 주민번호·계좌 미등록이나 잔액 마이너스는
          보류되고, 이체에 실패하면 신청액이 지갑 잔액으로 돌아갑니다.
        </Notice>
        <div className={ax.btnRow}>
          <Button variant="ghost">선택 {pending.length}건 1차 승인</Button>
        </div>
        <div style={{ height: 12 }} />
        <ConfirmBox title={`2차 승인 · 이체 배치 파일 생성 (${pending.length}건)`} action="2차 승인하고 배치 파일 만들기" totp>
          신청액 {won(sel.amount)} − 원천징수 {won(sel.tax)} = 실지급 {won(sel.net)}을 은행 이체 파일(payout_20261211.txt)로 만듭니다. 1차
          승인자(운영자 A)와 다른 관리자만 승인할 수 있고, 전송 후에는 취소할 수 없습니다.
        </ConfirmBox>
      </Card>

      <Card title="이체 배치">
        <Table
          cols={[
            { key: 'no', label: '배치 번호' },
            { key: 'count', label: '건수', align: 'num', render: (r) => `${r.count}건` },
            { key: 'amount', label: '신청액 합계', align: 'num', render: (r) => won(r.amount) },
            { key: 'first', label: '1차 승인' },
            { key: 'second', label: '2차 승인' },
            {
              key: 'status',
              label: '상태',
              render: (r) => <Badge tone={r.status === '완료' ? 'ok' : r.status === '일부 실패' ? 'bad' : 'pri'}>{r.status}</Badge>,
            },
            { key: 'file', label: '파일', render: (r) => <SmallButton>{r.file}</SmallButton> },
          ]}
          rows={batches.map((b) => ({ ...b }))}
        />
        <p className={cx.muted}>원천징수는 건별로 계산해 합칩니다. 일부 실패 배치는 실패 건만 아래 목록에 남습니다.</p>
        <Toolbar>
          <Button variant="ghost">이체 결과 파일 올리기</Button>
        </Toolbar>
      </Card>

      <Card title={`이체 실패 (${failed.length})`}>
        {failed.map((f) => (
          <KV
            key={f.no}
            items={[
              ['번호', f.no],
              ['판매원', f.member],
              ['금액', won(f.amount)],
              ['실패 사유', f.note ?? '-'],
              ['처리', '신청액을 출금 가능 잔액으로 복원했습니다. 회원에게 계좌 확인 안내를 보내세요.'],
            ]}
          />
        ))}
      </Card>
    </>
  );
}
