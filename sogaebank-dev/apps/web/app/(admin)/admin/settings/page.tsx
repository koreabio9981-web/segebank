import type { Metadata } from 'next';
import { Card } from '@/ui/Card';
import { Button } from '@/ui/Button';
import { Field, FormGrid, Input, PageHead, SampleNote, Select, Table, Toolbar, cx } from '@/ui/kit';
import { ConfirmBox, Notice, SmallButton, Switch } from '@/ui/admin/AdminKit';
import { features, holidays, settingsLog } from '@/mock/admin';

export const metadata: Metadata = { title: '운영 설정' };

const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
const dow = (d: string) => WEEK[new Date(`${d}T00:00:00Z`).getUTCDay()];

export default function SettingsPage() {
  return (
    <>
      <SampleNote screen="ADM-19" />
      <PageHead title="운영 설정" desc="사이트 기능 켜기·끄기와 판매자·수당·출금 정책 값을 정합니다. 모든 변경은 감사 기록에 남습니다." />
      <Notice tone="bad" title="2단계 인증 필수">
        모든 관리자 계정은 로그인할 때 2단계 인증(인증 앱 6자리)이 필요합니다. 기능 스위치·정책 값을 저장할 때도 인증 6자리를 한 번 더
        입력합니다.
      </Notice>

      <Card title="사이트 기능">
        {features.map((f) => (
          <Switch
            key={f.key}
            label={f.label}
            code={`features.${f.key}`}
            desc={f.desc}
            on={f.on}
            locked={!!f.lockNote}
            lockNote={f.lockNote}
          />
        ))}
        <FormGrid>
          <Field label="다단계판매업 등록증 번호" help="입력하면 판매원 · 오피스 · 수당 기능을 켤 수 있습니다">
            <Input placeholder="예: 제2027-서울-0000호" />
          </Field>
        </FormGrid>
      </Card>

      <Card title="판매자 정책">
        <FormGrid>
          <Field label="판매 수수료 (%)" help="판매자별 값이 없을 때 쓰는 기본 수수료">
            <Input inputMode="decimal" defaultValue="12" />
          </Field>
          <Field label="입점 승인 방식">
            <Select options={['수동 승인', '자동 승인']} />
          </Field>
          <Field label="상품 등록 시">
            <Select options={['바로 판매', '관리자 검수 후 판매']} />
          </Field>
          <Field label="상품 판매가 상한 (원, 부가세 포함)" help="판매자센터 등록 검사에 바로 적용">
            <Input inputMode="numeric" defaultValue="20,000,000" />
          </Field>
        </FormGrid>
      </Card>

      <Card title="수당 정산 · 출금 정책">
        <FormGrid>
          <Field label="원천징수율 (%)" help="소득세 3% + 지방소득세 0.3% · 세법 기준">
            <Input defaultValue="3.3" readOnly />
          </Field>
          <Field label="최소 출금액 (원)" help="1,000원 단위 · 유보율 10% · 정산 00:30">
            <Input inputMode="numeric" defaultValue="10,000" />
          </Field>
          <Field label="출금 자동 승인 상한 (원)" help="이 금액 이하 + 최근 30일 이상치 없음">
            <Input inputMode="numeric" defaultValue="1,000,000" />
          </Field>
          <Field label="이상치 기준" help="하루 수당이 직전 30일 평균의 몇 배일 때 알릴지">
            <Input inputMode="decimal" defaultValue="5" />
          </Field>
        </FormGrid>
      </Card>

      <Card title="로그인 상태 유지">
        <FormGrid>
          <Field label="회원 로그인 상태 유지 기간" help="로그인 화면의 '로그인 상태 유지'를 고른 회원에게 적용 · 관리자 계정은 항상 꺼짐">
            <Select options={['끔 (매번 로그인)', '7일', '14일 (현재 값)', '30일']} defaultValue="14일 (현재 값)" />
          </Field>
        </FormGrid>
        <p className={cx.muted}>
          시안 화면입니다. 지금 실제 로그인 기능은 14일로 고정되어 있고, 이 설정 칸과는 아직 연결되어 있지 않습니다.
        </p>
      </Card>

      <Card title="계보도 표시">
        <FormGrid>
          <Field label="처음 보기" help="오피스 · 관리자 계보도를 열었을 때">
            <Select options={['수직 트리', '가로 트리', '목록']} defaultValue="수직 트리" />
          </Field>
          <Field label="처음 단계" help="1~20단계 또는 전체">
            <Select options={[...Array.from({ length: 20 }, (_, i) => `${i + 1}단계까지`), '전체']} defaultValue="3단계까지" />
          </Field>
          <Field label="바이너리 빈자리 칸" help="회원마다 좌·우 2자리를 다 보여 줄지">
            <Select options={['보기', '숨기기']} defaultValue="보기" />
          </Field>
        </FormGrid>
        <Switch label="칸에 아이디 표시" code="tree.show.id" desc="회원 칸에 아이디를 보여 줍니다" on />
        <Switch label="칸에 직급 표시" code="tree.show.rank" desc="판매원 · 실버 · 골드 · 플래티넘 · 다이아몬드" on />
        <Switch label="칸에 PV 표시" code="tree.show.pv" desc="추천 관계도는 직전 30일, 바이너리는 누적 실적" on />
        <Switch label="칸에 상태 표시" code="tree.show.status" desc="정지 회원 표시" on />
        <p className={cx.muted}>시안 화면입니다. 실제 계보도 화면과는 아직 연결되어 있지 않습니다.</p>
      </Card>

      <Card title="공휴일 (발송 기한 계산)">
        <p className={cx.muted}>발송 기한 = 결제일 + 영업일 3일(주말·공휴일 제외). 공휴일 목록은 매년 관리자가 확인해야 합니다.</p>
        <Toolbar>
          <Input type="date" aria-label="날짜" />
          <Input placeholder="이름 (예: 신정)" aria-label="공휴일 이름" />
          <Button variant="ghost">추가</Button>
        </Toolbar>
        <Table
          cols={[
            { key: 'date', label: '날짜' },
            { key: 'dow', label: '요일', render: (r) => dow(r.date) },
            { key: 'name', label: '이름' },
            { key: 'act', label: '', render: () => <SmallButton danger>삭제</SmallButton> },
          ]}
          rows={holidays.map((h) => ({ ...h }))}
        />
      </Card>

      <ConfirmBox title="설정 저장" action="설정 저장" totp danger={false}>
        바뀐 값은 저장 즉시 적용됩니다. 기능 스위치는 회원 화면에 바로 반영되니 공지 후 바꾸세요.
      </ConfirmBox>

      <Card title="변경 이력">
        <Table
          cols={[
            { key: 'at', label: '일시' },
            { key: 'item', label: '항목' },
            { key: 'change', label: '전 → 후' },
            { key: 'by', label: '처리자' },
          ]}
          rows={settingsLog.map((l) => ({ ...l }))}
        />
      </Card>
    </>
  );
}
