import type { HTMLAttributes } from 'react';

export function LogoPlaceholder({
  className = '',
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={`size-12 rounded-full bg-image-placeholder ${className}`}
      {...props}
    />
  );
}
