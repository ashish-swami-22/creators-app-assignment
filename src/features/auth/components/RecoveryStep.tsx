import { useEffect, useRef, useState } from 'react';
import { BackButton } from '../../../components/ui/BackButton';
import { Button } from '../../../components/ui/Button';
import { EmailSummary } from '../../../components/ui/EmailSummary';

export type RecoveryStepProps = {
  mode: 'reset' | 'confirmation';
  email: string;
  onBack: () => void;
  onEdit: () => void;
  onLogin: () => void;
  onSend: () => Promise<void>;
  titleId: string;
  descriptionId: string;
  cooldownSeconds?: number;
};

export function RecoveryStep({
  mode,
  email,
  onBack,
  onEdit,
  onLogin,
  onSend,
  titleId,
  descriptionId,
  cooldownSeconds = 30,
}: RecoveryStepProps) {
  const sending = useRef(false);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState('');

  async function send(): Promise<boolean> {
    if (sending.current) return false;
    sending.current = true;
    setIsSending(true);
    setError('');
    try {
      await onSend();
      return true;
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Could not request a reset. Please try again.',
      );
      return false;
    } finally {
      sending.current = false;
      setIsSending(false);
    }
  }

  if (mode === 'confirmation') {
    return (
      <RecoveryConfirmation
        email={email}
        onBack={onBack}
        onEdit={onEdit}
        onLogin={onLogin}
        onSend={send}
        isSending={isSending}
        error={error}
        titleId={titleId}
        descriptionId={descriptionId}
        cooldownSeconds={cooldownSeconds}
      />
    );
  }

  return (
    <div className="space-y-6">
      <BackButton onClick={onBack} disabled={isSending} />
      <EmailSummary email={email} onEdit={onEdit} />
      <div className="space-y-3 text-center">
        <h2 id={titleId} className="text-2xl font-semibold text-foreground">
          Reset your password
        </h2>
        <p id={descriptionId} className="text-text-secondary">
          Request a password reset for the email above.
        </p>
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        <Button type="submit" fullWidth isLoading={isSending}>
          Send Reset Link
        </Button>
      </form>
    </div>
  );
}

type RecoveryConfirmationProps = Pick<
  RecoveryStepProps,
  'email' | 'onBack' | 'onEdit' | 'onLogin' | 'titleId' | 'descriptionId'
> & {
  onSend: () => Promise<boolean>;
  isSending: boolean;
  error: string;
  cooldownSeconds: number;
};

function RecoveryConfirmation({
  email,
  onBack,
  onEdit,
  onLogin,
  onSend,
  isSending,
  error,
  titleId,
  descriptionId,
  cooldownSeconds,
}: RecoveryConfirmationProps) {
  const [deadline, setDeadline] = useState(
    () => Date.now() + cooldownSeconds * 1000,
  );
  const [now, setNow] = useState(() => Date.now());
  const remaining = Math.max(0, Math.ceil((deadline - now) / 1000));
  const coolingDown = remaining > 0;

  useEffect(() => {
    if (!coolingDown) return;
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [coolingDown]);

  async function resend() {
    if (await onSend()) {
      const current = Date.now();
      setNow(current);
      setDeadline(current + cooldownSeconds * 1000);
    }
  }

  return (
    <div className="space-y-6">
      <BackButton onClick={onBack} disabled={isSending} />
      <EmailSummary email={email} onEdit={onEdit} />
      <div className="space-y-3 text-center">
        <h2 id={titleId} className="text-2xl font-semibold text-foreground">
          Reset requested
        </h2>
        <p id={descriptionId} className="break-words text-text-secondary">
          If an account exists for {email}, a password reset has been requested.
        </p>
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      <Button fullWidth onClick={onLogin} disabled={isSending}>
        Back to Log In
      </Button>
      <div className="text-center text-text-secondary">
        <Button
          variant="link"
          onClick={() => void resend()}
          disabled={remaining > 0}
          isLoading={isSending}
        >
          {remaining > 0 ? `Resend link in ${remaining}s` : 'Resend link'}
        </Button>
      </div>
    </div>
  );
}
