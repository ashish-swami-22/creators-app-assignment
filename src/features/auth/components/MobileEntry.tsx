import { useId, useLayoutEffect, useRef, useState } from 'react';
import type {
  ChangeEvent,
  ClipboardEvent,
  FormEvent,
  KeyboardEvent,
} from 'react';
import { Mail } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { FormField } from '../../../components/ui/FormField';
import { Input } from '../../../components/ui/Input';
import { LogoPlaceholder } from '../../../components/ui/LogoPlaceholder';
import { formatIndianMobile, normalizeIndianMobile } from '../phone';

export type MobileEntryProps = {
  value: string;
  onChange: (digits: string) => void;
  onUseEmail: () => void;
  onSend: (normalized: string) => Promise<void>;
  titleId: string;
  descriptionId: string;
};

function nationalDigits(input: string): string {
  const withoutPrefix = input.replace(/^\+?91(?=\s|$)/, '');
  const digits = withoutPrefix.replace(/\D/g, '');
  return (
    digits.length >= 12 && digits.startsWith('91') ? digits.slice(2) : digits
  ).slice(0, 10);
}

function cursorPosition(digitsBeforeCursor: number): number {
  return 4 + digitsBeforeCursor + (digitsBeforeCursor > 5 ? 1 : 0);
}

export function MobileEntry({
  value,
  onChange,
  onUseEmail,
  onSend,
  titleId,
  descriptionId,
}: MobileEntryProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const nextCursor = useRef<number | null>(null);
  const submitting = useRef(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const formatted = formatIndianMobile(value);
  const normalized = normalizeIndianMobile(value);

  useLayoutEffect(() => {
    if (nextCursor.current !== null && inputRef.current) {
      inputRef.current.setSelectionRange(
        nextCursor.current,
        nextCursor.current,
      );
      nextCursor.current = null;
    }
  }, [value]);

  function updateValue(digits: string, cursor: number) {
    const position = digits
      ? Math.min(cursorPosition(cursor), formatIndianMobile(digits).length)
      : 0;
    if (digits === value) {
      inputRef.current?.setSelectionRange(position, position);
    } else {
      nextCursor.current = position;
      onChange(digits);
    }
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const digits = nationalDigits(input.value);
    const beforeCursor = nationalDigits(
      input.value.slice(0, input.selectionStart ?? input.value.length),
    );
    updateValue(digits, Math.min(beforeCursor.length, digits.length));
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const start = input.selectionStart;
    const end = input.selectionEnd;
    if (start === null || start !== end || !formatted) return;

    if (
      (event.key === 'Backspace' && start <= 4) ||
      (event.key === 'Delete' && start < 4)
    ) {
      event.preventDefault();
      input.setSelectionRange(4, 4);
      return;
    }

    const isBackspaceOverSpace =
      event.key === 'Backspace' && start > 4 && formatted[start - 1] === ' ';
    const isDeleteOverSpace =
      event.key === 'Delete' && start >= 4 && formatted[start] === ' ';
    if (isBackspaceOverSpace || isDeleteOverSpace) {
      event.preventDefault();
      const digitsBefore = nationalDigits(formatted.slice(0, start)).length;
      const index = isBackspaceOverSpace ? digitsBefore - 1 : digitsBefore;
      updateValue(value.slice(0, index) + value.slice(index + 1), index);
    }
  }

  function handlePaste(event: ClipboardEvent<HTMLInputElement>) {
    const text = event.clipboardData.getData('text').trim();
    const digits = text.replace(/\D/g, '');
    if (
      text.startsWith('+91') ||
      (digits.length === 12 && digits.startsWith('91'))
    ) {
      event.preventDefault();
      const national = digits.slice(2, 12);
      updateValue(national, national.length);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!normalized || submitting.current) return;
    submitting.current = true;
    setIsSubmitting(true);
    setSubmitError('');
    try {
      await onSend(normalized);
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : 'Could not request a code. Please try again.',
      );
    } finally {
      submitting.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-3 text-center">
        <LogoPlaceholder className="mx-auto" />
        <h2 id={titleId} className="text-2xl font-semibold text-foreground">
          Welcome to Creators.app
        </h2>
        <p id={descriptionId} className="text-text-secondary">
          Please sign in or sign up below.
        </p>
      </div>
      <form className="space-y-4" noValidate onSubmit={handleSubmit}>
        {submitError && (
          <p role="alert" className="text-sm text-red-600">
            {submitError}
          </p>
        )}
        <FormField
          id={inputId}
          label="Mobile number"
          rightAction={
            <button
              type="button"
              onClick={onUseEmail}
              disabled={isSubmitting}
              className="inline-flex items-center gap-1 text-sm text-text-secondary hover:text-foreground disabled:cursor-not-allowed"
            >
              <Mail aria-hidden="true" size={16} />
              Use Email
            </button>
          }
        >
          <Input
            ref={inputRef}
            type="tel"
            inputMode="numeric"
            autoComplete="tel"
            autoFocus
            placeholder="+91 00000 00000"
            value={formatted}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            disabled={isSubmitting}
          />
        </FormField>
        <Button
          type="submit"
          fullWidth
          disabled={!normalized}
          isLoading={isSubmitting}
        >
          Send Code
        </Button>
      </form>
    </div>
  );
}
