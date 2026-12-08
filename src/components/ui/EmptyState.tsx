import type { ReactNode } from 'react';

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="rounded-2xl border border-dashed border-[#D6CFE0] bg-[#F7F5F9] p-7 sm:p-8 text-center flex flex-col items-center gap-3.5">
      <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[#F3E2FC] text-[#020202]">
        {icon}
      </div>
      <h3 className="text-[20px] font-bold leading-snug text-[#020202]">{title}</h3>
      <p className="max-w-lg text-[16px] sm:text-[17px] leading-[1.5] text-[#5C5763]">
        {description}
      </p>
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}
