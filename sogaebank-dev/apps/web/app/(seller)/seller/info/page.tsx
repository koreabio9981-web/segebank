import type { Metadata } from 'next';
import { Card } from '@/ui/Card';
import { Button } from '@/ui/Button';
import { Badge, Cols, KV, PageHead, SampleNote, won } from '@/ui/kit';
import { Callout, sx } from '@/ui/seller';
import { SALE_MODE_LABEL, seller } from '@/mock/seller';

export const metadata: Metadata = { title: '판매자 정보' };

export default function SellerInfo() {
  return (
    <>
      <SampleNote screen="SEL-10" />
      <PageHead title="판매자 정보" desc="입점 때 등록한 사업자 정보와 계약 조건입니다." />
      <Callout>
        <p>상호·대표자·사업자등록번호·통신판매업 신고번호 변경은 관리자 재심사가 필요합니다.</p>
      </Callout>
      <Cols>
        <Card title="사업자 정보">
          <KV
            items={[
              ['판매자 번호', seller.id],
              ['상호', seller.company],
              ['대표자', seller.ceo],
              ['사업자등록번호', seller.bizNo],
              ['통신판매업 신고번호', seller.mailOrderNo],
              ['대표 연락처', seller.phone],
              ['이메일', seller.email],
              ['주력 카테고리', seller.mainCategory],
              ['승인일', seller.approvedAt],
              [
                '상태',
                <Badge key="st" tone="ok">
                  승인
                </Badge>,
              ],
            ]}
          />
          <div className={sx.formActions}>
            <Button variant="ghost">변경 심사 요청</Button>
          </div>
        </Card>
        <div>
          <Card title="계약 조건 · 정산 계좌">
            <KV
              items={[
                ['기본 판매 방식', `${SALE_MODE_LABEL[seller.defaultMode]} (보기만)`],
                ['판매 수수료', `${seller.commissionRate}%`],
                ['정산 주기', '월 2회 (1~15일분 20일 · 16일~말일분 다음 달 5일)'],
                ['판매가 상한', `${won(seller.priceCap)} (부가세 포함)`],
                ['기본 배송비', `${won(seller.shipFee)} · ${won(seller.freeShipOver)} 이상 무료`],
                ['정산 계좌', `${seller.bank.name} ${seller.bank.masked}`],
                ['예금주', seller.bank.holder],
              ]}
            />
            <p className={sx.muted}>계좌 변경은 본인 재인증과 통장 사본이 필요하며, 관리자 확인 전까지 기존 계좌로 정산합니다.</p>
            <div className={sx.formActions}>
              <Button variant="ghost">정산 계좌 변경</Button>
            </div>
          </Card>
          <Card title="담당자">
            <KV
              items={[
                ['이름', seller.manager.name],
                ['업무', seller.manager.role],
                ['연락처', seller.manager.phone],
                ['이메일', seller.manager.email],
              ]}
            />
            <div className={sx.formActions}>
              <Button variant="ghost">연락처·이메일 수정</Button>
            </div>
          </Card>
        </div>
      </Cols>
    </>
  );
}
