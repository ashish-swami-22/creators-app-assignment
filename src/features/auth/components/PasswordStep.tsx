import { useId, useRef } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { BackButton } from '../../../components/ui/BackButton';
import { Button } from '../../../components/ui/Button';
import { EmailSummary } from '../../../components/ui/EmailSummary';
import { FormField } from '../../../components/ui/FormField';
import { PasswordInput } from '../../../components/ui/PasswordInput';
import { passwordSchema } from '../passwordSchema';

const existingPasswordSchema = z.string().min(1, 'Enter your password.');

type PasswordForm = { password: string };

export type PasswordStepProps = {
  mode: 'existing-account' | 'new-account' | 'password-reset';
  email: string;
  onBack: () => void;
  onEdit: () => void;
  onForgotPassword: () => void;
  onSubmitPassword: (password: string) => Promise<string | undefined>;
  titleId: string;
  descriptionId: string;
};

export function PasswordStep({
  mode,
  email,
  onBack,
  onEdit,
  onForgotPassword,
  onSubmitPassword,
  titleId,
  descriptionId,
}: PasswordStepProps) {
  const passwordId = useId();
  const submitting = useRef(false);
  const isReset = mode === 'password-reset';
  const isNewAccount = mode !== 'existing-account';
  const {
    register,
    handleSubmit,
    clearErrors,
    setError,
    control,
    formState: { errors, touchedFields, isSubmitted, isSubmitting },
  } = useForm<PasswordForm>({
    defaultValues: { password: '' },
    mode: 'onTouched',
  });
  const password = useWatch({ control, name: 'password' });
  const canSubmit = (
    isNewAccount ? passwordSchema : existingPasswordSchema
  ).safeParse(password).success;
  const passwordRegistration = register('password', {
    validate: (value) => {
      const result = (
        isNewAccount ? passwordSchema : existingPasswordSchema
      ).safeParse(value);
      return result.success || result.error.issues[0].message;
    },
    onChange: () => {
      if (errors.password?.type === 'server') clearErrors('password');
    },
  });
  const error =
    touchedFields.password || isSubmitted
      ? errors.password?.message
      : undefined;

  async function submitPassword({ password }: PasswordForm) {
    if (submitting.current) return;
    submitting.current = true;
    try {
      const message = await onSubmitPassword(password);
      if (message !== undefined) {
        setError('password', { type: 'server', message });
      }
    } finally {
      submitting.current = false;
    }
  }

  return (
    <div className="space-y-6">
      <BackButton onClick={onBack} disabled={isSubmitting} />
      {!isReset && <EmailSummary email={email} onEdit={onEdit} />}
      <div className="space-y-3 text-center">
        <h2 id={titleId} className="text-2xl font-semibold text-foreground">
          {isReset
            ? 'Reset your password'
            : isNewAccount
              ? 'Create a password'
              : 'Enter your password'}
        </h2>
        <p id={descriptionId} className="text-text-secondary">
          {isReset
            ? 'Choose a new password.'
            : isNewAccount
              ? "You're creating a new Creators.app account."
              : 'Welcome back! Enter your password to continue.'}
        </p>
      </div>
      <form
        className="space-y-4"
        noValidate
        onSubmit={(event) => void handleSubmit(submitPassword)(event)}
      >
        <FormField
          id={passwordId}
          label="Password"
          helperText={
            isNewAccount
              ? 'Use 8+ characters with a mix of letters, numbers & symbols.'
              : undefined
          }
          error={error}
          rightAction={
            !isNewAccount ? (
              <Button
                variant="link"
                size="sm"
                onClick={onForgotPassword}
                disabled={isSubmitting}
              >
                Forgot password?
              </Button>
            ) : undefined
          }
        >
          <PasswordInput
            {...passwordRegistration}
            autoComplete={isNewAccount ? 'new-password' : 'current-password'}
            autoFocus
            placeholder="Enter your password"
            disabled={isSubmitting}
            error={Boolean(error)}
          />
        </FormField>
        <Button
          type="submit"
          fullWidth
          disabled={!canSubmit}
          isLoading={isSubmitting}
        >
          {isReset
            ? 'Reset Password'
            : isNewAccount
              ? 'Create Account'
              : 'Log In'}
        </Button>
      </form>
    </div>
  );
}
