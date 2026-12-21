import type { Metadata } from 'next';
import { Card } from '@/ui/Card';
import { Button } from '@/ui/Button';
import { Badge, Field, FormGrid, Input, KV, PageHead, SampleNote, Select, Table, cx } from '@/ui/kit';
import { Checklist, ConfirmBox, Notice, SmallButton, Steps, ax } from '@/ui/admin/AdminKit';
import { sellerApplies, sellerDecided } from '@/mock/admin';

export const metadata: Metadata = { title: '판매자 입점 승인' };

const ntsTone = { 계속사업자: 'ok', '휴·폐업': 'bad', '조회 실패': 'sub' } as const;

export default function SellerApprovePage() {
  const cur = sellerApplies[0]!;
  return (
    <>
      <SampleNote screen="ADM-02" />
      <PageHead
        title="판매자 입점 승인"
        desc="입점 신청 서류를 확인하고 승인하거나 사유를 적어 반려합니다. 반려 사유는 판매자에게 그대로 보입니다."
      />
      <Steps items={['판매자 신청', '관리자 심사', '승인 → 상품 등록 가능']} current={1} />

      <Card title={`승인 대기 (${sellerApplies.length}건)`}>
        <Table
          cols={[
            {
              key: 'no',
              label: '신청번호',
              render: (r) => (
                <>
                  {r.no} {r.reapply ? <Badge>재신청</Badge> : null}
                </>
              ),
            },
            { key: 'date', label: '신청일' },
            { key: 'name', label: '상호', render: (r) => <b>{r.name}</b> },
            { key: 'owner', label: '대표자' },
            { key: 'bizNo', label: '사업자번호' },
            { key: 'category', label: '카테고리' },
            { key: 'nts', label: '국세청 조회', render: (r) => <Badge tone={ntsTone[r.nts]}>{r.nts}</Badge> },
            {
              key: 'docs',
              label: '서류',
              render: (r) => {
                const miss = [!r.docs.biz && '사업자등록증', !r.docs.telesales && '통신판매업 신고증', !r.docs.bank && '통장 사본'].filter(
                  Boolean,
                );
                return miss.length ? <span className={ax.neg}>{miss.join(', ')} 없음</span> : <Badge tone="ok">모두 있음</Badge>;
              },
            },
            {
              key: 'act',
              label: '처리',
              render: () => (
                <div className={ax.btnRow}>
                  <SmallButton>상세·서류</SmallButton>
                  <SmallButton variant="primary">승인</SmallButton>
                  <SmallButton danger>반려</SmallButton>
                </div>
              ),
            },
          ]}
          rows={sellerApplies.map((a) => ({ ...a }))}
          empty="대기 중인 신청이 없습니다"
        />
      </Card>

      <Card title={`심사 중: ${cur.name} (${cur.no})`}>
        <KV
          items={[
            ['대표자', cur.owner],
            ['사업자번호', cur.bizNo],
            ['연락처', '010-****-5821'],
            ['이메일', 'ba****@example.com'],
            ['주력 카테고리', cur.category],
            ['서류', <span key="d">사업자등록증.pdf · 통신판매업신고증.pdf · 통장사본.pdf (열면 10분 동안 유효한 주소로 열림)</span>],
          ]}
        />
        <h3 style={{ fontSize: 15, margin: '16px 0 8px' }}>서류 확인 체크리스트</h3>
        <Checklist
          items={[
            { label: '사업자등록번호 진위 — 국세청 조회 결과 계속사업자', ok: cur.nts === '계속사업자' },
            { label: '통신판매업 신고번호 확인 (2026-서울강남-0****)', ok: cur.docs.telesales },
            { label: '정산 계좌 예금주 = 상호 (바른곡물상회)', ok: cur.docs.bank },
            { label: '취급 상품이 판매 가능한 품목인지 (식품: 영업신고증 필요)', ok: true },
            { label: '건강기능식품·의료기기 등 허가 품목 여부 확인', ok: true },
          ]}
        />
        <div style={{ height: 14 }} />
        <FormGrid>
          <Field label="기본 판매 방식">
            <Select options={['위탁 판매 (기본)', '직매입', '중개 (오픈마켓)']} />
          </Field>
          <Field label="수수료율 (%)" help="0~50, 비우면 운영 설정의 기본 12%">
            <Input inputMode="decimal" defaultValue="12" />
          </Field>
        </FormGrid>
        <ConfirmBox title={`${cur.name}을(를) 승인할까요?`} action="승인" danger={false}>
          승인하면 바로 상품을 등록할 수 있고, 판매자에게 문자·메일로 알림이 갑니다. 처리자와 시각이 감사 기록에 남습니다.
        </ConfirmBox>
        <Field label="반려 사유 (판매자에게 보입니다)" help="5~500자">
          <textarea className={ax.textarea} placeholder="예: 통신판매업 신고증이 없습니다. 신고증을 올린 뒤 다시 신청해 주세요." />
        </Field>
        <Button className={ax.danger}>반려</Button>
      </Card>

      <Card title="최근 처리 내역">
        <Table
          cols={[
            { key: 'no', label: '신청번호' },
            { key: 'name', label: '상호' },
            { key: 'date', label: '처리일' },
            { key: 'result', label: '결과', render: (r) => <Badge tone={r.result === '반려' ? 'bad' : 'ok'}>{r.result}</Badge> },
            { key: 'reason', label: '사유' },
          ]}
          rows={sellerDecided.map((d) => ({ ...d }))}
        />
        <p className={cx.muted}>국세청 조회가 휴·폐업이면 승인하지 않는 것을 권장하며, 승인하려면 사유를 꼭 적어야 합니다.</p>
      </Card>
      <Notice title="자동 승인">
        운영 설정에서 &quot;자동 승인&quot;을 고르면 서류 자동 검사를 통과한 신청은 이 목록에 오지 않고 바로 승인됩니다.
      </Notice>
    </>
  );
}
