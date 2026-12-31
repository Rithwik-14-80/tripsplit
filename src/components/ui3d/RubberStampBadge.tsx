import { motion } from 'framer-motion';
import { useMotionSettings } from './MotionContext';

type StampTone = 'emerald' | 'crimson' | 'brass' | 'pine';

const TONE_CLASSES: Record<StampTone, string> = {
  emerald:
    'border-[#246A4F] text-[#246A4F] bg-[#246A4F]/6 dark:border-[#4EA882] dark:text-[#4EA882] dark:bg-[#4EA882]/10',
  crimson:
    'border-[#A63232] text-[#A63232] bg-[#A63232]/6 dark:border-[#DF6B6B] dark:text-[#DF6B6B] dark:bg-[#DF6B6B]/10',
  brass:
    'border-[#A86D14] text-[#8A5810] bg-[#D99126]/10 dark:border-[#E5A93D] dark:text-[#E5A93D] dark:bg-[#E5A93D]/10',
  pine:
    'border-[#1B4332] text-[#1B4332] bg-[#1B4332]/6 dark:border-[#7BC4A3] dark:text-[#7BC4A3] dark:bg-[#7BC4A3]/10',
};

interface RubberStampBadgeProps {
  label: string;
  sublabel?: string;
  tone?: StampTone;
  size?: 'sm' | 'md';
  animate?: boolean;
  className?: string;
}

/**
 * 3D rubber ink stamp that slams onto a ticket surface with spring rebound.
 */
export function RubberStampBadge({
  label,
  sublabel,
  tone = 'emerald',
  size = 'md',
  animate = true,
  className = '',
}: RubberStampBadgeProps) {
  const { reducedMotion } = useMotionSettings();
  const shouldAnimate = animate && !reducedMotion;

  return (
    <motion.div
      initial={
        shouldAnimate
          ? { scale: 2.35, rotate: -18, opacity: 0, z: 120 }
          : false
      }
      animate={{ scale: 1, rotate: -6, opacity: 0.94, z: 0 }}
      transition={{
        type: 'spring',
        stiffness: 460,
        damping: 22,
        mass: 0.8,
      }}
      className={`pointer-events-none relative inline-flex select-none flex-col items-center justify-center rounded-md border-[2.5px] border-double font-mono font-semibold tracking-[0.16em] uppercase ${
        size === 'sm' ? 'px-2 py-0.5 text-[9px]' : 'px-3 py-1 text-[11px]'
      } ${TONE_CLASSES[tone]} ${className}`}
      style={{
        transformOrigin: 'center center',
      }}
    >
      <span className="leading-none">{label}</span>
      {sublabel && (
        <span className="mt-0.5 text-[8px] tracking-[0.12em] opacity-80 leading-none">
          {sublabel}
        </span>
      )}
    </motion.div>
  );
}
