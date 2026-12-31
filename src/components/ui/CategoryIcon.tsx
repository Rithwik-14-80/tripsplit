import { BedDouble, Car, Compass, ShoppingBag, Ticket, Utensils } from 'lucide-react';
import type { ExpenseCategory } from '../../types';
import { CATEGORY_META } from '../../utils/format';

export function CategoryIcon({
  category,
  className = 'h-4 w-4',
}: {
  category: ExpenseCategory;
  className?: string;
}) {
  switch (category) {
    case 'food':
      return <Utensils className={className} />;
    case 'stay':
      return <BedDouble className={className} />;
    case 'transport':
      return <Car className={className} />;
    case 'tickets':
      return <Ticket className={className} />;
    case 'shopping':
      return <ShoppingBag className={className} />;
    case 'misc':
    default:
      return <Compass className={className} />;
  }
}

/**
 * Category ink stamp badge — styled like a travel ledger rubber stamp.
 */
export function CategoryBadge({
  category,
  showLabel = false,
  size = 'md',
}: {
  category: ExpenseCategory;
  showLabel?: boolean;
  size?: 'sm' | 'md';
}) {
  const meta = CATEGORY_META[category] ?? CATEGORY_META.misc;
  const dims = size === 'sm' ? 'h-8 w-8 rounded-lg' : 'h-10 w-10 rounded-xl';
  const iconSize = size === 'sm' ? 'h-4 w-4' : 'h-5 w-5';

  if (showLabel) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-md border border-current/30 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-[0.06em] uppercase ${meta.bgClass} ${meta.textClass} ${meta.darkBgClass} ${meta.darkTextClass}`}
      >
        <CategoryIcon category={category} className="h-3 w-3" />
        {meta.label}
      </span>
    );
  }

  return (
    <div
      className={`flex shrink-0 items-center justify-center border border-current/35 ${dims} ${meta.bgClass} ${meta.textClass} ${meta.darkBgClass} ${meta.darkTextClass}`}
      aria-label={meta.label}
    >
      <CategoryIcon category={category} className={iconSize} />
    </div>
  );
}
