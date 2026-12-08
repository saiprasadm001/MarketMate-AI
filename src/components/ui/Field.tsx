import type { ReactNode } from 'react';

interface FieldProps {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
}

export function Field({ id, label, hint, error, required, children }: FieldProps) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-[15px] font-bold leading-snug text-[#020202]">
        {label}
        {required && (
          <span className="ml-1 text-[#020202]" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {children}
      {hint && (
        <p id={hintId} className="text-[15px] font-medium leading-[1.45] text-[#5C5763]">
          {hint}
        </p>
      )}
      {error && (
        <p
          id={errorId}
          role="alert"
          className="text-[15px] font-bold leading-[1.45] text-[#020202] bg-[#FDEBD7] border border-[#F49738] rounded-lg px-3 py-1.5"
        >
          {error}
        </p>
      )}
    </div>
  );
}
