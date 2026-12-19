import { Modal } from '@/components/ui/Modal';

type UnsavedChangesModalProps = {
  context: 'leave' | 'pricing' | null;
  saving: boolean;
  error: string;
  onDiscard: () => void;
  onSave: () => void;
  onKeepEditing: () => void;
};

export function UnsavedChangesModal({
  context,
  saving,
  error,
  onDiscard,
  onSave,
  onKeepEditing,
}: UnsavedChangesModalProps) {
  const pricing = context === 'pricing';
  return (
    <Modal
      isOpen={context !== null}
      onClose={onKeepEditing}
      closeOnEscape={!saving}
      closeOnOutsideClick={!saving}
      size="440px"
      backdropClassName="!bg-black/40"
      aria-labelledby="unsaved-availability-title"
      aria-describedby="unsaved-availability-description"
      className="p-6"
    >
      <h2
        id="unsaved-availability-title"
        className="text-base font-semibold text-[#191919]"
      >
        Save changes to availability?
      </h2>
      <p
        id="unsaved-availability-description"
        className="mt-2 text-sm text-[#777]"
      >
        {pricing
          ? 'You changed your weekly hours. Save them before you switch to Pricing, or they’ll be lost.'
          : 'You changed your weekly hours. If you leave now, these changes won’t be saved.'}
      </p>
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="mt-4 flex gap-2">
        <button
          type="button"
          disabled={saving}
          onClick={onDiscard}
          className="flex-1 rounded-lg border border-[#e9e9e7] px-3 py-2 text-sm font-semibold disabled:opacity-50"
        >
          Discard
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={onSave}
          className="flex-1 rounded-lg bg-[#19191b] px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
        >
          {saving
            ? 'Saving…'
            : pricing
              ? 'Save availability'
              : 'Save and leave'}
        </button>
      </div>
      <button
        type="button"
        disabled={saving}
        onClick={onKeepEditing}
        className="mt-3 w-full rounded-lg px-3 py-2 text-sm font-medium text-[#555] hover:bg-[#f7f7f6] disabled:opacity-50"
      >
        {pricing ? 'Stay on Availability' : 'Keep editing'}
      </button>
    </Modal>
  );
}
