import { User } from 'lucide-react';
import { useState } from 'react';

export interface AvatarProps {
  src?: string;
  alt: string;
  size?: number;
  className?: string;
}

export function Avatar({ src, alt, size = 96, className = '' }: AvatarProps) {
  const [failedSrc, setFailedSrc] = useState<string>();
  const showImage = Boolean(src && src !== failedSrc);

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-image-placeholder text-text-secondary ${className}`}
      style={{ width: size, height: size }}
      role={showImage ? undefined : 'img'}
      aria-label={showImage ? undefined : alt}
    >
      {showImage ? (
        <img
          src={src}
          alt={alt}
          className="h-full w-full object-cover"
          onError={() => setFailedSrc(src)}
        />
      ) : (
        <User aria-hidden="true" className="h-1/2 w-1/2" />
      )}
    </span>
  );
}
