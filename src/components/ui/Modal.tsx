import {
  useLayoutEffect,
  useRef,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';

type DialogEntry = {
  element: HTMLElement;
  previousFocus: HTMLElement | null;
};

const dialogs: DialogEntry[] = [];
let previousOverflow = '';

const focusableSelector = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'iframe',
  '[contenteditable="true"]',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

function focusableElements(element: HTMLElement) {
  return Array.from(
    element.querySelectorAll<HTMLElement>(focusableSelector),
  ).filter(
    (candidate) =>
      candidate.tabIndex >= 0 &&
      candidate.getClientRects().length > 0 &&
      !candidate.closest('[inert]'),
  );
}

function focusDialog(element: HTMLElement) {
  const target = element.querySelector<HTMLElement>('[autofocus]');
  (target && target.getClientRects().length > 0
    ? target
    : (focusableElements(element)[0] ?? element)
  ).focus({ preventScroll: true });
}

export type ModalProps = Omit<
  ComponentPropsWithoutRef<'div'>,
  'children' | 'onClose'
> & {
  isOpen: boolean;
  onClose: () => void;
  children: ReactNode;
  /** A preset or any valid CSS width. */
  size?: 'standard' | 'narrow' | (string & {});
  closeOnEscape?: boolean;
  closeOnOutsideClick?: boolean;
  backdropClassName?: string;
};

export function Modal({
  isOpen,
  onClose,
  children,
  size = 'standard',
  className = '',
  closeOnEscape = true,
  closeOnOutsideClick = true,
  backdropClassName = '',
  style,
  ...props
}: ModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const optionsRef = useRef({ onClose, closeOnEscape });

  useLayoutEffect(() => {
    optionsRef.current = { onClose, closeOnEscape };
  }, [onClose, closeOnEscape]);

  useLayoutEffect(() => {
    const element = dialogRef.current;
    if (!isOpen || !element) return;

    const entry: DialogEntry = {
      element,
      previousFocus:
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null,
    };
    if (dialogs.length === 0) {
      previousOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    dialogs.push(entry);
    focusDialog(element);

    function handleKeyDown(event: KeyboardEvent) {
      if (dialogs[dialogs.length - 1] !== entry) return;
      if (event.key === 'Escape' && optionsRef.current.closeOnEscape) {
        event.preventDefault();
        event.stopPropagation();
        optionsRef.current.onClose();
      } else if (event.key === 'Tab') {
        const items = focusableElements(element!);
        const first = items[0];
        const last = items[items.length - 1];
        if (!first || !last) {
          event.preventDefault();
          element!.focus();
        } else if (
          event.shiftKey &&
          (document.activeElement === first ||
            document.activeElement === element ||
            !element!.contains(document.activeElement))
        ) {
          event.preventDefault();
          last.focus();
        } else if (
          !event.shiftKey &&
          (document.activeElement === last ||
            document.activeElement === element)
        ) {
          event.preventDefault();
          first.focus();
        }
      }
    }

    function handleFocusIn(event: FocusEvent) {
      if (
        dialogs[dialogs.length - 1] === entry &&
        !element!.contains(event.target as Node)
      ) {
        focusDialog(element!);
      }
    }

    document.addEventListener('keydown', handleKeyDown, true);
    document.addEventListener('focusin', handleFocusIn, true);
    return () => {
      document.removeEventListener('keydown', handleKeyDown, true);
      document.removeEventListener('focusin', handleFocusIn, true);
      const index = dialogs.indexOf(entry);
      const wasTop = index === dialogs.length - 1;
      if (index !== -1) {
        const next = dialogs[index + 1];
        if (
          next &&
          next.previousFocus &&
          element.contains(next.previousFocus)
        ) {
          next.previousFocus = entry.previousFocus;
        }
        dialogs.splice(index, 1);
      }
      if (dialogs.length === 0) document.body.style.overflow = previousOverflow;
      if (wasTop) {
        if (entry.previousFocus?.isConnected)
          entry.previousFocus.focus({ preventScroll: true });
        else if (dialogs.length > 0)
          focusDialog(dialogs[dialogs.length - 1]!.element);
      }
    };
  }, [isOpen]);

  if (!isOpen || typeof document === 'undefined') return null;

  const width =
    size === 'standard'
      ? 'var(--auth-modal-width)'
      : size === 'narrow'
        ? 'var(--profile-modal-width)'
        : size;

  return createPortal(
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-overlay p-4 ${backdropClassName}`}
      onClick={(event) => {
        if (
          closeOnOutsideClick &&
          event.target === event.currentTarget &&
          dialogs[dialogs.length - 1]?.element === dialogRef.current
        ) {
          onClose();
        }
      }}
    >
      <div
        {...props}
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        className={`relative my-auto max-h-full max-w-full overflow-y-auto rounded-modal border border-border bg-surface text-foreground shadow-modal outline-none ${className}`}
        style={{ width, ...style }}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}
