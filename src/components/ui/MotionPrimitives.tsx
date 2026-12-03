import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';

export const BENTO_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const bentoContainerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.04,
      delayChildren: 0.02,
    },
  },
};

export const bentoItemVariants = {
  hidden: { opacity: 0, y: 10, scale: 0.99 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: 0.3,
      ease: BENTO_EASE,
    },
  },
};

export const modalBackdropVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.18 } },
  exit: { opacity: 0, transition: { duration: 0.15 } },
};

export const modalPanelVariants = {
  hidden: { opacity: 0, scale: 0.96, y: 12 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { type: 'spring' as const, stiffness: 380, damping: 30 },
  },
  exit: {
    opacity: 0,
    scale: 0.97,
    y: 8,
    transition: { duration: 0.14 },
  },
};

interface BentoCardProps {
  children: React.ReactNode;
  className?: string;
  interactive?: boolean;
  hero?: boolean;
  onClick?: () => void;
  delay?: number;
}

export const BentoCard: React.FC<BentoCardProps> = ({
  children,
  className = '',
  interactive = false,
  hero = false,
  onClick,
  delay = 0,
}) => {
  return (
    <motion.div
      variants={bentoItemVariants}
      transition={{ duration: 0.3, delay, ease: BENTO_EASE }}
      whileHover={interactive ? { y: -2, transition: { duration: 0.18, ease: BENTO_EASE } } : undefined}
      whileTap={interactive && onClick ? { scale: 0.99 } : undefined}
      onClick={onClick}
      className={`${hero ? 'bento-hero-gradient' : 'bento-card'} rounded-2xl ${
        interactive ? 'bento-card-interactive cursor-pointer' : ''
      } ${className}`}
    >
      {children}
    </motion.div>
  );
};

interface AnimatedNumberProps {
  value: number;
  formatter?: (val: number) => string;
  duration?: number;
  className?: string;
  displayFont?: boolean;
}

export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  formatter = (v) => Math.round(v).toLocaleString('id-ID'),
  duration = 580,
  className = '',
  displayFont = true,
}) => {
  const [displayValue, setDisplayValue] = useState(value);

  useEffect(() => {
    const startVal = 0;
    const endVal = value || 0;
    if (endVal === 0) {
      setDisplayValue(0);
      return;
    }

    let rafId: number;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(startVal + (endVal - startVal) * eased);

      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        setDisplayValue(endVal);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [value, duration]);

  return (
    <span className={`${displayFont ? 'font-display' : 'font-mono-numbers'} tabular-nums ${className}`}>
      {formatter(displayValue)}
    </span>
  );
};
