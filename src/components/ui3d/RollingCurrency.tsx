import { AnimatePresence, motion } from 'framer-motion';
import { formatMoney } from '../../utils/format';
import { useMotionSettings } from './MotionContext';

interface RollingCurrencyProps {
  value: number;
  currency: string;
  exact?: boolean;
  showSign?: boolean;
  className?: string;
}

/**
 * Odometer-style numeric ticker using GPU-only transform + opacity transitions.
 * Preserves tabular IBM Plex Mono alignment across updates.
 */
export function RollingCurrency({
  value,
  currency,
  exact = false,
  showSign = false,
  className = '',
}: RollingCurrencyProps) {
  const { reducedMotion } = useMotionSettings();
  const formatted = formatMoney(value, currency, { exact, showSign });

  if (reducedMotion) {
    return <span className={`font-money inline-block ${className}`}>{formatted}</span>;
  }

  const chars = Array.from(formatted);

  return (
    <span
      className={`font-money inline-flex items-baseline overflow-hidden whitespace-nowrap ${className}`}
      aria-label={formatted}
    >
      {chars.map((char, idx) => {
        const isDigit = char >= '0' && char <= '9';
        const keyPos = `${chars.length - idx}-${isDigit ? 'd' : 's'}`;
        if (!isDigit) {
          return (
            <span key={keyPos} aria-hidden="true" className="inline-block">
              {char}
            </span>
          );
        }
        return (
          <span
            key={keyPos}
            aria-hidden="true"
            className="relative inline-flex h-[1.15em] overflow-hidden align-baseline"
          >
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={char}
                initial={{ y: '75%', opacity: 0 }}
                animate={{ y: '0%', opacity: 1 }}
                exit={{ y: '-75%', opacity: 0 }}
                transition={{
                  type: 'spring',
                  stiffness: 380,
                  damping: 30,
                  mass: 0.7,
                }}
                className="inline-block"
              >
                {char}
              </motion.span>
            </AnimatePresence>
          </span>
        );
      })}
    </span>
  );
}
