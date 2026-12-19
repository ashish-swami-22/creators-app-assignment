import { useEffect, useState } from 'react';
import { Button } from './components/ui/Button';
import { Input } from './components/ui/Input';
import { FormField } from './components/ui/FormField';
import { PasswordInput } from './components/ui/PasswordInput';
import { OTPInput } from './components/ui/OTPInput';
import { Modal } from './components/ui/Modal';
import { AuthModal } from './components/ui/AuthModal';
import { Avatar } from './components/ui/Avatar';
import { AvatarUploader } from './components/ui/AvatarUploader';
import { EmailSummary } from './components/ui/EmailSummary';
import { SocialAuthButton } from './components/ui/SocialAuthButton';

const sampleAvatar = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#dcd4ff"/><circle cx="50" cy="37" r="20" fill="#7757cc"/><path d="M15 100c2-25 15-37 35-37s33 12 35 37" fill="#7757cc"/></svg>')}`;

export default function ComponentPreview() {
  const [otp, setOtp] = useState('');
  const [errorOtp, setErrorOtp] = useState('123');
  const [disabledOtp, setDisabledOtp] = useState('123456');
  const [provider, setProvider] = useState<'google' | 'apple' | null>(null);
  const [modal, setModal] = useState<'basic' | 'standard' | 'profile' | null>(
    null,
  );
  const [uploadedName, setUploadedName] = useState('');
  const [uploadedUrl, setUploadedUrl] = useState('');
  const [errorPreviewUrl, setErrorPreviewUrl] = useState('');
  const [editingEmail, setEditingEmail] = useState(false);

  useEffect(
    () => () => {
      if (uploadedUrl) URL.revokeObjectURL(uploadedUrl);
    },
    [uploadedUrl],
  );
  useEffect(
    () => () => {
      if (errorPreviewUrl) URL.revokeObjectURL(errorPreviewUrl);
    },
    [errorPreviewUrl],
  );

  return (
    <main className="mx-auto max-w-5xl space-y-12 px-4 py-10 text-foreground sm:px-8">
      <header>
        <h1 className="text-3xl font-semibold">Component preview</h1>
        <p className="mt-2 text-text-secondary">
          Reusable UI components and their states.
        </p>
      </header>

      <section className="space-y-4" aria-labelledby="buttons-heading">
        <h2 id="buttons-heading" className="text-xl font-semibold">
          Buttons
        </h2>
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary">Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="accent">Accent</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="link">Link</Button>
          <Button disabled>Disabled</Button>
          <Button isLoading>Loading</Button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm">Small</Button>
          <Button size="md">Medium</Button>
          <Button size="lg">Large</Button>
        </div>
        <Button fullWidth>Full width</Button>
      </section>

      <section className="space-y-4" aria-labelledby="fields-heading">
        <h2 id="fields-heading" className="text-xl font-semibold">
          Form fields
        </h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <FormField
            id="preview-name"
            label="Name"
            helperText="Your public display name."
          >
            <Input id="preview-name" placeholder="Enter your name" />
          </FormField>
          <FormField
            id="preview-email-error"
            label="Email"
            error="Enter a valid email address."
          >
            <Input
              id="preview-email-error"
              type="email"
              defaultValue="invalid"
              error
            />
          </FormField>
          <FormField id="preview-disabled" label="Disabled field">
            <Input
              id="preview-disabled"
              value="Unavailable"
              disabled
              readOnly
            />
          </FormField>
          <FormField
            id="preview-password"
            label="Password"
            helperText="Choose a secure password."
          >
            <PasswordInput id="preview-password" autoComplete="new-password" />
          </FormField>
          <FormField
            id="preview-action"
            label="Email with action"
            rightAction={
              <button
                type="button"
                className="text-accent underline"
                onClick={() => setEditingEmail(true)}
              >
                Edit
              </button>
            }
          >
            <Input
              id="preview-action"
              type="email"
              defaultValue="creator@example.com"
            />
          </FormField>
        </div>
      </section>

      <section className="space-y-4" aria-labelledby="otp-heading">
        <h2 id="otp-heading" className="text-xl font-semibold">
          Verification codes
        </h2>
        <div className="space-y-4">
          <div>
            <p className="mb-2 text-sm">Enter a code</p>
            <OTPInput
              label="Verification code"
              value={otp}
              onChange={setOtp}
              length={6}
            />
          </div>
          <div>
            <p className="mb-2 text-sm">Error</p>
            <OTPInput
              label="Invalid code"
              value={errorOtp}
              onChange={setErrorOtp}
              length={6}
              error
            />
          </div>
          <div>
            <p className="mb-2 text-sm">Disabled</p>
            <OTPInput
              label="Disabled code"
              value={disabledOtp}
              onChange={setDisabledOtp}
              length={6}
              disabled
            />
          </div>
        </div>
      </section>

      <section className="space-y-4" aria-labelledby="avatar-heading">
        <h2 id="avatar-heading" className="text-xl font-semibold">
          Avatars
        </h2>
        <div className="flex flex-wrap items-center gap-4">
          <Avatar alt="Placeholder avatar" size={48} />
          <Avatar src={sampleAvatar} alt="Sample uploaded avatar" size={96} />
          <AvatarUploader
            src={uploadedUrl || sampleAvatar}
            alt="Sample uploaded avatar"
            onChange={(file) => {
              setUploadedName(file.name);
              setUploadedUrl(URL.createObjectURL(file));
            }}
          />
          <AvatarUploader
            onChange={(file) => setUploadedName(file.name)}
            disabled
          />
          <AvatarUploader
            src={errorPreviewUrl}
            onChange={(file) => {
              setUploadedName(file.name);
              setErrorPreviewUrl(URL.createObjectURL(file));
            }}
            error="Choose an image file."
          />
        </div>
        {uploadedName && (
          <p className="text-sm text-text-secondary">
            Selected file: {uploadedName}
          </p>
        )}
      </section>

      <section className="space-y-4" aria-labelledby="auth-heading">
        <h2 id="auth-heading" className="text-xl font-semibold">
          Authentication
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <SocialAuthButton
            provider="google"
            onClick={() => setProvider('google')}
          />
          <SocialAuthButton
            provider="apple"
            onClick={() => setProvider('apple')}
          />
        </div>
        {provider && (
          <p role="status" className="text-sm text-text-secondary">
            Selected provider: {provider}
          </p>
        )}
        {editingEmail ? (
          <FormField id="preview-edit-email" label="Edit email">
            <Input
              id="preview-edit-email"
              type="email"
              defaultValue="creator@example.com"
            />
          </FormField>
        ) : (
          <EmailSummary
            email="creator@example.com"
            onEdit={() => setEditingEmail(true)}
          />
        )}
      </section>

      <section className="space-y-4" aria-labelledby="modals-heading">
        <h2 id="modals-heading" className="text-xl font-semibold">
          Modals
        </h2>
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => setModal('basic')}>Open modal</Button>
          <Button onClick={() => setModal('standard')}>
            Open standard auth modal
          </Button>
          <Button onClick={() => setModal('profile')}>
            Open profile auth modal
          </Button>
        </div>
      </section>

      <Modal
        isOpen={modal === 'basic'}
        onClose={() => setModal(null)}
        aria-labelledby="preview-modal-title"
      >
        <h2 id="preview-modal-title" className="text-xl font-semibold">
          Modal preview
        </h2>
        <p className="mt-2 text-text-secondary">This is a reusable modal.</p>
        <div className="mt-6">
          <Button onClick={() => setModal(null)}>Close</Button>
        </div>
      </Modal>
      <AuthModal
        isOpen={modal === 'standard'}
        onClose={() => setModal(null)}
        size="standard"
        backdrop="faded"
        aria-labelledby="preview-auth-title"
      >
        <h2 id="preview-auth-title" className="text-xl font-semibold">
          Standard authentication
        </h2>
        <p className="mt-2 text-text-secondary">
          A standard modal with a faded backdrop.
        </p>
      </AuthModal>
      <AuthModal
        isOpen={modal === 'profile'}
        onClose={() => setModal(null)}
        size="profile"
        backdrop="blurred"
        aria-labelledby="preview-profile-title"
      >
        <h2 id="preview-profile-title" className="text-xl font-semibold">
          Profile setup
        </h2>
        <p className="mt-2 text-text-secondary">
          A profile modal with a blurred backdrop.
        </p>
      </AuthModal>
    </main>
  );
}
