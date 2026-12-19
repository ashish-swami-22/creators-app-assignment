import { useEffect, useId, useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { checkUsername } from '../auth/api';
import { AvatarUploader } from '../../components/ui/AvatarUploader';
import { Button } from '../../components/ui/Button';
import { FormField } from '../../components/ui/FormField';
import { Input } from '../../components/ui/Input';
import { CropPhoto } from './CropPhoto';
import { profileSchema } from './profileSchema';
import type { ProfileDraft } from './profileStore';

type ProfileFields = Pick<ProfileDraft, 'firstName' | 'lastName' | 'username'>;

export type ProfileCompletionProps = {
  titleId: string;
  descriptionId: string;
  onComplete: (profile: ProfileDraft) => Promise<void>;
  initialProfile?: ProfileFields | null;
  maxPhotoSizeBytes?: number;
};

export function ProfileCompletion({
  titleId,
  descriptionId,
  onComplete,
  initialProfile,
  maxPhotoSizeBytes = 5 * 1024 * 1024,
}: ProfileCompletionProps) {
  const firstNameId = useId();
  const lastNameId = useId();
  const usernameId = useId();
  const [source, setSource] = useState<File | null>(null);
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [photoSrc, setPhotoSrc] = useState<string>();
  const [photoError, setPhotoError] = useState<string>();
  const [missingPhoto, setMissingPhoto] = useState(false);
  const [submitError, setSubmitError] = useState<string>();
  const submitting = useRef(false);
  const {
    register,
    handleSubmit,
    getValues,
    control,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<ProfileFields>({
    defaultValues: {
      firstName: initialProfile?.firstName ?? '',
      lastName: initialProfile?.lastName ?? '',
      username: initialProfile?.username ?? '',
    },
    mode: 'onTouched',
  });
  const fields = useWatch({ control }) as ProfileFields;
  const valid = profileSchema.safeParse(fields).success;

  useEffect(() => {
    if (!source) return;
    let active = true;
    let url: string | undefined;
    const image = new Image();
    const rejectImage = (message: string) => {
      if (!active) return;
      setPhotoError(message);
      setSource(null);
    };

    void source
      .slice(0, 8)
      .arrayBuffer()
      .then((buffer) => {
        if (!active) return;
        const bytes = new Uint8Array(buffer);
        const png =
          source.type === 'image/png' &&
          [137, 80, 78, 71, 13, 10, 26, 10].every(
            (byte, index) => bytes[index] === byte,
          );
        const jpeg =
          source.type === 'image/jpeg' &&
          bytes[0] === 0xff &&
          bytes[1] === 0xd8 &&
          bytes[2] === 0xff;
        if (!png && !jpeg) {
          rejectImage('Choose a valid PNG or JPEG image.');
          return;
        }
        url = URL.createObjectURL(source);
        image.onload = () => {
          if (active) setCropSrc(url!);
        };
        image.onerror = () =>
          rejectImage(
            'This image could not be read. Please choose another photo.',
          );
        image.src = url;
      })
      .catch(() =>
        rejectImage(
          'This image could not be read. Please choose another photo.',
        ),
      );

    return () => {
      active = false;
      image.onload = null;
      image.onerror = null;
      if (url) URL.revokeObjectURL(url);
    };
  }, [source]);

  useEffect(() => {
    if (photoSrc) return () => URL.revokeObjectURL(photoSrc);
  }, [photoSrc]);

  function validateField(field: keyof ProfileFields, value: string) {
    const result = profileSchema.safeParse({ ...getValues(), [field]: value });
    if (result.success) return true;
    return (
      result.error.issues.find((issue) => issue.path[0] === field)?.message ??
      true
    );
  }

  function choosePhoto(file: File) {
    setPhotoError(undefined);
    if (file.type !== 'image/png' && file.type !== 'image/jpeg') {
      setPhotoError('Choose a PNG or JPEG image.');
      return;
    }
    if (file.size > maxPhotoSizeBytes) {
      setPhotoError(
        `Choose an image that is ${maxPhotoSizeBytes / (1024 * 1024)} MB or smaller.`,
      );
      return;
    }
    setSource(file);
  }

  function closeCrop() {
    setCropSrc(null);
    setSource(null);
  }

  async function submit(values: ProfileFields) {
    if (!photo) {
      setMissingPhoto(true);
      return;
    }
    if (submitting.current) return;
    const parsed = profileSchema.safeParse(values);
    if (!parsed.success) return;
    submitting.current = true;
    setSubmitError(undefined);
    try {
      await onComplete({ ...parsed.data, photo });
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : 'Could not complete your profile. Please try again.',
      );
    } finally {
      submitting.current = false;
    }
  }

  const usernameRegistration = register('username', {
    validate: (value) => validateField('username', value),
  });

  return (
    <>
      <div hidden={Boolean(cropSrc)} className="space-y-6">
        <div className="space-y-3 text-center">
          <h2
            id={cropSrc ? undefined : titleId}
            className="text-2xl font-semibold text-foreground"
          >
            Complete your profile
          </h2>
          <p
            id={cropSrc ? undefined : descriptionId}
            className="text-text-secondary"
          >
            This is how fans will see you.
          </p>
        </div>
        <form
          className="space-y-4"
          noValidate
          onSubmit={(event) => void handleSubmit(submit)(event)}
        >
          <div className="flex flex-col items-center gap-2">
            <AvatarUploader
              src={photoSrc}
              onChange={choosePhoto}
              disabled={isSubmitting || Boolean(source)}
              error={
                photoError ||
                (missingPhoto ? 'Add a profile photo to continue.' : undefined)
              }
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField
              id={firstNameId}
              label="First Name"
              error={errors.firstName?.message}
            >
              <Input
                {...register('firstName', {
                  validate: (value) => validateField('firstName', value),
                })}
                autoComplete="given-name"
                placeholder="First name"
                disabled={isSubmitting}
                error={Boolean(errors.firstName)}
              />
            </FormField>
            <FormField
              id={lastNameId}
              label="Last Name"
              error={errors.lastName?.message}
            >
              <Input
                {...register('lastName', {
                  validate: (value) => validateField('lastName', value),
                })}
                autoComplete="family-name"
                placeholder="Last name"
                disabled={isSubmitting}
                error={Boolean(errors.lastName)}
              />
            </FormField>
          </div>
          <FormField
            id={usernameId}
            label="Username"
            helperText={<>creators.app/{fields.username || 'username'}</>}
            error={errors.username?.message}
          >
            <Input
              {...usernameRegistration}
              onChange={(event) => {
                event.target.value = event.target.value.toLowerCase();
                if (errors.username?.type === 'availability') clearErrors('username');
                void usernameRegistration.onChange(event);
              }}
              onBlur={(event) => {
                const username = event.currentTarget.value;
                void usernameRegistration.onBlur(event);
                if (!profileSchema.shape.username.safeParse(username).success) return;
                void checkUsername(username).then(({ available }) => {
                  if (getValues('username') === username && !available) {
                    setError('username', { type: 'availability', message: 'Username is already taken.' });
                  }
                }).catch((error: unknown) => {
                  if (getValues('username') === username) {
                    setError('username', { type: 'availability', message: error instanceof Error ? error.message : 'Could not check username.' });
                  }
                });
              }}
              autoComplete="username"
              placeholder="Username"
              disabled={isSubmitting}
              error={Boolean(errors.username)}
            />
          </FormField>
          {submitError && (
            <p role="alert" className="text-sm text-error">
              {submitError}
            </p>
          )}
          <Button
            type="submit"
            fullWidth
            variant={valid && photo ? 'accent' : 'primary'}
            disabled={!valid || Boolean(source)}
            isLoading={isSubmitting}
          >
            Continue
          </Button>
        </form>
      </div>
      {cropSrc && (
        <CropPhoto
          imageSrc={cropSrc}
          titleId={titleId}
          descriptionId={descriptionId}
          onCancel={closeCrop}
          onSave={(blob) => {
            setPhoto(blob);
            setPhotoSrc(URL.createObjectURL(blob));
            setMissingPhoto(false);
            setPhotoError(undefined);
            closeCrop();
          }}
        />
      )}
    </>
  );
}
