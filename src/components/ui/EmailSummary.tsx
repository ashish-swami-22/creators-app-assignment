import { Button } from './Button';

export interface EmailSummaryProps {
  email: string;
  onEdit: () => void;
  className?: string;
}

export function EmailSummary({
  email,
  onEdit,
  className = '',
}: EmailSummaryProps) {
  return (
    <div
      className={`flex min-w-0 items-center gap-3 rounded-md bg-surface-muted px-4 py-2 ${className}`}
    >
      <span className="min-w-0 flex-1 truncate text-sm" title={email}>
        {email}
      </span>
      <Button
        variant="link"
        size="sm"
        onClick={onEdit}
        className="shrink-0 px-0"
      >
        Edit<span className="sr-only"> email address</span>
      </Button>
    </div>
  );
}
