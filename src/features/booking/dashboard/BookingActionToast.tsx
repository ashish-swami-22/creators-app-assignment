import { CheckCircle2 } from 'lucide-react';
import type { DeclineResult } from '../api';

type Props = {
  result: DeclineResult;
  firstName: string;
  pending: boolean;
  onUndo: () => void;
};

export function BookingActionToast({
  result,
  firstName,
  pending,
  onUndo,
}: Props) {
  const refund =
    result.refund &&
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: result.refund.currency,
      minimumFractionDigits: result.refund.amountMinorUnits % 100 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(result.refund.amountMinorUnits / 100);
  return (
    <div
      role="status"
      className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-lg bg-[#168a45] px-4 py-3 text-sm font-medium text-white shadow-lg"
    >
      <CheckCircle2 size={17} />
      <span>
        Request declined{refund ? ` · ${firstName} is refunded ${refund}` : ''}
      </span>
      <button
        type="button"
        onClick={onUndo}
        disabled={pending}
        className="font-semibold underline underline-offset-2 disabled:opacity-50"
      >
        Undo
      </button>
    </div>
  );
}
