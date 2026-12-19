import { Button, type ButtonProps } from './Button';

export interface SocialAuthButtonProps extends Omit<
  ButtonProps,
  'children' | 'leftIcon' | 'variant' | 'fullWidth'
> {
  provider: 'google' | 'apple';
}

function GoogleIcon() {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 48 48">
      <path
        fill="#4285F4"
        d="M43.6 24.46c0-1.36-.12-2.68-.35-3.94H24v7.45h11a9.4 9.4 0 0 1-4.07 6.17v5h6.6c3.86-3.56 6.07-8.8 6.07-14.68Z"
      />
      <path
        fill="#34A853"
        d="M24 44c5.5 0 10.1-1.82 13.47-4.93l-6.6-5c-1.82 1.22-4.15 1.95-6.87 1.95-5.3 0-9.8-3.58-11.4-8.4H5.8v5.16A20 20 0 0 0 24 44Z"
      />
      <path
        fill="#FBBC05"
        d="M12.6 27.62a12 12 0 0 1 0-7.24v-5.16H5.8a20 20 0 0 0 0 17.56l6.8-5.16Z"
      />
      <path
        fill="#EA4335"
        d="M24 11.98c3 0 5.68 1.03 7.8 3.05l5.82-5.82A19.2 19.2 0 0 0 24 4 20 20 0 0 0 5.8 15.22l6.8 5.16c1.6-4.82 6.1-8.4 11.4-8.4Z"
      />
    </svg>
  );
}
function AppleIcon() {
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="currentColor"
    >
      <path d="M17.05 12.54c.02 2.42 2.12 3.23 2.14 3.24-.02.06-.34 1.17-1.12 2.32-.68 1-1.38 1.99-2.48 2.01-1.08.02-1.43-.64-2.67-.64-1.25 0-1.64.62-2.66.66-1.06.04-1.87-1.07-2.55-2.06-1.4-2.02-2.47-5.71-1.03-8.21.71-1.24 1.99-2.03 3.38-2.05 1.05-.02 2.05.71 2.67.71.63 0 1.81-.88 3.05-.75.52.02 1.98.21 2.92 1.59-.08.05-1.74 1.02-1.72 3.18ZM14.97 6.5c.57-.69.95-1.65.85-2.6-.82.03-1.82.54-2.42 1.23-.53.61-.99 1.59-.87 2.52.91.07 1.85-.46 2.44-1.15Z" />
    </svg>
  );
}

export function SocialAuthButton({
  provider,
  ...props
}: SocialAuthButtonProps) {
  return (
    <Button
      variant="secondary"
      fullWidth
      leftIcon={provider === 'google' ? <GoogleIcon /> : <AppleIcon />}
      {...props}
    >
      Sign in with {provider === 'google' ? 'Google' : 'Apple'}
    </Button>
  );
}
