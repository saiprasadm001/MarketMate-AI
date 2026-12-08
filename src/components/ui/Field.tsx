import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react';

interface FieldProps {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
}

type ControlProps = {
  id?: string;
  'aria-describedby'?: string;
  'aria-invalid'?: boolean;
  'aria-required'?: boolean;
  required?: boolean;
  children?: ReactNode;
};

function mergeDescribedBy(existing: string | undefined, additions: Array<string | undefined>): string | undefined {
  const tokens = new Set<string>();
  if (existing) {
    for (const part of existing.split(/\s+/)) {
      if (part) tokens.add(part);
    }
  }
  for (const add of additions) {
    if (add) tokens.add(add);
  }
  return tokens.size > 0 ? Array.from(tokens).join(' ') : undefined;
}

function attachAccessibilityToControl(
  node: ReactNode,
  opts: {
    id: string;
    describedBy?: string;
    hasError: boolean;
    required?: boolean;
  },
): ReactNode {
  if (!isValidElement<ControlProps>(node)) {
    return node;
  }

  const isNativeControl =
    typeof node.type === 'string' &&
    (node.type === 'input' || node.type === 'select' || node.type === 'textarea');

  if (isNativeControl || node.props.id === opts.id) {
    const mergedDescribedBy = mergeDescribedBy(node.props['aria-describedby'], [opts.describedBy]);
    const nextProps: Partial<ControlProps> = {
      id: node.props.id ?? opts.id,
    };
    if (mergedDescribedBy) {
      nextProps['aria-describedby'] = mergedDescribedBy;
    }
    if (opts.hasError) {
      nextProps['aria-invalid'] = true;
    }
    if (opts.required && !node.props.required) {
      nextProps['aria-required'] = true;
    }
    return cloneElement(node as ReactElement<ControlProps>, nextProps);
  }

  if (node.props.children) {
    const mapped = Children.map(node.props.children, (child) =>
      attachAccessibilityToControl(child, opts),
    );
    return cloneElement(node as ReactElement<ControlProps>, undefined, mapped);
  }

  return node;
}

export function Field({ id, label, hint, error, required, children }: FieldProps) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;
  const enhancedChildren = attachAccessibilityToControl(children, {
    id,
    describedBy,
    hasError: Boolean(error),
    required,
  });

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
      {enhancedChildren}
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
