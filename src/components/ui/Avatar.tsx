import { getInitials } from '../../utils/format';

export function Avatar({
  name,
  color = '#1B4332',
  size = 'md',
}: {
  name: string;
  color?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}) {
  const sizeClass =
    size === 'xs'
      ? 'h-6 w-6 text-[9px] border'
      : size === 'sm'
        ? 'h-8 w-8 text-[11px] border-[1.5px]'
        : size === 'lg'
          ? 'h-12 w-12 text-sm border-2'
          : 'h-9 w-9 text-xs border-[1.5px]';

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full border-[#1B1917]/80 font-mono font-semibold text-[#FFFDF8] dark:border-[#F3EDE2]/35 ${sizeClass}`}
      style={{
        backgroundColor: color,
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.25)',
      }}
      aria-hidden="true"
    >
      {getInitials(name)}
    </span>
  );
}
