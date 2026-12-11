import type { Metadata } from 'next';
import { Card } from '@/ui/Card';
import { Button, ButtonLink } from '@/ui/Button';
import { Badge, KV, PageHead, SampleNote, Tabs } from '@/ui/kit';
import { Callout, Steps, sx } from '@/ui/seller';
import { APPLY_STEPS, application, type ApplyStatus } from '@/mock/seller';

export const metadata: Metadata = { title: '입점 심사 상태' };

const TABS: { key: ApplyStatus; label: string; title: string }[] = [
  { key: 'review', label: '심사 중', title: '입점 심사 중' },
  { key: 'rejected', label: '반려', title: '입점 신청 반려' },
  { key: 'suspended', label: '정지', title: '판매 정지' },
];

type Props = { searchParams: Promise<{ s?: string }> };

export default async function SellerStatus({ searchParams }: Props) {
  const { s } = await searchParams;
  const cur = TABS.find((t) => t.key === s) ?? TABS[0]!;
  const a = application;

  return (
    <>
      <SampleNote screen="SEL-02">
        <span>아래 탭은 시안 확인용 상태 전환입니다 (실서비스는 판매자 상태에 따라 하나만 보임)</span>
      </SampleNote>
      <Tabs
        items={TABS.map((t) => ({ label: t.label, href: t.key === 'review' ? '/seller/status' : `/seller/status?s=${t.key}` }))}
        active={cur.label}
      />
      <PageHead title={cur.title} desc={`${a.company} · 신청번호 ${a.no}`} />
      {cur.key !== 'suspended' ? <Steps items={APPLY_STEPS} current={2} /> : null}

      {cur.key === 'review' ? (
        <>
          <Callout tone="warn">
            <p>
              {a.company}의 입점 신청을 관리자가 심사하고 있습니다. 승인되면 상품을 등록할 수 있습니다. 결과는 문자와 메일로 알려 드립니다.
            </p>
          </Callout>
          <Card title="신청 내용">
            <KV
              items={[
                ['신청번호', a.no],
                ['상호', a.company],
                ['대표자', a.ceo],
                ['사업자등록번호', a.bizNo],
                ['신청일', a.appliedAt],
                [
                  '상태',
                  <Badge key="s" tone="warn">
                    승인대기
                  </Badge>,
                ],
              ]}
            />
            <div className={sx.formActions}>
              <Button variant="ghost">새로 고침</Button>
            </div>
          </Card>
        </>
      ) : null}

      {cur.key === 'rejected' ? (
        <>
          <Callout tone="bad">
            <p>
              입점 신청이 반려되었습니다. 사유: <b>{a.rejectReason}</b>
            </p>
          </Callout>
          <Card title="반려 내용">
            <KV
              items={[
                ['신청번호', a.no],
                ['신청일', a.appliedAt],
                ['반려일', a.rejectedAt],
                [
                  '상태',
                  <Badge key="s" tone="bad">
                    반려
                  </Badge>,
                ],
              ]}
            />
            <p className={sx.muted}>이전에 입력한 내용은 그대로 채워 드립니다. 고칠 부분만 바꿔 다시 신청해 주세요.</p>
            <div className={sx.formActions}>
              <Button variant="ghost">1:1 문의</Button>
              <ButtonLink href="/seller/apply?re=1">보완해서 다시 신청</ButtonLink>
            </div>
          </Card>
        </>
      ) : null}

      {cur.key === 'suspended' ? (
        <>
          <Callout tone="bad">
            <p>
              판매가 정지된 계정입니다. 사유: <b>{a.suspendReason}</b> 관리자에게 문의하세요.
            </p>
          </Callout>
          <Card title="정지 내용">
            <KV
              items={[
                ['상호', a.company],
                ['정지일', a.suspendedAt],
                ['소명 기한', `${a.appealUntil}까지`],
                ['몰 노출', '이 판매자의 모든 상품 노출 중지'],
                [
                  '상태',
                  <Badge key="s" tone="bad">
                    정지
                  </Badge>,
                ],
              ]}
            />
            <p className={sx.muted}>정지 처분에 대해 {a.appealUntil}까지 소명할 수 있습니다. 주문·정산 메뉴도 닫혀 있습니다.</p>
            <div className={sx.formActions}>
              <Button>1:1 문의 (소명하기)</Button>
            </div>
          </Card>
        </>
      ) : null}
    </>
  );
}
