import type { Metadata } from 'next';
import { Badge, PageHead, SampleNote, Stats, Table, type Col, type Tone } from '@/ui/kit';
import { Card } from '@/ui/Card';
import { Button } from '@/ui/Button';
import { Help, frCx as f } from '@/ui/franchise/parts';
import { DOMAINS, type DomainRow as D } from '@/mock/franchise';

export const metadata: Metadata = { title: '도메인·인증서' };

const dnsTone: Record<D['dns'], Tone> = { 정상: 'ok', '확인 중': 'warn', 실패: 'bad', '-': 'sub' };
const sslTone: Record<D['ssl'], Tone> = { 정상: 'ok', 발급대기: 'warn', 만료임박: 'bad', 실패: 'bad' };
const cols: Col<D>[] = [
  { key: 'tenant', label: '업체', render: (r) => <b>{r.tenant}</b> },
  { key: 'sub', label: '하위 주소' },
  { key: 'domain', label: '자기 도메인' },
  { key: 'dns', label: 'DNS 연결', render: (r) => (r.dns === '-' ? '-' : <Badge tone={dnsTone[r.dns]}>{r.dns}</Badge>) },
  { key: 'ssl', label: '인증서(SSL)', render: (r) => <Badge tone={sslTone[r.ssl]}>{r.ssl}</Badge> },
  { key: 'expires', label: '만료일', render: (r) => (r.soon ? <span className={f.dangerText}>{r.expires}</span> : r.expires) },
  {
    key: 'act',
    label: '처리',
    render: (r) =>
      r.ssl === '정상' && r.dns !== '실패' ? (
        '-'
      ) : (
        <span className={f.inlineBtns}>
          {r.dns === '실패' || r.dns === '확인 중' ? (
            <Button variant="ghost" className={f.small}>
              다시 확인
            </Button>
          ) : null}
          {r.ssl !== '발급대기' ? <Button className={f.small}>재발급</Button> : null}
        </span>
      ),
  },
];

export default function FrPlatformDomains() {
  const n = (fn: (d: D) => boolean) => DOMAINS.filter(fn).length;
  return (
    <>
      <SampleNote screen="PLT-03" />
      <PageHead
        title="도메인·인증서"
        desc="업체별 하위 주소·자기 도메인의 DNS 연결과 보안 인증서(주소창 자물쇠) 상태를 보고 문제를 처리합니다."
      />
      <Stats
        items={[
          { label: '연결된 주소', value: `${DOMAINS.length}개` },
          { label: '자기 도메인 정상', value: `${n((d) => d.dns === '정상')}개`, tone: 'pri' },
          { label: '확인 중·발급대기', value: `${n((d) => d.dns === '확인 중' || d.ssl === '발급대기')}개` },
          { label: '만료 30일 이내·실패', value: `${n((d) => d.soon || d.ssl === '실패')}개`, tone: 'bad' },
        ]}
      />
      <Card title="도메인 · 보안 인증서 상태">
        <Table cols={cols} rows={DOMAINS} />
        <Help>
          인증서는 만료 30일 전부터 자동 갱신을 시도하고, 실패하면 이 표에 빨갛게 표시됩니다. 만료일이 30일 이내면 빨간 굵은 글씨입니다.
        </Help>
      </Card>
      <Card title="자기 도메인 연결 안내 (업체에게 보내는 내용)">
        <ol className={f.ol}>
          <li>도메인을 산 곳의 관리 화면에서 아래 CNAME 기록을 추가합니다.</li>
          <li>최대 24시간 뒤 자동으로 확인되고, 확인되면 보안 인증서가 자동 발급됩니다.</li>
          <li>인증서는 만료 전에 자동 갱신됩니다. 도메인 자체의 기간 연장은 업체가 직접 합니다.</li>
        </ol>
        <div className={f.dns} aria-label="추가할 DNS 기록">
          <b>종류</b>
          <b>이름</b>
          <b>값</b>
          <span>CNAME</span>
          <span>www</span>
          <span className={f.mono}>abcmall.sogaebank.com</span>
        </div>
        <Help>
          루트 도메인(<code>abcmall.example.com</code>)은 업체 DNS가 CNAME 평탄화(ALIAS)를 지원해야 합니다. 지원하지 않으면 <code>www</code>{' '}
          주소로만 연결합니다(확인 필요).
        </Help>
      </Card>
    </>
  );
}
