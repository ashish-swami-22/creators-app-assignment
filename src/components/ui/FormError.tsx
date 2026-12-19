import type { HTMLAttributes } from 'react';

export function FormError({
  className = '',
  ...props
}: HTMLAttributes<HTMLParagraphElement>) {
  return <p className={`text-sm text-error ${className}`} {...props} />;
}
