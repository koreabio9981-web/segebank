import type { Metadata } from 'next';
import { Badge, Field, FormGrid, Input, KV, PageHead, SampleNote, Select } from '@/ui/kit';
import { Card } from '@/ui/Card';
import { Button } from '@/ui/Button';
import { BtnRow, Help, Notice } from '@/ui/franchise/parts';
import { PARTNER_SETTINGS as P } from '@/mock/franchise';

export const metadata: Metadata = { title: '업체 설정·PG' };

export default function FrPartnerSettings() {
  return (
    <>
      <SampleNote screen="C-02" />
      <PageHead
        title="업체 설정·PG"
        desc="사업자 정보와 업체가 직접 계약한 결제대행사(PG) 정보를 입력합니다. 손님 화면 꼬리말과 오픈 전 체크리스트에 쓰입니다."
      />
      <Notice>
        <p>
          결제 대금은 <b>업체 계좌로 바로</b> 들어가며 소개뱅크를 거치지 않습니다. 소개뱅크는 이용료만 청구합니다.
        </p>
      </Notice>

      <Card title="사업자 정보">
        <FormGrid>
          <Field label="상호">
            <Input defaultValue={P.company} aria-label="상호" />
          </Field>
          <Field label="대표자">
            <Input defaultValue={P.ceo} aria-label="대표자" />
          </Field>
          <Field label="사업자등록번호" help="사이트 생성 때 본사가 입력한 값 · 바꾸려면 본사에 요청">
            <Input defaultValue={P.bizNo} readOnly aria-label="사업자등록번호" />
          </Field>
          <Field label="통신판매업 신고번호">
            <Input defaultValue={P.mailOrder} aria-label="통신판매업 신고번호" />
          </Field>
          <Field label="사업장 주소">
            <Input defaultValue={P.address} aria-label="사업장 주소" />
          </Field>
          <Field label="개인정보보호책임자">
            <Input defaultValue={P.privacyOfficer} aria-label="개인정보보호책임자" />
          </Field>
          <Field label="고객센터 대표 전화">
            <Input defaultValue={P.phone} inputMode="tel" aria-label="고객센터 대표 전화" />
          </Field>
          <Field label="고객센터 이메일">
            <Input type="email" defaultValue={P.email} aria-label="고객센터 이메일" />
          </Field>
          <Field label="반품 주소" help="비어 있으면 오픈 전 체크리스트가 미완료로 남습니다">
            <Input defaultValue={P.returnAddress} aria-label="반품 주소" />
          </Field>
        </FormGrid>
      </Card>

      <Card
        title={
          <>
            결제 설정 (업체 계약 PG) <Badge tone="ok">테스트 결제 성공</Badge>
          </>
        }
      >
        <FormGrid>
          <Field label="PG사">
            <Select options={[P.pg, '업체 계약 PG B', '업체 계약 PG C']} aria-label="PG사" />
          </Field>
          <Field label="PG 상점 아이디 (MID)">
            <Input defaultValue={P.mid} aria-label="PG 상점 아이디" />
          </Field>
          <Field label="PG 비밀 키" help="암호화 저장 · 저장 후에는 다시 볼 수 없고 본사도 볼 수 없습니다">
            <Input type="password" defaultValue={P.secretMasked} readOnly aria-label="PG 비밀 키 (가려짐)" />
          </Field>
        </FormGrid>
        <KV
          items={[
            ['비밀 키 저장', `${P.secretSavedAt} · 업체 관리자`],
            ['마지막 테스트 결제', '2026-11-30 16:25 · 1,000원 승인 후 자동 취소'],
            ['결제 대금 입금', '업체 정산 계좌 (PG 계약서 기준)'],
          ]}
        />
        <BtnRow>
          <Button variant="ghost">새 키 입력</Button>
          <Button variant="ghost">테스트 결제</Button>
          <Button>저장</Button>
        </BtnRow>
        <Help>본사 최고관리자가 이 화면에 들어오면 조회만 할 수 있고, 비밀 키 칸은 보이지 않습니다. 모든 변경은 기록됩니다.</Help>
      </Card>
    </>
  );
}
