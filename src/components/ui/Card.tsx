import type { ReactNode } from 'react';

interface CardProps {
  children: ReactNode;
  className?: string;
  as?: 'section' | 'article' | 'div';
  ariaLabel?: string;
}

export function Card({ children, className = '', as: Tag = 'section', ariaLabel }: CardProps) {
  return (
    <Tag
      aria-label={ariaLabel}
      className={`rounded-2xl border border-[#E9E5ED] bg-white p-6 sm:p-7 shadow-[0_1px_2px_rgba(2,2,2,0.04)] ${className}`}
    >
      {children}
    </Tag>
  );
}
