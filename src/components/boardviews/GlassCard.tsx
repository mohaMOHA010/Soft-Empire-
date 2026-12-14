import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

export interface GlassCardProps {
  children: React.ReactNode;
  className?: string;
  hoverable?: boolean;
  onClick?: () => void;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const PADDING_MAP = {
  none: '',
  sm: 'p-4',
  md: 'p-5 sm:p-6',
  lg: 'p-6 sm:p-8',
};

export function GlassCard({
  children,
  className = '',
  hoverable = false,
  onClick,
  padding = 'md',
}: GlassCardProps) {
  const reduceMotion = useReducedMotion();
  const baseClass = `bv-glass-surface rounded-[20px] ${PADDING_MAP[padding]} ${
    hoverable
      ? 'cursor-pointer transition-[border-color,box-shadow] duration-200 hover:border-[var(--brand)]'
      : ''
  } ${className}`;

  if (hoverable) {
    return (
      <motion.div
        whileHover={reduceMotion ? undefined : { y: -4 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        onClick={onClick}
        className={baseClass}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <div onClick={onClick} className={baseClass}>
      {children}
    </div>
  );
}
