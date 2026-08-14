import Link from 'next/link';

type BrandProps = {
  href?: string;
  variant?: 'wordmark' | 'hero';
  className?: string;
};

export function CipherBrand({ href = '/', variant = 'wordmark', className }: BrandProps) {
  const isHero = variant === 'hero';
  const mark = (
    <span className={`cipher-brand cipher-brand-${isHero ? 'hero' : 'wordmark'} ${className ?? ''}`.trim()}>
      <img src="/brand/cipher-mark.svg" alt="" />
      {isHero ? <span className="cipher-brand-title">Cipher</span> : 'Cipher'}
    </span>
  );

  if (!href) return mark;

  return (
    <Link href={href} className="cipher-brand-link" aria-label="Cipher home">
      {mark}
    </Link>
  );
}
