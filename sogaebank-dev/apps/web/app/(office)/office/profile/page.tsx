import type { Metadata } from 'next';
import { Card } from '@/ui/Card';
import { ButtonLink } from '@/ui/Button';
import { Badge, Cols, KV, PageHead, SampleNote, Table } from '@/ui/kit';
import { Actions } from '@/ui/office/parts';
import { ME } from '@/mock/office';

export const metadata: Metadata = { title: '개인정보 보기' };

export default function ProfilePage() {
  return (
    <>
      <SampleNote screen="OFF-14" />
      <PageHead title="개인정보 보기" desc="본인 화면이라 이름은 가리지 않습니다. 휴대폰 번호는 가운데를 가려서 보여 드립니다." />
      <Cols>
        <Card title="회원 정보">
          <KV
            items={[
              ['아이디', ME.id],
              ['이름', ME.name],
              ['직급', ME.rank],
              ['휴대폰', ME.phone],
              ['이메일', ME.email],
              ['가입일', ME.joinedAt],
              ['추천인', ME.referrer],
              ['소속', ME.site],
            ]}
          />
        </Card>
        <div>
          <Card title="판매원 정보">
            <KV
              items={[
                ['판매원 번호', ME.distributorNo],
                ['등록일', ME.registeredAt],
                ['후원인 · 배치', `${ME.sponsor} · ${ME.side}`],
              ]}
            />
          </Card>
          <Card title="수당 지급 정보">
            <KV
              items={[
                [
                  '계좌',
                  <>
                    {ME.bank.name} {ME.bank.masked} <Badge tone="ok">확인 완료</Badge>
                  </>,
                ],
                [
                  '주민등록번호',
                  <Badge key="t" tone="ok">
                    등록됨
                  </Badge>,
                ],
              ]}
            />
          </Card>
        </div>
      </Cols>
      <Actions>
        <ButtonLink href="/office/profile-edit">개인정보 수정</ButtonLink>
        <ButtonLink href="/office/password" variant="ghost">
          비밀번호 변경
        </ButtonLink>
        <ButtonLink href="/office/bank" variant="ghost">
          금융정보 수정
        </ButtonLink>
      </Actions>
      <div style={{ height: 16 }} />
      <Card title="동의 내역">
        <Table
          rows={[
            { name: '이용약관', ver: 'v1.2', date: '2026-03-02', opt: '필수' },
            { name: '다단계판매원 등록 계약', ver: 'v1.0', date: '2026-03-02', opt: '필수' },
            { name: '개인정보 수집·이용', ver: 'v1.1', date: '2026-03-02', opt: '필수' },
            { name: '마케팅 정보 수신', ver: 'v1.0', date: '2026-03-02', opt: '선택 · 철회 가능' },
          ]}
          cols={[
            { key: 'name', label: '약관' },
            { key: 'ver', label: '버전' },
            { key: 'date', label: '동의일' },
            { key: 'opt', label: '구분' },
          ]}
        />
      </Card>
    </>
  );
}
