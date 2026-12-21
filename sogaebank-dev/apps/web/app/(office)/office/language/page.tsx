import type { Metadata } from 'next';
import { Card } from '@/ui/Card';
import { Button } from '@/ui/Button';
import { PageHead, SampleNote } from '@/ui/kit';
import { Actions, Callout, oc } from '@/ui/office/parts';

export const metadata: Metadata = { title: '언어 변환' };

export default function LanguagePage() {
  return (
    <>
      <SampleNote screen="OFF-공통" />
      <PageHead title="언어 변환" desc="오피스 화면에 쓸 언어를 고릅니다. Choose the language for the office." />
      <Card>
        <form aria-label="언어 선택">
          <div className={oc.langs} role="radiogroup" aria-label="언어">
            <label className={oc.lang}>
              <input type="radio" name="lang" defaultChecked />
              <span>
                <b>한국어</b>
                <small>기본 언어</small>
              </span>
            </label>
            <label className={oc.lang}>
              <input type="radio" name="lang" />
              <span>
                <b>English</b>
                <small>Menu, titles and tabs</small>
              </span>
            </label>
          </div>
          <Actions>
            <Button type="submit">적용</Button>
          </Actions>
        </form>
      </Card>
      <Card title="바뀌는 부분 미리보기 · Preview">
        <dl className={oc.preview}>
          <dt>오피스 홈</dt>
          <dd>Office Home</dd>
          <dt>매출 내역</dt>
          <dd>Sales History</dd>
          <dt>수당 내역</dt>
          <dd>Commission History</dd>
          <dt>출금 신청</dt>
          <dd>Request Withdrawal</dd>
          <dt>바이너리 계보도</dt>
          <dd>Binary Tree</dd>
          <dt>추천 관계도</dt>
          <dd>Referral Tree</dd>
          <dt>내 포인트 지갑</dt>
          <dd>My Point Wallet</dd>
        </dl>
      </Card>
      <Callout tone="info">시안에서는 메뉴·제목·탭만 영어로 바뀝니다. 약관·수당 기준서 등 법적 문서는 한국어 원문이 기준입니다.</Callout>
    </>
  );
}
