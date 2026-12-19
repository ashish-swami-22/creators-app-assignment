import { create } from 'zustand';
import type { User } from './api';
import type { CreatorProfile } from '../profile/profileStore';

export type AuthStep =
  | 'email-entry'
  | 'existing-account'
  | 'new-account'
  | 'mobile-entry'
  | 'otp-verification'
  | 'password-recovery'
  | 'password-recovery-confirmation'
  | 'password-reset'
  | 'profile-completion'
  | 'website-preview';

interface AuthFlowState {
  step: AuthStep;
  email: string;
  mobile: string;
  otpExpiresAt: number;
  session: User | null;
  profile: CreatorProfile | null;
  setStep: (step: AuthStep) => void;
  setEmail: (email: string) => void;
  setMobile: (mobile: string) => void;
  setOtpExpiresAt: (otpExpiresAt: number) => void;
  setSession: (session: User | null) => void;
  setProfile: (profile: CreatorProfile | null) => void;
  reset: () => void;
}

export const useAuthFlow = create<AuthFlowState>((set) => ({
  step: 'email-entry',
  email: '',
  mobile: '',
  otpExpiresAt: 0,
  session: null,
  profile: null,
  setStep: (step) => set({ step }),
  setEmail: (email) => set({ email }),
  setMobile: (mobile) => set({ mobile }),
  setOtpExpiresAt: (otpExpiresAt) => set({ otpExpiresAt }),
  setSession: (session) => set({ session }),
  setProfile: (profile) => set({ profile }),
  reset: () =>
    set({ step: 'email-entry', email: '', mobile: '', otpExpiresAt: 0 }),
}));
