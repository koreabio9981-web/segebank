// ACC-03 추천 링크 진입 / 회원가입 시작
import type { Metadata } from 'next';
import { referrerFromPageCookie } from '@/modules/member/server';
import { AccountPage, RefBox } from '@/ui/account/AccountShell';
import { ButtonLink } from '@/ui/Button';
import s from '@/ui/account/account.module.css';

export const metadata: Metadata = { title: '회원가입' };

export default async function SignupStart({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const { ref: refErr } = await searchParams;
  const { referrer, error } = await referrerFromPageCookie();
  const linkProblem =
    refErr === 'invalid'
      ? '추천 링크가 올바르지 않습니다. 링크를 보낸 분께 다시 확인해 주세요.'
      : refErr === 'unavailable'
        ? '지금은 이 추천인으로 가입할 수 없습니다.'
        : error;

  return (
    <AccountPage
      title="회원가입"
      back="/login"
      foot={
        referrer ? (
          <>
            <ButtonLink href="/signup/simple" className={s.full}>
              간편 가입 (휴대폰 인증만, 쇼핑용)
            </ButtonLink>
            <ButtonLink href="/signup/terms" variant="ghost" className={s.full}>
              일반 회원가입 (판매원 등록 가능)
            </ButtonLink>
          </>
        ) : (
          <ButtonLink href="/signup/terms" className={s.full}>
            일반 회원가입 시작
          </ButtonLink>
        )
      }
    >
      {referrer ? (
        <>
          <p className={s.emoji} aria-hidden="true">
            🤝
          </p>
          <h2 className={`${s.title} ${s.center}`}>{referrer.maskedName}님이 소개뱅크에 초대했어요</h2>
          <p className={`${s.sub} ${s.center}`} style={{ marginBottom: 16 }}>
            가입하면 {referrer.maskedName}님이 추천인으로 자동 연결됩니다.
          </p>
          <RefBox code={referrer.code} name={referrer.maskedName} />
        </>
      ) : (
        <>
          <p className={s.emoji} aria-hidden="true">
            👋
          </p>
          <h2 className={`${s.title} ${s.center}`}>소개뱅크 회원가입</h2>
          <p className={`${s.sub} ${s.center}`} style={{ marginBottom: 16 }}>
            약관 동의 → 휴대폰 본인인증 → 아이디·비밀번호 → 추천인 확인 순서로 진행합니다.
          </p>
          {linkProblem ? (
            <p className={s.warn} role="alert">
              {linkProblem} 추천인은 마지막 단계에서 직접 입력할 수 있어요.
            </p>
          ) : null}
        </>
      )}
      <div className={s.box}>
        <h3>가입 방법</h3>
        {referrer ? (
          <div className={s.kv}>
            <span>간편 가입 (소비자 회원)</span>
            <b>휴대폰 인증만 · 쇼핑용</b>
          </div>
        ) : null}
        <div className={s.kv}>
          <span>일반 회원가입</span>
          <b>아이디 생성 · 판매원 등록 가능</b>
        </div>
        <div className={s.kv}>
          <span>포인트 충전</span>
          <b>선택</b>
        </div>
      </div>
      {referrer ? (
        <p className={s.warn}>
          구매는 회원만 할 수 있어요(비회원 주문 없음). 간편 가입은 아이디·비밀번호 없이 휴대폰 본인인증만으로 1분이면 끝나고, 다음 로그인도
          휴대폰 인증으로 합니다. 판매원은 아니며, 나중에 오피스에서 판매원으로 등록할 수 있어요.
        </p>
      ) : null}
      <p className={s.sub}>이 안내에는 수익·소득 금액을 표시하지 않습니다(방문판매법 표시 기준).</p>
    </AccountPage>
  );
}
