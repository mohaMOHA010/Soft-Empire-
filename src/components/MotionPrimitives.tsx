import React, { useEffect, useRef, useState } from 'react';
import { motion, useInView, useReducedMotion } from 'motion/react';
import { Cpu } from 'lucide-react';
import { resolveApiUrl } from '../lib/api';

export function FadeSlideUp({
  children,
  className = '',
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  const shouldReduceMotion = useReducedMotion();
  return (
    <motion.div
      initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.1 }}
      transition={{ duration: 0.45, delay, ease: [0.16, 1, 0.3, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerGrid({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const shouldReduceMotion = useReducedMotion();
  return (
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.08 }}
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: shouldReduceMotion ? 0 : 0.08,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const shouldReduceMotion = useReducedMotion();
  return (
    <motion.div
      variants={{
        hidden: shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 22 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.45, ease: [0.16, 1, 0.3, 1] },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function AnimatedCounter({
  target,
  prefix = '',
  suffix = '',
}: {
  target: number;
  prefix?: string;
  suffix?: string;
}) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const shouldReduceMotion = useReducedMotion();
  const [value, setValue] = useState(shouldReduceMotion ? target : 0);

  useEffect(() => {
    if (!inView || shouldReduceMotion) {
      setValue(target);
      return;
    }
    let frameId = 0;
    const duration = 900;
    const start = performance.now();

    const step = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(target * eased));
      if (progress < 1) {
        frameId = requestAnimationFrame(step);
      }
    };

    frameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameId);
  }, [inView, target, shouldReduceMotion]);

  return (
    <span ref={ref} className="tabular-nums font-mono" dir="ltr">
      {prefix}
      {value.toLocaleString('en-US')}
      {suffix}
    </span>
  );
}

export function CircuitBackdrop() {
  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden"
      aria-hidden="true"
    >
      <div
        className="absolute -top-32 right-1/4 h-[460px] w-[460px] rounded-full blur-[120px]"
        style={{ background: 'rgba(47, 107, 255, 0.16)' }}
      />
      <div
        className="absolute top-12 left-1/5 h-[360px] w-[360px] rounded-full blur-[120px]"
        style={{ background: 'rgba(124, 58, 237, 0.12)' }}
      />
      <div
        className="absolute bottom-0 right-1/3 h-[280px] w-[420px] rounded-full blur-[110px]"
        style={{ background: 'rgba(34, 211, 238, 0.08)' }}
      />
      <svg
        className="absolute inset-0 h-full w-full opacity-[0.14]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern
            id="circuit-grid"
            width="120"
            height="120"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 0 60 H 42 L 56 46 H 120 M 60 0 V 38 L 74 52 V 120"
              fill="none"
              stroke="rgba(56, 189, 248, 0.45)"
              strokeWidth="1"
            />
            <circle cx="42" cy="60" r="2.2" fill="rgba(47, 107, 255, 0.85)" />
            <circle cx="74" cy="52" r="2.2" fill="rgba(34, 211, 238, 0.85)" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#circuit-grid)" />
      </svg>
    </div>
  );
}

export function ResilientImage({
  src,
  alt,
  className = '',
  lazy = true,
}: {
  src: string;
  alt: string;
  className?: string;
  lazy?: boolean;
}) {
  const [failed, setFailed] = useState(false);

  const resolvedSrc = src ? resolveApiUrl(src) : src;

  if (failed || !resolvedSrc) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#131D36] via-[#0F172A] to-[#1A1438] text-slate-300 ${className}`}
      >
        <Cpu className="h-9 w-9 text-[#2F6BFF]" />
        <span className="px-4 text-center text-xs font-medium text-slate-300">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      loading={lazy ? 'lazy' : 'eager'}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
