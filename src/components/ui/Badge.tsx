import type { ReactNode } from 'react';

export type BadgeTone = 'purple' | 'green' | 'orange' | 'neutral' | 'dark' | 'danger';

const TONE_STYLES: Record<BadgeTone, string> = {
  purple: 'bg-[#C268ED] text-[#020202] border-[#B254DF]',
  green: 'bg-[#88D95D] text-[#020202] border-[#73C449]',
  orange: 'bg-[#F49738] text-[#020202] border-[#DE8224]',
  neutral: 'bg-[#F7F5F9] text-[#020202] border-[#D6CFE0]',
  dark: 'bg-[#020202] text-[#FFFFFF] border-[#020202]',
  danger: 'bg-[#FDEBD7] text-[#020202] border-[#F49738]',
};

interface BadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
  icon?: ReactNode;
  className?: string;
}

export function Badge({ tone = 'neutral', children, icon, className = '' }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[14px] font-bold leading-snug ${TONE_STYLES[tone]} ${className}`}
    >
      {icon}
      <span>{children}</span>
    </span>
  );
}
