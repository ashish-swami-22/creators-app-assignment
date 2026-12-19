import type { ComponentPropsWithRef, ReactNode } from 'react';

export type InputProps = ComponentPropsWithRef<'input'> & {
  error?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
};

export function Input({
  error = false,
  leftIcon,
  rightIcon,
  className = '',
  ref,
  ...props
}: InputProps) {
  return (
    <div
      className={`flex h-[var(--input-height)] w-full items-center gap-3 rounded-lg border bg-input-background px-4 ${error ? 'border-error' : 'border-border focus-within:border-foreground'} has-[:disabled]:bg-disabled has-[:disabled]:text-disabled-foreground ${className}`}
    >
      {leftIcon}
      <input
        {...props}
        ref={ref}
        aria-invalid={error || props['aria-invalid']}
        className="min-w-0 flex-1 bg-transparent text-foreground outline-none placeholder:text-text-muted disabled:cursor-not-allowed disabled:text-disabled-foreground"
      />
      {rightIcon}
    </div>
  );
}
