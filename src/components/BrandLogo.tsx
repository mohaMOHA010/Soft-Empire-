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
  const titleSizeClass =
    size === 'footer'
      ? 'text-xl sm:text-2xl'
      : size === 'hero'
        ? 'text-2xl sm:text-3xl'
        : 'text-lg sm:text-xl';

  const subtitleSizeClass =
    size === 'footer'
      ? 'text-xs sm:text-[13px]'
      : size === 'hero'
        ? 'text-xs sm:text-sm'
        : 'text-[10.5px] sm:text-[11px]';

  return (
    <span
      className={`inline-flex flex-col leading-none select-none ${
        align === 'center' ? 'items-center text-center' : 'items-start text-right'
      }`}
    >
      <span
        dir="ltr"
        style={{ fontFamily: '"Space Grotesk", "Cairo", sans-serif' }}
        className={`${titleSizeClass} font-bold tracking-tight bg-gradient-to-r from-[#FFFFFF] via-[#60A5FA] to-[#22D3EE] bg-clip-text text-transparent drop-shadow-[0_0_14px_rgba(47,107,255,0.55)]`}
      >
        Soft Empire
      </span>
      <span
        style={{ fontFamily: '"Tajawal", "Cairo", sans-serif' }}
        className={`${
          responsiveCompact ? 'hidden sm:block' : 'block'
        } mt-1 ${subtitleSizeClass} font-bold tracking-normal bg-gradient-to-l from-[#93C5FD] to-[#22D3EE] bg-clip-text text-transparent drop-shadow-[0_0_10px_rgba(34,211,238,0.35)]`}
      >
        إمبراطورية السوفت
      </span>
    </span>
  );
}
