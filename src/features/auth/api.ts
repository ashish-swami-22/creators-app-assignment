import type { CreatorProfile, ProfileDraft } from '../profile/profileStore';
import type { WebsiteSettings } from '../website-preview/websiteTheme';

export type AccountResult = 'existing-account' | 'new-account';
export type User = { id: string; email: string | null; phone: string | null };
export type AuthResult = { user: User; profile: CreatorProfile | null };
export type Session = AuthResult & { website: WebsiteSettings | null };

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(`/api${path}`, {
    credentials: 'same-origin',
    ...options,
  });
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    const message =
      body &&
      typeof body === 'object' &&
      'error' in body &&
      typeof body.error === 'string'
        ? body.error
        : 'Something went wrong. Please try again.';
    throw new ApiError(message, response.status);
  }
  if (response.status === 204) return undefined as T;
  const text = await response.text();
  return text ? (JSON.parse(text) as T) : (undefined as T);
}

function json(method: string, body: unknown): RequestInit {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
}

export async function lookupEmail(email: string): Promise<AccountResult> {
  return (
    await request<{ account: AccountResult }>(
      '/auth/lookup',
      json('POST', { email }),
    )
  ).account;
}
export const login = (email: string, password: string) =>
  request<AuthResult>('/auth/login', json('POST', { email, password }));
export const createAccount = (email: string, password: string) =>
  request<AuthResult>('/auth/register', json('POST', { email, password }));
export const sendOtp = (phone: string) =>
  request<{ resendAfter: number }>(
    '/auth/otp/request',
    json('POST', { phone }),
  );
export const verifyOtp = (phone: string, code: string) =>
  request<AuthResult>('/auth/otp/verify', json('POST', { phone, code }));
export const sendResetLink = (email: string) =>
  request<void>('/auth/reset/request', json('POST', { email }));
export const completeReset = (token: string, password: string) =>
  request<void>('/auth/reset/complete', json('POST', { token, password }));
export const getSession = () => request<Session>('/auth/me');
export async function logout() {
  await request<void>('/auth/logout', { method: 'POST' });
  if (typeof window !== 'undefined')
    window.dispatchEvent(new Event('creators:session-ended'));
  if (
    typeof window !== 'undefined' &&
    typeof BroadcastChannel !== 'undefined'
  ) {
    const channel = new BroadcastChannel('creators-session');
    channel.postMessage('logout');
    channel.close();
  }
}
export const getProfile = () =>
  request<{ profile: CreatorProfile | null }>('/profile');
export const checkUsername = (username: string) =>
  request<{ available: boolean }>(
    `/profile/availability?username=${encodeURIComponent(username)}`,
  );
export async function saveProfile(
  draft: ProfileDraft,
): Promise<CreatorProfile> {
  const { photo, ...fields } = draft;
  await request<{ profile: CreatorProfile }>('/profile', json('PUT', fields));
  const form = new FormData();
  form.append('photo', photo, 'profile.png');
  const profile = (
    await request<{ profile: CreatorProfile }>('/profile/photo', {
      method: 'POST',
      body: form,
    })
  ).profile;
  return {
    ...profile,
    photoUrl: profile.photoUrl ? `${profile.photoUrl}?v=${Date.now()}` : null,
  };
}
export const getWebsite = () =>
  request<{ website: WebsiteSettings | null }>('/website');
export async function saveWebsite(
  settings: WebsiteSettings,
): Promise<WebsiteSettings> {
  return (
    await request<{ website: WebsiteSettings }>(
      '/website',
      json('PUT', settings),
    )
  ).website;
}
