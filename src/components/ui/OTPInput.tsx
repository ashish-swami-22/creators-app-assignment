import { useRef } from 'react';
import type { ComponentPropsWithoutRef, KeyboardEvent } from 'react';

export type OTPInputProps = Omit<
  ComponentPropsWithoutRef<'div'>,
  'onChange' | 'children'
> & {
  value: string;
  onChange: (value: string) => void;
  length?: number;
  disabled?: boolean;
  error?: boolean;
  label: string;
};

export function OTPInput({
  value,
  onChange,
  length = 6,
  disabled = false,
  error = false,
  label,
  className = '',
  ...props
}: OTPInputProps) {
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = value.replace(/\D/g, '').slice(0, length);

  function focus(index: number) {
    inputs.current[Math.max(0, Math.min(index, length - 1))]?.focus();
  }

  function insert(index: number, text: string) {
    const incoming = text.replace(/\D/g, '');
    if (!incoming) return;
    const start = Math.min(index, digits.length);
    const next = (
      digits.slice(0, start) +
      incoming +
      digits.slice(start + incoming.length)
    ).slice(0, length);
    onChange(next);
    focus(Math.min(start + incoming.length, length - 1));
  }

  function handleKeyDown(
    event: KeyboardEvent<HTMLInputElement>,
    index: number,
  ) {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      focus(index + (event.key === 'ArrowLeft' ? -1 : 1));
    } else if (event.key === 'Backspace') {
      event.preventDefault();
      const target =
        index < digits.length ? index : Math.min(index - 1, digits.length - 1);
      if (target >= 0) {
        onChange(digits.slice(0, target) + digits.slice(target + 1));
        focus(target);
      }
    } else if (event.key === 'Delete' && index < digits.length) {
      event.preventDefault();
      onChange(digits.slice(0, index) + digits.slice(index + 1));
    }
  }

  return (
    <div
      {...props}
      role="group"
      aria-label={label}
      aria-invalid={error || props['aria-invalid']}
      className={`flex gap-2 ${className}`}
    >
      {Array.from({ length }, (_, index) => (
        <input
          key={index}
          ref={(element) => {
            inputs.current[index] = element;
          }}
          type="text"
          inputMode="numeric"
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          aria-label={`${label}, digit ${index + 1} of ${length}`}
          aria-invalid={error || undefined}
          disabled={disabled}
          value={digits[index] ?? ''}
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => insert(index, event.currentTarget.value)}
          onKeyDown={(event) => handleKeyDown(event, index)}
          onPaste={(event) => {
            event.preventDefault();
            insert(index, event.clipboardData.getData('text'));
          }}
          className={`aspect-square w-full max-w-14 min-w-0 rounded-lg border bg-input-background text-center text-lg text-foreground outline-none focus:border-foreground disabled:cursor-not-allowed disabled:bg-disabled disabled:text-disabled-foreground ${error ? 'border-error' : 'border-border'}`}
        />
      ))}
    </div>
  );
}
