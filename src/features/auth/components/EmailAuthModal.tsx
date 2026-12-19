import { useId, useState } from 'react';
import { Smartphone } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '../../../components/ui/Button';
import { Divider } from '../../../components/ui/Divider';
import { FormField } from '../../../components/ui/FormField';
import { Input } from '../../../components/ui/Input';
import { LogoPlaceholder } from '../../../components/ui/LogoPlaceholder';
import { SocialAuthButton } from '../../../components/ui/SocialAuthButton';

const emailSchema = z.email();

type EmailForm = { email: string };

export type EmailAuthContentProps = {
  initialEmail: string;
  onSubmitEmail: (email: string) => Promise<void>;
  onMobileEntry?: (email: string) => void;
  onSocialAuth?: (provider: 'google' | 'apple') => void;
  titleId: string;
  descriptionId: string;
};

export function EmailAuthContent({
  initialEmail,
  onSubmitEmail,
  onMobileEntry,
  onSocialAuth,
  titleId,
  descriptionId,
}: EmailAuthContentProps) {
  const emailId = useId();
  const [submitError, setSubmitError] = useState('');
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, touchedFields, isSubmitting },
  } = useForm<EmailForm>({
    defaultValues: { email: initialEmail },
    mode: 'onChange',
  });
  const email = useWatch({ control, name: 'email' });
  const isValidEmail = emailSchema.safeParse(email).success;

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

      <form
        className="space-y-4"
        noValidate
        onSubmit={handleSubmit(async ({ email: submittedEmail }) => {
          setSubmitError('');
          try {
            await onSubmitEmail(submittedEmail);
          } catch (error) {
            setSubmitError(
              error instanceof Error
                ? error.message
                : 'Could not check your email. Please try again.',
            );
          }
        })}
      >
        <FormField
          id={emailId}
          label="Email"
          rightAction={
            <button
              type="button"
              onClick={() => onMobileEntry?.(email ?? '')}
              disabled={isSubmitting}
              className="inline-flex items-center gap-1 text-sm text-text-secondary hover:text-foreground disabled:cursor-not-allowed"
            >
              <Smartphone aria-hidden="true" size={16} />
              Use Mobile Number
            </button>
          }
          error={touchedFields.email ? errors.email?.message : undefined}
        >
          <Input
            {...register('email', {
              validate: (value) =>
                emailSchema.safeParse(value).success ||
                'Enter a valid email address.',
            })}
            type="email"
            autoComplete="email"
            autoFocus
            placeholder="you@email.com"
            disabled={isSubmitting}
            error={Boolean(touchedFields.email && errors.email)}
          />
        </FormField>
        {submitError && (
          <p role="alert" className="text-sm text-red-600">
            {submitError}
          </p>
        )}
        <Button
          type="submit"
          fullWidth
          disabled={!isValidEmail}
          isLoading={isSubmitting}
        >
          Continue with Email
        </Button>
      </form>

      <Divider />
      <div className="space-y-3">
        <SocialAuthButton
          provider="google"
          onClick={() => onSocialAuth?.('google')}
          disabled={isSubmitting}
        />
        <SocialAuthButton
          provider="apple"
          onClick={() => onSocialAuth?.('apple')}
          disabled={isSubmitting}
        />
      </div>
    </div>
  );
}
