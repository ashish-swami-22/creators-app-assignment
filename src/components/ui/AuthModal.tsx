import { Modal, type ModalProps } from './Modal';

export type AuthModalProps = Omit<ModalProps, 'size' | 'backdropClassName'> & {
  size?: 'standard' | 'profile';
  backdrop?: 'faded' | 'blurred';
};

export function AuthModal({
  size = 'standard',
  backdrop = 'faded',
  style,
  ...props
}: AuthModalProps) {
  return (
    <Modal
      {...props}
      size={size === 'profile' ? 'narrow' : 'standard'}
      backdropClassName={
        backdrop === 'blurred' ? 'backdrop-blur-[var(--background-blur)]' : ''
      }
      style={{
        padding:
          size === 'profile'
            ? 'min(var(--profile-modal-padding), 6vw)'
            : 'min(var(--modal-padding), 6vw)',
        ...style,
      }}
    />
  );
}
