'use client';
/* 약관 동의 목록 (ACC-04, ACC-18): 전체 동의 · 필수/선택 · [보기] 시트. 현재 약관은 GET /api/terms/current */
import { useEffect, useState } from 'react';
import { Button } from '../Button';
import { call } from './api';
import s from './account.module.css';

type Terms = { id: number; kind: string; version: string; body: string; effectiveFrom: string };
type Row = { kind: string; title: string; required: boolean; terms: Terms | null };

export type Agreements = { termsId: number; agreed: boolean }[];

export function useSignupTerms() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const load = async () => {
    setFailed(false);
    const r = await call<{ signup: Row[] }>('/api/terms/current');
    if (!r.ok || r.data.signup.some((x) => x.required && !x.terms)) {
      setFailed(true);
      return;
    }
    setRows(r.data.signup.filter((x) => x.terms));
  };
  useEffect(() => {
    void load();
  }, []);
  const requiredOk = !!rows && rows.every((x) => !x.required || checked[x.kind]);
  const agreements: Agreements = (rows ?? []).map((x) => ({ termsId: x.terms!.id, agreed: !!checked[x.kind] }));
  return { rows, failed, reload: load, checked, setChecked, requiredOk, agreements };
}

export function TermsChecklist({ t, showErrors, note }: { t: ReturnType<typeof useSignupTerms>; showErrors?: boolean; note?: string }) {
  const [view, setView] = useState<Row | null>(null);
  if (t.failed)
    return (
      <div className={s.box}>
        <p className={s.bad}>약관을 불러오지 못했습니다.</p>
        <Button variant="ghost" onClick={() => void t.reload()}>
          다시 시도
        </Button>
      </div>
    );
  if (!t.rows)
    return (
      <div className={s.box}>
        <p className={s.sub}>약관을 불러오는 중…</p>
      </div>
    );
  const all = t.rows.every((x) => t.checked[x.kind]);
  const setAll = (v: boolean) => t.setChecked(Object.fromEntries(t.rows!.map((x) => [x.kind, v])));
  return (
    <div className={s.box}>
      <div className={`${s.chk} ${s.chkAll}`}>
        <label>
          <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} />
          <span>전체 동의</span>
        </label>
      </div>
      {t.rows.map((x) => (
        <div key={x.kind} className={`${s.chk} ${showErrors && x.required && !t.checked[x.kind] ? s.chkBad : ''}`}>
          <label>
            <input
              type="checkbox"
              checked={!!t.checked[x.kind]}
              onChange={(e) => t.setChecked({ ...t.checked, [x.kind]: e.target.checked })}
            />
            <span>
              ({x.required ? '필수' : '선택'}) {x.title}
            </span>
          </label>
          <button type="button" className={s.view} onClick={() => setView(x)} aria-label={`${x.title} 보기`}>
            보기
          </button>
        </div>
      ))}
      {note ? (
        <p className={s.sub} style={{ marginTop: 8 }}>
          {note}
        </p>
      ) : null}
      {view?.terms ? (
        <div className={s.sheetBack} role="presentation" onClick={() => setView(null)}>
          <div className={s.sheet} role="dialog" aria-modal="true" aria-labelledby="terms-title" onClick={(e) => e.stopPropagation()}>
            <h2 id="terms-title" style={{ fontSize: 17 }}>
              {view.title}
            </h2>
            <p className={s.sub}>
              버전 {view.terms.version} · 시행일 {view.terms.effectiveFrom.slice(0, 10)}
            </p>
            <div className={s.sheetBody}>{view.terms.body}</div>
            <Button
              className={s.full}
              onClick={() => {
                t.setChecked({ ...t.checked, [view.kind]: true });
                setView(null);
              }}
            >
              동의하고 닫기
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
