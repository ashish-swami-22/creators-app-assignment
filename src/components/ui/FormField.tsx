import { cloneElement, isValidElement } from 'react';
import type { ReactNode } from 'react';

type FieldControlProps = {
  id?: string;
  'aria-describedby'?: string;
  'aria-invalid'?: boolean | 'true' | 'false' | 'grammar' | 'spelling';
};

export type FormFieldProps = {
  id: string;
  label: ReactNode;
  children: ReactNode;
  helperText?: ReactNode;
  error?: ReactNode;
  rightAction?: ReactNode;
};

export function FormField({
  id,
  label,
  children,
  helperText,
  error,
  rightAction,
}: FormFieldProps) {
  const helperId = helperText ? `${id}-helper` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const control = isValidElement<FieldControlProps>(children)
    ? cloneElement(children, {
        id,
        'aria-describedby':
          [children.props['aria-describedby'], helperId, errorId]
            .filter(Boolean)
            .join(' ') || undefined,
        'aria-invalid': error ? true : children.props['aria-invalid'],
      })
    : children;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium text-foreground">
          {label}
        </label>
        {rightAction}
      </div>
      {control}
      {helperText && (
        <p id={helperId} className="text-sm text-text-secondary">
          {helperText}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-sm text-error">
          {error}
        </p>
      )}
    </div>
  );
}
