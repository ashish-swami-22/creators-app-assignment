import { Plus } from 'lucide-react';
import { useId } from 'react';
import { Avatar } from './Avatar';

export interface AvatarUploaderProps {
  onChange: (file: File) => void;
  disabled?: boolean;
  error?: string;
  src?: string;
  alt?: string;
  size?: number;
  className?: string;
}

export function AvatarUploader({
  onChange,
  disabled = false,
  error,
  src,
  alt = 'Profile picture',
  size = 96,
  className = '',
}: AvatarUploaderProps) {
  const errorId = useId();

  return (
    <div className={`inline-flex flex-col items-start gap-2 ${className}`}>
      <label
        className={`relative inline-flex rounded-full ${disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}
      >
        <input
          type="file"
          accept="image/png,image/jpeg"
          disabled={disabled}
          aria-label={src ? 'Replace profile picture' : 'Add profile picture'}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className="peer sr-only"
          onChange={(event) => {
            const selected = event.currentTarget.files?.[0];
            event.currentTarget.value = '';
            if (selected) {
              onChange(selected);
            }
          }}
        />
        <span
          className={`rounded-full peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent ${error ? 'ring-2 ring-error' : ''}`}
        >
          <Avatar src={src} alt={alt} size={size} />
        </span>
        {!src && (
          <span
            aria-hidden="true"
            className="absolute right-0 bottom-0 flex h-7 w-7 items-center justify-center rounded-full bg-primary text-primary-foreground"
          >
            <Plus className="h-4 w-4" />
          </span>
        )}
      </label>
      {src && (
        <label
          className={`text-sm text-foreground underline ${disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}
        >
          <input
            type="file"
            accept="image/png,image/jpeg"
            disabled={disabled}
            aria-label="Replace profile picture"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            className="peer sr-only"
            onChange={(event) => {
              const selected = event.currentTarget.files?.[0];
              event.currentTarget.value = '';
              if (selected) {
                onChange(selected);
              }
            }}
          />
          <span className="peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent">
            Replace Photo
          </span>
        </label>
      )}
      {error && (
        <p id={errorId} className="text-sm text-error">
          {error}
        </p>
      )}
    </div>
  );
}
