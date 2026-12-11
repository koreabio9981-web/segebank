import { ButtonLink } from '@/ui/Button';
import s from '@/ui/mall/catalog.module.css';

export default function ProductNotFound() {
  return (
    <div className={s.empty}>
      <p>없는 상품입니다</p>
      <p>
        <ButtonLink href="/" variant="ghost">
          홈으로
        </ButtonLink>
      </p>
    </div>
  );
}
