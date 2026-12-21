import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { sgbMerge, canon } from '../merge.mjs';

const base = { sellers: [{ id: 'S1', st: '대기' }, { id: 'S2', st: '대기' }], notices: [{ t: 'a' }], settings: { fee: 3.3, cap: 100 } };
const clone = v => JSON.parse(JSON.stringify(v));

test('서로 다른 곳을 고치면 둘 다 살아남음', () => {
  const mine = clone(base); mine.sellers[0].st = '승인';
  const theirs = clone(base); theirs.settings.cap = 200;
  const r = sgbMerge(base, mine, theirs);
  assert.equal(r.sellers[0].st, '승인'); assert.equal(r.settings.cap, 200);
});
test('id 목록: 양쪽이 각각 추가한 항목이 모두 남음', () => {
  const mine = clone(base); mine.sellers.unshift({ id: 'S3', st: '대기' });
  const theirs = clone(base); theirs.sellers.unshift({ id: 'S4', st: '대기' });
  assert.deepEqual(sgbMerge(base, mine, theirs).sellers.map(s => s.id).sort(), ['S1', 'S2', 'S3', 'S4']);
});
test('같은 항목의 다른 칸을 고치면 칸별로 합침', () => {
  const mine = clone(base); mine.sellers[1].st = '승인';
  const theirs = clone(base); theirs.sellers[1].memo = '서류 확인';
  assert.deepEqual(sgbMerge(base, mine, theirs).sellers[1], { id: 'S2', st: '승인', memo: '서류 확인' });
});
test('삭제: 내가 지운 항목은 지워지고, 남이 고친 항목은 살림', () => {
  const mine = clone(base); mine.sellers = mine.sellers.filter(s => s.id !== 'S1');
  assert.equal(sgbMerge(base, mine, clone(base)).sellers.length, 1);
  const theirs = clone(base); theirs.sellers[0].st = '반려';
  assert.ok(sgbMerge(base, mine, theirs).sellers.some(s => s.id === 'S1' && s.st === '반려'));
});
test('id 없는 목록: 남이 추가한 항목을 앞에 붙임', () => {
  const mine = clone(base); mine.notices.unshift({ t: 'mine' });
  const theirs = clone(base); theirs.notices.unshift({ t: 'theirs' });
  assert.deepEqual(sgbMerge(base, mine, theirs).notices.map(n => n.t), ['theirs', 'mine', 'a']);
});
test('같은 값을 둘 다 고치면 나중에 저장한 사람(mine) 우선', () => {
  const mine = clone(base); mine.settings.fee = 5;
  const theirs = clone(base); theirs.settings.fee = 7;
  assert.equal(sgbMerge(base, mine, theirs).settings.fee, 5);
});
test('칸 순서만 다른 경우는 바뀐 것으로 보지 않음', () => {
  const reordered = { settings: { cap: 100, fee: 3.3 }, notices: [{ t: 'a' }], sellers: base.sellers };
  assert.equal(canon(reordered), canon(base));
  const theirs = clone(base); theirs.settings.cap = 300;
  assert.equal(sgbMerge(base, reordered, theirs).settings.cap, 300);
});
test('화면 쪽 common.js 의 병합 코드와 서버 코드가 같음', () => {
  const body = f => { const m = /function sgbMerge\(base, mine, theirs\) \{([\s\S]*?)\n\}/.exec(f); return m[1].replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ''); };
  const srv = fs.readFileSync(new URL('../merge.mjs', import.meta.url), 'utf8');
  const cli = fs.readFileSync(new URL('../../mockup/assets/common.js', import.meta.url), 'utf8');
  assert.equal(body(cli), body(srv));
});
