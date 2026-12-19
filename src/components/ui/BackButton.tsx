import { ArrowLeft } from 'lucide-react';
import { Button, type ButtonProps } from './Button';

export function BackButton({
  'aria-label': label = 'Go back',
  ...props
}: ButtonProps) {
  return (
    <Button variant="ghost" size="sm" aria-label={label} {...props}>
      <ArrowLeft aria-hidden="true" size={20} />
    </Button>
  );
}
