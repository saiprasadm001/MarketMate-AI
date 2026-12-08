import type { ButtonHTMLAttributes, ReactNode } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'dark' | 'ghost' | 'danger';

const VARIANT_STYLES: Record<ButtonVariant, string> = {
  primary:
    'bg-[#C268ED] text-[#020202] border border-[#B254DF] hover:bg-[#B455E2] active:bg-[#A648D4]',
  secondary:
    'bg-white text-[#020202] border border-[#D6CFE0] hover:bg-[#F7F5F9] active:bg-[#EFEBF4]',
  dark:
    'bg-[#020202] text-white border border-[#020202] hover:bg-[#1E1C22] active:bg-[#2B2830]',
  ghost:
    'bg-transparent text-[#020202] border border-transparent hover:bg-[#F3E2FC]/60',
  danger:
    'bg-[#F49738] text-[#020202] border border-[#DE8224] hover:bg-[#E88827]',
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  children: ReactNode;
  fullWidth?: boolean;
}

export function Button({
  variant = 'primary',
  children,
  fullWidth = false,
  className = '',
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2 text-base font-bold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${VARIANT_STYLES[variant]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
