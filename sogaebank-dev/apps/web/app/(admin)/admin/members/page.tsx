import type { Metadata } from 'next';
import { Card } from '@/ui/Card';
import { Button } from '@/ui/Button';
import { Badge, Field, Input, KV, PageHead, Pager, SampleNote, Select, Stats, Table, Toolbar, cx, num, won, type Tone } from '@/ui/kit';
import { ConfirmBox, SmallButton, TextLink, ax } from '@/ui/admin/AdminKit';
import { members, type MemberStatus, type Rank } from '@/mock/admin';

export const metadata: Metadata = { title: '회원 관리' };

const stTone: Record<MemberStatus, Tone> = { 정상: 'ok', 정지: 'bad', 탈퇴: 'sub' };
const rankTone: Record<Rank, Tone> = { 판매원: 'sub', 실버: 'sub', 골드: 'warn', 플래티넘: 'pri', 다이아몬드: 'acc' };

export default function MembersPage() {
  const pick = members.find((m) => m.id === 'sg10418')!;
  return (
    <>
      <SampleNote screen="ADM-08" />
      <PageHead
        title="회원 관리"
        desc="회원을 찾아 직급·상태를 확인하고 정지·해제합니다. 이름·연락처는 가려서 보이며, 엑셀 명부도 가린 값으로 내려받습니다."
        actions={<Button variant="ghost">엑셀 내려받기</Button>}
      />
      <Stats
        items={[
          { label: '전체 회원', value: `${num(9_268)}명` },
          { label: '판매원', value: `${num(1_204)}명`, tone: 'pri' },
          { label: '유료회원', value: `${num(856)}명` },
          { label: '정지', value: `${num(7)}명`, tone: 'bad' },
        ]}
      />
      <Card title="회원 목록">
        <form role="search">
          <Toolbar>
            <Field label="검색어">
              <Input placeholder="아이디 또는 이름" />
            </Field>
            <Field label="직급">
              <Select options={['전체 직급', '다이아몬드', '플래티넘', '골드', '실버', '판매원']} />
            </Field>
            <Field label="상태">
              <Select options={['전체 상태', '정상', '정지', '탈퇴']} />
            </Field>
            <Field label="회원 구분">
              <Select options={['전체', '일반 회원', '판매원', '유료회원']} />
            </Field>
            <Field label="&nbsp;">
              <Button type="submit">검색</Button>
            </Field>
          </Toolbar>
        </form>
        <Table
          cols={[
            { key: 'id', label: '아이디', render: (r) => <b>{r.id}</b> },
            { key: 'name', label: '이름' },
            { key: 'kind', label: '구분' },
            { key: 'rank', label: '직급', render: (r) => <Badge tone={rankTone[r.rank]}>{r.rank}</Badge> },
            { key: 'sponsor', label: '추천인' },
            { key: 'sales', label: '누적 매출', align: 'num', render: (r) => won(r.sales) },
            { key: 'pv', label: 'PV', align: 'num', render: (r) => num(r.pv) },
            { key: 'joined', label: '가입일' },
            { key: 'status', label: '상태', render: (r) => <Badge tone={stTone[r.status]}>{r.status}</Badge> },
            {
              key: 'act',
              label: '관리',
              render: (r) => (
                <div className={ax.btnRow}>
                  <SmallButton>직급 이력</SmallButton>
                  {r.status === '정상' ? <SmallButton danger>정지</SmallButton> : null}
                  {r.status === '정지' ? <SmallButton variant="primary">해제</SmallButton> : null}
                </div>
              ),
            },
          ]}
          rows={members.map((m) => ({ ...m }))}
          empty="조건에 맞는 회원이 없습니다"
        />
        <Pager page={1} pages={20} />
      </Card>

      <Card title={`회원 상세: ${pick.name} (${pick.id})`}>
        <KV
          items={[
            ['판매원 등록번호', 'D-2026-00418'],
            ['직급 · 수당 자격', `${pick.rank} · ${pick.qualified ? '있음' : '없음'}`],
            ['후원인 · 위치', 'sg10105 · 왼쪽'],
            ['직전 30일 PV', '312,727 PV'],
            ['지갑 잔액', '출금 가능 1,310,000원 · 정산 대기 128,400원'],
            ['주민번호 등록', '○ (값은 보이지 않음)'],
            ['계좌', '카카오 ****6610'],
            ['개인몰', 'jwoo-life.sogaebank.com'],
            [
              '계보 보기',
              <TextLink key="t" href="/admin/tree">
                계보도에서 보기
              </TextLink>,
            ],
          ]}
        />
        <p className={cx.muted}>직급은 매월 1일 전월 말 기준 누적 소실적 PV로 자동 판정되며 내려가지 않습니다.</p>
        <Field label="정지 사유" help="5~500자. 회원에게 알림으로 보냅니다.">
          <textarea className={ax.textarea} placeholder="예: 허위 소득 표현으로 판매원을 모집해 정지합니다." />
        </Field>
        <ConfirmBox title={`${pick.id} 회원을 정지합니다`} action="회원 정지">
          정지하면 로그인·주문·출금 신청이 막히고 개인몰도 닫힙니다. 진행 중인 출금은 보류로 바뀌고, 수당은 정지 기간 동안 계산하지
          않습니다.
        </ConfirmBox>
      </Card>
    </>
  );
}
