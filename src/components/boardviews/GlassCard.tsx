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
      ? 'cursor-pointer transition-[border-color,box-shadow] duration-200 hover:border-[#2F6BFF]/45 hover:shadow-[0_20px_48px_-20px_rgba(47,107,255,0.32),0_0_24px_-8px_rgba(34,211,238,0.2)]'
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
