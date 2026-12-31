import type { ButtonHTMLAttributes, ReactNode } from 'react';

type TactileVariant = 'terracotta' | 'pine' | 'paper' | 'brass' | 'crimson' | 'emerald';
type TactileSize = 'sm' | 'md' | 'lg';

interface TactileButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: TactileVariant;
  size?: TactileSize;
  fullWidth?: boolean;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<TactileVariant, string> = {
  terracotta:
    'bg-[#C84B31] text-[#FFFDF8] border-[#1B1917] border-b-[#7A2918] hover:bg-[#B8422A] dark:bg-[#E07A5F] dark:text-[#141916] dark:border-[#080B09] dark:border-b-[#8F3F2A] dark:hover:bg-[#E88970]',
  pine:
    'bg-[#1B4332] text-[#FFFDF8] border-[#1B1917] border-b-[#0D241B] hover:bg-[#23533E] dark:bg-[#2D6A4F] dark:text-[#F3EDE2] dark:border-[#080B09] dark:border-b-[#133526] dark:hover:bg-[#367C5D]',
  paper:
    'bg-[#FFFDF8] text-[#1B1917] border-[#1B1917] border-b-[#1B1917] hover:bg-[#F4EFE4] dark:bg-[#262F2B] dark:text-[#F3EDE2] dark:border-[#F3EDE2]/35 dark:border-b-[#080B09] dark:hover:bg-[#2F3B36]',
  brass:
    'bg-[#D99126] text-[#1B1917] border-[#1B1917] border-b-[#8B590F] hover:bg-[#C9841F] dark:bg-[#E5A93D] dark:text-[#141916] dark:border-[#080B09] dark:border-b-[#946616]',
  crimson:
    'bg-[#A63232] text-[#FFFDF8] border-[#1B1917] border-b-[#681C1C] hover:bg-[#912B2B] dark:bg-[#DF6B6B] dark:text-[#141916] dark:border-[#080B09] dark:border-b-[#8A3434]',
  emerald:
    'bg-[#246A4F] text-[#FFFDF8] border-[#1B1917] border-b-[#123D2D] hover:bg-[#1E5B43] dark:bg-[#4EA882] dark:text-[#141916] dark:border-[#080B09] dark:border-b-[#225942]',
};

const SIZE_CLASSES: Record<TactileSize, string> = {
  sm: 'px-3 py-1.5 text-xs rounded-xl border border-b-[3px] gap-1.5',
  md: 'px-4 py-2.5 text-sm rounded-xl border-[1.5px] border-b-4 gap-2',
  lg: 'px-5 py-3 text-sm rounded-2xl border-[1.5px] border-b-4 gap-2',
};

export function TactileButton({
  variant = 'terracotta',
  size = 'md',
  fullWidth = false,
  className = '',
  disabled,
  children,
  ...rest
}: TactileButtonProps) {
  return (
    <button
      {...rest}
      disabled={disabled}
      className={`btn-tactile inline-flex cursor-pointer items-center justify-center font-semibold tracking-tight select-none transition active:border-b-[1px] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:translate-y-0 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${fullWidth ? 'w-full' : ''} ${className}`}
    >
      {children}
    </button>
  );
}
