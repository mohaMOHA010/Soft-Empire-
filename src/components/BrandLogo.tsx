interface BrandLogoProps {
  responsiveCompact?: boolean;
  size?: 'navbar' | 'footer' | 'hero';
  align?: 'start' | 'center';
}

export function BrandLogo({
  responsiveCompact = false,
  size = 'navbar',
  align = 'start',
}: BrandLogoProps) {
  const boxSizeClass =
    size === 'footer'
      ? 'h-11 w-11 text-base'
      : size === 'hero'
        ? 'h-12 w-12 text-lg'
        : 'h-10 w-10 text-sm';

  const titleSizeClass =
    size === 'footer'
      ? 'text-lg sm:text-xl'
      : size === 'hero'
        ? 'text-xl sm:text-2xl'
        : 'text-[15px] sm:text-lg';

  const subtitleSizeClass =
    size === 'footer'
      ? 'text-xs'
      : size === 'hero'
        ? 'text-xs sm:text-sm'
        : 'text-[10.5px] sm:text-[11px]';

  return (
    <span
      className={`inline-flex items-center gap-2.5 select-none ${
        align === 'center' ? 'justify-center' : 'justify-start'
      }`}
    >
      <span
        dir="ltr"
        className={`inline-flex shrink-0 items-center justify-center rounded-[12px] border border-[var(--border)] bg-[var(--brand-dark)] font-extrabold tracking-tight text-[var(--accent)] ${boxSizeClass}`}
      >
        SE
      </span>
      <span
        className={`inline-flex flex-col leading-none ${
          align === 'center' ? 'items-center text-center' : 'items-start text-right'
        }`}
      >
        <span
          dir="ltr"
          className={`${titleSizeClass} font-extrabold tracking-tight text-[var(--ink)]`}
        >
          Soft Empire
        </span>
        <span
          className={`${
            responsiveCompact ? 'block' : 'block'
          } mt-1 ${subtitleSizeClass} font-semibold tracking-normal text-[var(--text-muted)]`}
        >
          إمبراطورية السوفت
        </span>
      </span>
    </span>
  );
}
