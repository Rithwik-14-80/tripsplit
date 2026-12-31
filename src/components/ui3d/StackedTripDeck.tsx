import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Compass } from 'lucide-react';
import type { JoinedTripRef } from '../../types';
import { useMotionSettings } from './MotionContext';

const PASS_ACCENTS = [
  'bg-[#1B4332] text-[#FFFDF8] border-[#1B1917]',
  'bg-[#C84B31] text-[#FFFDF8] border-[#1B1917]',
  'bg-[#FFFDF8] text-[#1B1917] border-[#1B1917]',
  'bg-[#D99126] text-[#1B1917] border-[#1B1917]',
];

/**
 * 3D fanned stack of luggage tags / boarding passes for switching between trips.
 */
export function StackedTripDeck({
  trips,
  onSelectTrip,
}: {
  trips: JoinedTripRef[];
  onSelectTrip: (ref: JoinedTripRef) => void;
}) {
  const { reducedMotion } = useMotionSettings();
  const [fanned, setFanned] = useState(false);

  if (trips.length === 0) return null;

  return (
    <div
      className="perspective-1200"
      onPointerEnter={() => setFanned(true)}
      onPointerLeave={() => setFanned(false)}
    >
      <div className="mb-2.5 flex items-center justify-between px-1">
        <span className="font-mono text-[11px] font-semibold tracking-[0.14em] text-[#635B51] uppercase dark:text-[#A69E92]">
          Your Travel Wallet ({trips.length})
        </span>
        {trips.length > 1 && !reducedMotion && (
          <button
            type="button"
            onClick={() => setFanned((f) => !f)}
            className="font-mono text-[10px] font-semibold text-[#C84B31] underline underline-offset-2 dark:text-[#E07A5F]"
          >
            {fanned ? 'Stack' : 'Fan out'}
          </button>
        )}
      </div>

      <div className="space-y-2.5">
        {trips.map((trip, index) => {
          const accent = PASS_ACCENTS[index % PASS_ACCENTS.length];
          const isLight = accent.includes('text-[#1B1917]');
          const tiltZ = index % 2 === 0 ? -1.4 : 1.4;

          return (
            <motion.button
              key={trip.tripId}
              type="button"
              onClick={() => onSelectTrip(trip)}
              initial={false}
              animate={
                reducedMotion
                  ? { rotateZ: 0, y: 0, scale: 1 }
                  : {
                      rotateZ: fanned ? tiltZ * 1.15 : tiltZ * 0.45,
                      y: fanned ? index * 2 : 0,
                      scale: 1,
                    }
              }
              whileHover={
                reducedMotion
                  ? undefined
                  : { y: -4, rotateZ: 0, scale: 1.015 }
              }
              whileTap={
                reducedMotion
                  ? undefined
                  : { y: 1, scale: 0.985 }
              }
              transition={{ type: 'spring', stiffness: 320, damping: 24 }}
              className={`relative flex w-full cursor-pointer items-center justify-between rounded-2xl border-[1.5px] px-4 py-3.5 text-left shadow-ticket ${accent}`}
              style={{
                transformOrigin: 'center center',
              }}
            >
              {/* Luggage tag punch hole */}
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
                    isLight
                      ? 'border-[#1B1917]/25 bg-[#F4EFE4]'
                      : 'border-white/25 bg-white/12'
                  }`}
                >
                  <Compass className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="truncate font-display text-base font-bold leading-tight">
                    {trip.name}
                  </p>
                  <p
                    className={`mt-0.5 font-mono text-[11px] ${
                      isLight ? 'text-[#635B51]' : 'opacity-80'
                    }`}
                  >
                    PASS <span className="font-semibold tracking-[0.12em]">{trip.code}</span> ·{' '}
                    {trip.memberName}
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 opacity-90" />
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
