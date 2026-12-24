import type { ReactNode } from 'react';
import { cn } from '../lib/cn';

type BadgeTone = 'neutral' | 'primary' | 'success' | 'danger' | 'warning';

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'border border-line bg-bg text-ink-secondary',
  primary: 'border border-transparent bg-primary-soft text-primary',
  success: 'border border-transparent bg-success-soft text-success',
  danger: 'border border-transparent bg-danger-soft text-danger',
  warning: 'border border-transparent bg-warning-soft text-warning',
};

interface BadgeProps {
  tone?: BadgeTone;
  className?: string;
  children: ReactNode;
}

export function Badge({ tone = 'neutral', className, children }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium leading-5',
        TONE_CLASSES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
