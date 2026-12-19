import { useEffect, useId, useRef, useState } from 'react';
import { AuthModal } from '@/components/ui/AuthModal';
import { LandingPage } from '@/features/landing/LandingPage';
import { EmailAuthContent } from './components/EmailAuthModal';
import { PasswordStep } from './components/PasswordStep';
import { RecoveryStep } from './components/RecoveryStep';
import { MobileEntry } from './components/MobileEntry';
import { OtpVerification } from './components/OtpVerification';
import { ProfileCompletion } from '@/features/profile/ProfileCompletion';
import { WebsitePage } from '@/features/website-preview/WebsitePage';
import {
  useWebsiteTheme,
  type WebsiteSettings,
} from '@/features/website-preview/websiteTheme';
import type {
  CreatorProfile,
  ProfileDraft,
} from '@/features/profile/profileStore';
import { useAuthFlow } from './authFlow';
import {
  createAccount,
  login,
  lookupEmail,
  saveProfile,
  sendResetLink,
  completeReset,
  sendOtp,
  verifyOtp,
  getSession,
  ApiError,
  type AccountResult,
  type AuthResult,
  type User,
} from './api';

export interface AuthLandingProps {
  onAccountResult?: (result: AccountResult, email: string) => void;
  onMobileEntry?: () => void;
  onSocialAuth?: (provider: 'google' | 'apple') => void;
  onAuthenticated?: (user: User) => void;
  onProfileComplete?: (profile: CreatorProfile) => void;
  onCompleteWebsite?: (
    settings: WebsiteSettings,
    profile: CreatorProfile,
  ) => void;
  onSkipToDashboard?: (
    settings: WebsiteSettings,
    profile: CreatorProfile,
  ) => void;
}

export function AuthLanding({
  onAccountResult,
  onMobileEntry,
  onSocialAuth,
  onAuthenticated,
  onProfileComplete,
  onCompleteWebsite,
  onSkipToDashboard,
}: AuthLandingProps) {
  const [isOpen, setIsOpen] = useState(() =>
    new URLSearchParams(window.location.search).has('resetToken'),
  );
  const [success, setSuccess] = useState(false);
  const [resetDone, setResetDone] = useState(false);
  const [restoreError, setRestoreError] = useState('');
  const sessionGeneration = useRef(0);
  const [resetToken, setResetToken] = useState(() =>
    new URLSearchParams(window.location.search).get('resetToken'),
  );
  const step = useAuthFlow((state) => state.step);
  const email = useAuthFlow((state) => state.email);
  const mobile = useAuthFlow((state) => state.mobile);
  const otpExpiresAt = useAuthFlow((state) => state.otpExpiresAt);
  const profile = useAuthFlow((state) => state.profile);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    if (resetToken) {
      const url = new URL(window.location.href);
      url.searchParams.delete('resetToken');
      window.history.replaceState(null, '', url);
      useAuthFlow.getState().setStep('password-reset');
      return;
    }
    let active = true;
    const generation = sessionGeneration.current;
    getSession()
      .then((session) => {
        if (!active || generation !== sessionGeneration.current) return;
        const flow = useAuthFlow.getState();
        flow.setSession(session.user);
        flow.setProfile(session.profile);
        useWebsiteTheme.getState().setSettings(session.website);
        flow.setStep(
          session.profile?.completed ? 'website-preview' : 'profile-completion',
        );
        if (!session.profile?.completed) setIsOpen(true);
      })
      .catch((error: unknown) => {
        if (!active || generation !== sessionGeneration.current) return;
        if (error instanceof ApiError && error.status === 401) {
          useAuthFlow.getState().setSession(null);
          useAuthFlow.getState().setProfile(null);
          useAuthFlow.getState().reset();
          useWebsiteTheme.getState().setSettings(null);
        } else {
          setRestoreError(
            error instanceof Error
              ? error.message
              : 'Could not restore your session.',
          );
        }
      });
    return () => {
      active = false;
    };
  }, [resetToken]);

  async function continueAuthenticated(result: AuthResult) {
    sessionGeneration.current += 1;
    const session = await getSession();
    setRestoreError('');
    useAuthFlow.getState().setSession(result.user);
    useAuthFlow.getState().setProfile(session.profile);
    useWebsiteTheme.getState().setSettings(session.website);
    if (session.profile?.completed) {
      useAuthFlow.getState().setStep('website-preview');
      setIsOpen(false);
      onAuthenticated?.(result.user);
    } else {
      useAuthFlow.getState().setStep('profile-completion');
      setIsOpen(true);
    }
  }

  async function completeProfile(draft: ProfileDraft) {
    const profile = await saveProfile(draft);
    useAuthFlow.getState().setProfile(profile);
    useAuthFlow.getState().setStep('website-preview');
    setIsOpen(false);
    onProfileComplete?.(profile);
  }

  async function handleEmailSubmit(nextEmail: string) {
    const result = await lookupEmail(nextEmail);
    useAuthFlow.getState().setEmail(nextEmail);
    useAuthFlow.getState().setStep(result);
    onAccountResult?.(result, nextEmail);
  }

  async function handlePasswordSubmit(
    password: string,
  ): Promise<string | undefined> {
    try {
      if (step === 'password-reset' && resetToken) {
        await completeReset(resetToken, password);
        setResetToken(null);
        setResetDone(true);
        setSuccess(true);
      } else {
        const result =
          step === 'existing-account'
            ? await login(email, password)
            : await createAccount(email, password);
        await continueAuthenticated(result);
      }
      return undefined;
    } catch (error) {
      return error instanceof Error
        ? error.message
        : 'Unable to continue. Please try again.';
    }
  }

  async function sendCode(number: string) {
    const { resendAfter } = await sendOtp(number);
    const deadline = Date.now() + resendAfter * 1000;
    useAuthFlow.getState().setOtpExpiresAt(deadline);
    return deadline;
  }

  async function handleOtpVerify(code: string) {
    const result = await verifyOtp(`+91${mobile}`, code);
    await continueAuthenticated(result);
    return true;
  }

  function close() {
    setIsOpen(false);
    setSuccess(false);
    setResetDone(false);
    setResetToken(null);
    const flow = useAuthFlow.getState();
    flow.reset();
    if (flow.session && !flow.profile?.completed)
      flow.setStep('profile-completion');
  }

  if (step === 'website-preview' && profile) {
    const finish = (
      settings: WebsiteSettings,
      callback?: (settings: WebsiteSettings, profile: CreatorProfile) => void,
    ) => {
      if (callback) callback(settings, profile);
      else if (onAuthenticated && useAuthFlow.getState().session) {
        onAuthenticated(useAuthFlow.getState().session!);
      } else {
        window.location.assign('/bookings');
      }
    };
    return (
      <WebsitePage
        profile={profile}
        onComplete={(settings) => finish(settings, onCompleteWebsite)}
        onSkip={(settings) => finish(settings, onSkipToDashboard)}
      />
    );
  }

  return (
    <>
      {restoreError && (
        <p role="alert" className="p-4 text-center text-sm text-red-600">
          {restoreError}
        </p>
      )}
      <LandingPage
        onAuthEntry={() => {
          const { session, profile } = useAuthFlow.getState();
          if (session) {
            if (profile?.completed) {
              useAuthFlow.getState().setStep('website-preview');
              return;
            }
            useAuthFlow.getState().setStep('profile-completion');
          }
          setIsOpen(true);
        }}
      />
      <AuthModal
        isOpen={isOpen}
        onClose={close}
        size={step === 'profile-completion' ? 'profile' : 'standard'}
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
      >
        {success ? (
          <div className="space-y-3 text-center" role="status">
            <h2 id={titleId} className="text-2xl font-semibold">
              {resetDone ? 'Password reset' : "You're signed in"}
            </h2>
            <p id={descriptionId} className="text-text-secondary">
              {resetDone
                ? 'Your password has been reset. You can now sign in.'
                : 'Your account is ready. Continue when the next step is available.'}
            </p>
          </div>
        ) : step === 'profile-completion' ? (
          <ProfileCompletion
            titleId={titleId}
            descriptionId={descriptionId}
            initialProfile={profile}
            onComplete={completeProfile}
          />
        ) : step === 'email-entry' ? (
          <EmailAuthContent
            initialEmail={email}
            onSubmitEmail={handleEmailSubmit}
            onMobileEntry={(draft) => {
              useAuthFlow.getState().setEmail(draft);
              useAuthFlow.getState().setStep('mobile-entry');
              onMobileEntry?.();
            }}
            onSocialAuth={onSocialAuth}
            titleId={titleId}
            descriptionId={descriptionId}
          />
        ) : step === 'mobile-entry' ? (
          <MobileEntry
            value={mobile}
            onChange={(value) => useAuthFlow.getState().setMobile(value)}
            onUseEmail={() => useAuthFlow.getState().setStep('email-entry')}
            onSend={async (number) => {
              await sendCode(number);
              useAuthFlow.getState().setStep('otp-verification');
            }}
            titleId={titleId}
            descriptionId={descriptionId}
          />
        ) : step === 'otp-verification' ? (
          <OtpVerification
            mobile={`+91${mobile}`}
            expiresAt={otpExpiresAt}
            onResend={() => sendCode(`+91${mobile}`)}
            onVerify={handleOtpVerify}
            onBack={() => useAuthFlow.getState().setStep('mobile-entry')}
            titleId={titleId}
            descriptionId={descriptionId}
          />
        ) : step === 'password-recovery' ||
          step === 'password-recovery-confirmation' ? (
          <RecoveryStep
            mode={step === 'password-recovery' ? 'reset' : 'confirmation'}
            email={email}
            onBack={() =>
              useAuthFlow
                .getState()
                .setStep(
                  step === 'password-recovery'
                    ? 'existing-account'
                    : 'password-recovery',
                )
            }
            onEdit={() => useAuthFlow.getState().setStep('email-entry')}
            onLogin={() => useAuthFlow.getState().setStep('existing-account')}
            onSend={async () => {
              await sendResetLink(email);
              useAuthFlow.getState().setStep('password-recovery-confirmation');
            }}
            titleId={titleId}
            descriptionId={descriptionId}
          />
        ) : (
          <PasswordStep
            mode={
              step === 'password-reset'
                ? 'password-reset'
                : step === 'new-account'
                  ? 'new-account'
                  : 'existing-account'
            }
            email={email}
            onBack={() => useAuthFlow.getState().setStep('email-entry')}
            onEdit={() => useAuthFlow.getState().setStep('email-entry')}
            onForgotPassword={() =>
              useAuthFlow.getState().setStep('password-recovery')
            }
            onSubmitPassword={handlePasswordSubmit}
            titleId={titleId}
            descriptionId={descriptionId}
          />
        )}
      </AuthModal>
    </>
  );
}
