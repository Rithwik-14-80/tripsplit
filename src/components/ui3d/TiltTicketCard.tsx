import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { useMotionSettings } from './MotionContext';

interface TiltTicketCardProps {
  children: ReactNode;
  className?: string;
  maxTilt?: number;
  foil?: boolean;
  onClick?: () => void;
}

/**
 * Interactive 3D tilt ticket card with subtle passport-foil specular sheen.
 * Strictly GPU-accelerated (transform/opacity) and uses `touch-action: pan-y`
 * so vertical page scrolling never snags on touch devices.
 */
export function TiltTicketCard({
  children,
  className = '',
  maxTilt = 8.5,
  foil = true,
  onClick,
}: TiltTicketCardProps) {
  const { reducedMotion, gyroEnabled } = useMotionSettings();
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [hovered, setHovered] = useState(false);

  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);

  const rotateY = useSpring(useTransform(rawX, [-1, 1], [-maxTilt, maxTilt]), {
    stiffness: 260,
    damping: 22,
    mass: 0.6,
  });
  const rotateX = useSpring(useTransform(rawY, [-1, 1], [maxTilt, -maxTilt]), {
    stiffness: 260,
    damping: 22,
    mass: 0.6,
  });

  // Opposite sheen movement for realistic foil light reflection
  const sheenX = useSpring(useTransform(rawX, [-1, 1], [120, -20]), {
    stiffness: 220,
    damping: 24,
  });
  const sheenY = useSpring(useTransform(rawY, [-1, 1], [120, -20]), {
    stiffness: 220,
    damping: 24,
  });
  const sheenXPercent = useTransform(sheenX, (v) => `${v - 50}%`);
  const sheenYPercent = useTransform(sheenY, (v) => `${v - 50}%`);

  useEffect(() => {
    if (!gyroEnabled || reducedMotion) return;
    const onOrientation = (e: DeviceOrientationEvent) => {
      if (e.gamma === null || e.beta === null) return;
      const nx = Math.max(-1, Math.min(1, e.gamma / 24));
      const ny = Math.max(-1, Math.min(1, (e.beta - 42) / 24));
      rawX.set(nx);
      rawY.set(ny);
    };
    window.addEventListener('deviceorientation', onOrientation, { passive: true });
    return () => window.removeEventListener('deviceorientation', onOrientation);
  }, [gyroEnabled, reducedMotion, rawX, rawY]);

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (reducedMotion || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const px = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const py = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    rawX.set(Math.max(-1, Math.min(1, px)));
    rawY.set(Math.max(-1, Math.min(1, py)));
  };

  const resetTilt = () => {
    setHovered(false);
    rawX.set(0);
    rawY.set(0);
  };

  if (reducedMotion) {
    return (
      <div
        onClick={onClick}
        className={`relative overflow-hidden ${className}`}
        style={{ touchAction: 'pan-y' }}
      >
        {children}
      </div>
    );
  }

  return (
    <div className="perspective-1200" style={{ touchAction: 'pan-y' }}>
      <motion.div
        ref={cardRef}
        onClick={onClick}
        onPointerEnter={() => setHovered(true)}
        onPointerMove={handlePointerMove}
        onPointerLeave={resetTilt}
        onPointerCancel={resetTilt}
        style={{
          rotateX,
          rotateY,
          transformStyle: 'preserve-3d',
          touchAction: 'pan-y',
        }}
        className={`relative will-change-transform ${className}`}
      >
        {children}
        {foil && (
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
            animate={{ opacity: hovered || gyroEnabled ? 1 : 0.25 }}
            transition={{ duration: 0.25 }}
          >
            <motion.div
              className="absolute -inset-[45%] rounded-full"
              style={{
                x: sheenXPercent,
                y: sheenYPercent,
                background:
                  'radial-gradient(circle at center, rgba(255, 248, 224, 0.24) 0%, rgba(217, 145, 38, 0.08) 30%, transparent 62%)',
              }}
            />
          </motion.div>
        )}
      </motion.div>
    </div>
  );
}
