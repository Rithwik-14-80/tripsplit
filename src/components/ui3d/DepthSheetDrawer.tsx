import { AnimatePresence, motion } from 'framer-motion';
import type { ReactNode } from 'react';
import { useMotionSettings } from './MotionContext';

interface DepthSheetDrawerProps {
  open: boolean;
  onClose: () => void;
  ariaLabel: string;
  children: ReactNode;
}

/**
 * Receipt-style 3D spring sheet drawer.
 * Pairs with App shell's 3D push-back state (`scale(0.94) rotateX(4deg) translateY(8px)`).
 */
export function DepthSheetDrawer({
  open,
  onClose,
  ariaLabel,
  children,
}: DepthSheetDrawerProps) {
  const { reducedMotion } = useMotionSettings();

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[1000] flex items-end justify-center sm:items-center sm:p-4"
          onClick={onClose}
        >
          {/* Dimmed vignette */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reducedMotion ? 0.1 : 0.22 }}
            className="absolute inset-0 bg-[#1B1917]/55"
          />

          {/* Receipt sheet */}
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={ariaLabel}
            onClick={(e) => e.stopPropagation()}
            initial={
              reducedMotion
                ? { opacity: 0 }
                : { y: '100%', opacity: 0.7, scale: 0.96 }
            }
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={
              reducedMotion
                ? { opacity: 0 }
                : { y: '100%', opacity: 0.5, scale: 0.97 }
            }
            transition={
              reducedMotion
                ? { duration: 0.12 }
                : { type: 'spring', stiffness: 310, damping: 30, mass: 0.9 }
            }
            className="relative z-10 flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-[28px] border-[1.5px] border-b-0 border-[#1B1917] bg-[#FFFDF8] shadow-dock sm:rounded-[28px] sm:border-b-[1.5px] dark:border-[#F3EDE2]/25 dark:bg-[#1D2421]"
          >
            {/* Physical pull handle bar */}
            <div className="flex justify-center pt-2.5 pb-1 sm:hidden">
              <span className="h-1.5 w-11 rounded-full bg-[#1B1917]/20 dark:bg-[#F3EDE2]/20" />
            </div>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
