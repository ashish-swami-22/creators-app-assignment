import type { HTMLAttributes } from 'react';

export function Divider({
  className = '',
  ...props
}: HTMLAttributes<HTMLHRElement>) {
  return (
    <hr className={`border-0 border-t border-border ${className}`} {...props} />
  );
}
