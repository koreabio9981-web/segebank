import type { Metadata } from 'next';
import { Card } from '@/ui/Card';
import { Button } from '@/ui/Button';
import { Field, Input, PageHead, SampleNote, Table, Toolbar, cx, num } from '@/ui/kit';
import { SmallButton, ax } from '@/ui/admin/AdminKit';
import { categories } from '@/mock/admin';

export const metadata: Metadata = { title: '카테고리' };

export default function CategoriesPage() {
  const rows = categories.map((c, i) => ({ ...c, order: i + 1 }));
  return (
    <>
      <SampleNote screen="ADM-06" />
      <PageHead title="카테고리" desc="몰 카테고리 줄의 순서와 이름을 관리합니다. 저장하면 몰에 바로 반영됩니다." />
      <Card title="카테고리 관리">
        <Toolbar>
          <Field label="새 카테고리 이름">
            <Input placeholder="새 카테고리 이름" />
          </Field>
          <Field label="&nbsp;">
            <Button>추가</Button>
          </Field>
        </Toolbar>
        <Table
          cols={[
            { key: 'order', label: '순서', align: 'center' },
            { key: 'name', label: '이름', render: (r) => <b>{r.name}</b> },
            { key: 'products', label: '상품 수', align: 'num', render: (r) => num(r.products) },
            {
              key: 'move',
              label: '순서 바꾸기',
              render: (r) => (
                <span className={ax.order}>
                  <button type="button" disabled={r.order === 1} aria-label={`${r.name} 위로`}>
                    ↑
                  </button>
                  <button type="button" disabled={r.order === rows.length} aria-label={`${r.name} 아래로`}>
                    ↓
                  </button>
                </span>
              ),
            },
            {
              key: 'act',
              label: '관리',
              render: (r) => (
                <div className={ax.btnRow}>
                  <SmallButton>이름 변경</SmallButton>
                  {r.products === 0 ? <SmallButton danger>삭제</SmallButton> : <span className={cx.muted}>상품이 있어 삭제 불가</span>}
                </div>
              ),
            },
          ]}
          rows={rows}
        />
        <div className={ax.btnRow} style={{ marginTop: 12 }}>
          <Button>순서 저장</Button>
        </div>
      </Card>
    </>
  );
}
