import React, { useEffect, useRef, useState } from 'react';
import {
  motion,
  useMotionValue,
  useTransform,
  useSpring,
  animate
} from 'framer-motion';
import { Check, ArrowRight } from 'lucide-react';

export function NumberTicker({ value = 0, prefix = '₹', className = '' }) {
  const [displayValue, setDisplayValue] = useState(value);
  const prevValue = useRef(value);

  useEffect(() => {
    const controls = animate(prevValue.current, value, {
      duration: 0.28,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => setDisplayValue(latest)
    });
    prevValue.current = value;
    return () => controls.stop();
  }, [value]);

  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: value % 1 !== 0 ? 2 : 0,
    maximumFractionDigits: 2
  }).format(Math.abs(displayValue));

  return (
    <span className={`font-mono-num tracking-tight ${className}`}>
      {value < 0 ? '-' : ''}
      {prefix}
      {formatted}
    </span>
  );
}

export function SwipeToAction({
  label = 'Swipe to confirm',
  completedLabel = 'Confirmed!',
  onConfirm,
  accentColor = 'var(--fintrack-lime)',
  disabled = false,
  icon: CustomIcon = ArrowRight
}) {
  const trackRef = useRef(null);
  const timersRef = useRef([]);
  const [maxDrag, setMaxDrag] = useState(220);
  const [completed, setCompleted] = useState(false);

  const x = useMotionValue(0);
  const smoothX = useSpring(x, { stiffness: 420, damping: 32 });
  const progressWidth = useTransform(smoothX, [0, maxDrag], ['16%', '100%']);
  const textOpacity = useTransform(smoothX, [0, maxDrag * 0.6], [1, 0]);
  const thumbRotate = useTransform(smoothX, [0, maxDrag], [0, 360]);

  useEffect(() => {
    const updateWidth = () => {
      if (trackRef.current) {
        setMaxDrag(Math.max(120, trackRef.current.offsetWidth - 64));
      }
    };
    updateWidth();
    window.addEventListener('resize', updateWidth);
    return () => {
      window.removeEventListener('resize', updateWidth);
      timersRef.current.forEach(clearTimeout);
      timersRef.current = [];
    };
  }, []);

  const handleDragEnd = (_, info) => {
    if (disabled || completed) return;
    if (info.offset.x >= maxDrag * 0.75) {
      setCompleted(true);
      animate(x, maxDrag, { duration: 0.2 });
      const t1 = setTimeout(() => {
        onConfirm?.();
        const t2 = setTimeout(() => {
          setCompleted(false);
          animate(x, 0, { duration: 0.35 });
        }, 700);
        timersRef.current.push(t2);
      }, 220);
      timersRef.current.push(t1);
    } else {
      animate(x, 0, { type: 'spring', stiffness: 500, damping: 30 });
    }
  };

  return (
    <div
      ref={trackRef}
      className={`relative h-16 w-full select-none overflow-hidden fintrack-card p-1.5 ${
        disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-grab active:cursor-grabbing'
      }`}
    >
      <motion.div
        style={{ width: progressWidth, backgroundColor: accentColor }}
        className="absolute inset-y-0 left-0 opacity-20 pointer-events-none rounded-2xl"
      />

      <motion.div
        style={{ opacity: textOpacity }}
        className="absolute inset-0 flex items-center justify-center pl-10 pointer-events-none"
      >
        <span className="font-sketch text-lg sm:text-xl tracking-wide flex items-center gap-2">
          {completed ? completedLabel : label}
          <span className="text-sm opacity-60">→→</span>
        </span>
      </motion.div>

      <motion.div
        drag={disabled || completed ? false : 'x'}
        dragConstraints={{ left: 0, right: maxDrag }}
        dragElastic={0.04}
        onDragEnd={handleDragEnd}
        style={{ x, backgroundColor: completed ? '#16A34A' : accentColor }}
        whileTap={{ scale: 0.94 }}
        className="relative z-10 flex h-12 w-12 items-center justify-center text-[#111211] shadow-md rounded-2xl"
      >
        <motion.div style={{ rotate: thumbRotate }}>
          {completed ? (
            <Check className="h-6 w-6 stroke-[2.75]" />
          ) : (
            <CustomIcon className="h-6 w-6 stroke-[2.5]" />
          )}
        </motion.div>
      </motion.div>
    </div>
  );
}

export function NotebookPageTransition({ children, pageKey }) {
  return (
    <motion.div
      key={pageKey}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
      className="w-full"
    >
      {children}
    </motion.div>
  );
}