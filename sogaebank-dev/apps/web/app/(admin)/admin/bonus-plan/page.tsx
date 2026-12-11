import type { Metadata } from 'next';
import { Card } from '@/ui/Card';
import { Badge, Field, FormGrid, Input, PageHead, SampleNote, Table, cx } from '@/ui/kit';
import { ConfirmBox, Notice, ax } from '@/ui/admin/AdminKit';
import { noticeLog, planDiff, planVersions } from '@/mock/admin';

export const metadata: Metadata = { title: '수당 규정 버전' };

const tone = { 적용중: 'ok', 예약: 'warn', 이력: 'sub' } as const;

export default function BonusPlanPage() {
  return (
    <>
      <SampleNote screen="ADM-13" />
      <PageHead
        title="수당 규정 버전"
        desc="후원수당 기준서의 버전과 효력일을 관리합니다. 바꾸는 내용은 통지일로부터 3개월이 지나야 적용됩니다(기준서 제17조)."
      />
      <Card title="수당 기준서 버전">
        <Table
          cols={[
            { key: 'ver', label: '버전', render: (r) => <b>{r.ver}</b> },
            { key: 'effective', label: '효력일' },
            { key: 'notice', label: '통지' },
            { key: 'status', label: '상태', render: (r) => <Badge tone={tone[r.status]}>{r.status}</Badge> },
          ]}
          rows={planVersions.map((v) => ({ ...v }))}
        />
      </Card>

      <Card title="변경 비교: v1.0 → v1.1">
        <Table
          cols={[
            { key: 'item', label: '항목' },
            {
              key: 'before',
              label: 'v1.0 (적용중)',
              render: (r) => (
                <span className={r.before !== r.after && !r.after.includes('변경 없음') ? ax.diffOld : undefined}>{r.before}</span>
              ),
            },
            {
              key: 'after',
              label: 'v1.1 (예약)',
              render: (r) => <span className={r.after.includes('변경 없음') ? cx.muted : ax.diffNew}>{r.after}</span>,
            },
          ]}
          rows={planDiff.map((d) => ({ ...d }))}
        />
        <Notice title="시뮬레이터 검증">
          v1.1 설정값으로 최근 90일 주문을 다시 계산한 예상 지급률은 23.4%입니다(연간 한도 35%). 예상치이며 실제 지급률과 다를 수 있습니다.
        </Notice>
      </Card>

      <Card title="새 버전 예약">
        <FormGrid>
          <Field label="버전">
            <Input placeholder="예: v1.2" />
          </Field>
          <Field label="효력일" help="통지일로부터 3개월 이상 뒤 (2027-03-11 이후)">
            <Input type="date" defaultValue="2027-03-15" />
          </Field>
          <Field label="시스템 설정값" help="JSON 파일 올리기 또는 항목별 편집">
            <Input type="file" accept="application/json" />
          </Field>
        </FormGrid>
        <Field label="변경 내용 (판매원에게 통지되는 문구)">
          <textarea className={ax.textarea} placeholder="바뀌는 항목과 이유를 쉬운 말로 적어 주세요." />
        </Field>
        <ConfirmBox title="예약하고 전체 판매원에게 통지합니다" action="예약 · 전체 판매원 통지" totp danger={false}>
          1,204명에게 알림톡(실패 시 문자)으로 보냅니다. 통지 후에는 효력일을 앞당길 수 없고, 3개월 미만이면 저장되지 않습니다.
        </ConfirmBox>
      </Card>

      <Card title="통지 기록">
        <Table
          cols={[
            { key: 'at', label: '일시' },
            { key: 'target', label: '대상' },
            { key: 'method', label: '방법' },
            { key: 'result', label: '결과' },
          ]}
          rows={noticeLog.map((n) => ({ ...n }))}
        />
      </Card>
    </>
  );
}
