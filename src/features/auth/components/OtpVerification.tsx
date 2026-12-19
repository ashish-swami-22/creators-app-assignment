import { useEffect, useId, useRef, useState } from 'react';
import { BackButton } from '../../../components/ui/BackButton';
import { Button } from '../../../components/ui/Button';
import { OTPInput } from '../../../components/ui/OTPInput';
import { formatIndianMobile } from '../phone';

export type OtpVerificationProps = {
  mobile: string;
  expiresAt: number;
  onResend: () => Promise<number>;
  onVerify: (otp: string) => Promise<boolean>;
  onBack: () => void;
  titleId: string;
  descriptionId: string;
};

export function OtpVerification({
  mobile,
  expiresAt,
  onResend,
  onVerify,
  onBack,
  titleId,
  descriptionId,
}: OtpVerificationProps) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState<'verify' | 'resend' | null>(null);
  const [localDeadline, setLocalDeadline] = useState<{
    source: number;
    value: number;
  } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const actionInProgress = useRef(false);
  const errorId = useId();
  const deadline =
    localDeadline?.source === expiresAt ? localDeadline.value : expiresAt;
  const secondsLeft = Math.max(0, Math.ceil((deadline - now) / 1000));
  const countdown = `${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(secondsLeft % 60).padStart(2, '0')}`;

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  async function verify() {
    if (actionInProgress.current || code.length !== 6) return;
    actionInProgress.current = true;
    setPending('verify');
    setError('');
    try {
      if (!(await onVerify(code)))
        setError('Incorrect code. Please try again.');
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : 'Could not verify the code. Please try again.',
      );
    } finally {
      actionInProgress.current = false;
      setPending(null);
    }
  }

  async function resend() {
    if (actionInProgress.current || Date.now() < deadline) return;
    actionInProgress.current = true;
    setPending('resend');
    setError('');
    try {
      const nextDeadline = await onResend();
      setLocalDeadline({ source: expiresAt, value: nextDeadline });
      setNow(Date.now());
      setCode('');
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : 'Could not resend the code. Please try again.',
      );
    } finally {
      actionInProgress.current = false;
      setPending(null);
    }
  }

  return (
    <div className="space-y-6">
      <BackButton onClick={onBack} disabled={pending !== null} />
      <div className="space-y-3 text-center">
        <h2 id={titleId} className="text-2xl font-semibold text-foreground">
          Enter verification code
        </h2>
        <p id={descriptionId} className="text-text-secondary">
          Enter the 6-digit code requested for{' '}
          {formatIndianMobile(mobile.slice(3))}.
        </p>
      </div>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          void verify();
        }}
      >
        <OTPInput
          value={code}
          onChange={(value) => {
            setCode(value);
            setError('');
          }}
          label="Verification code"
          disabled={pending !== null}
          error={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          className="justify-center"
        />
        {error && (
          <p
            id={errorId}
            role="alert"
            className="text-center text-sm text-error"
          >
            {error}
          </p>
        )}
        <div className="text-center text-sm text-text-secondary">
          {secondsLeft > 0 ? (
            <p>Didn't get a code? Resend in {countdown}</p>
          ) : (
            <>
              Didn't get a code?{' '}
              <Button
                variant="link"
                size="sm"
                disabled={pending !== null}
                isLoading={pending === 'resend'}
                onClick={() => void resend()}
              >
                Resend
              </Button>
            </>
          )}
        </div>
        <Button
          type="submit"
          fullWidth
          disabled={code.length !== 6 || pending !== null}
          isLoading={pending === 'verify'}
        >
          Verify
        </Button>
      </form>
    </div>
  );
}
