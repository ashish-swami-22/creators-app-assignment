import { useCallback, useEffect, useRef, useState } from 'react';
import Cropper from 'react-easy-crop';
import type { Area } from 'react-easy-crop';
import { Button } from '../../components/ui/Button';

export type CropPhotoProps = {
  imageSrc: string;
  onCancel: () => void;
  onSave: (blob: Blob) => void;
  titleId: string;
  descriptionId: string;
};

function cropImage(imageSrc: string, area: Area): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onerror = () => reject(new Error('Unable to load the image'));
    image.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = area.width;
        canvas.height = area.height;
        const context = canvas.getContext('2d');
        if (!context || !canvas.width || !canvas.height) {
          reject(new Error('Unable to create the crop'));
          return;
        }
        context.drawImage(
          image,
          area.x,
          area.y,
          area.width,
          area.height,
          0,
          0,
          canvas.width,
          canvas.height,
        );
        canvas.toBlob(
          (blob) =>
            blob ? resolve(blob) : reject(new Error('Unable to save the crop')),
          'image/png',
        );
      } catch (error) {
        reject(error);
      }
    };
    image.src = imageSrc;
  });
}

export function CropPhoto({
  imageSrc,
  onCancel,
  onSave,
  titleId,
  descriptionId,
}: CropPhotoProps) {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedArea, setCroppedArea] = useState<Area | null>(null);
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const active = useRef(true);
  const saving = useRef(false);

  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);

  const onCropComplete = useCallback((_area: Area, pixels: Area) => {
    setCroppedArea(pixels);
  }, []);

  async function savePhoto() {
    if (!croppedArea || saving.current) return;
    saving.current = true;
    setIsSaving(true);
    setError('');
    try {
      const blob = await cropImage(imageSrc, croppedArea);
      if (active.current) onSave(blob);
    } catch {
      if (active.current)
        setError('Could not crop your photo. Please try again.');
    } finally {
      saving.current = false;
      if (active.current) setIsSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-3 text-center">
        <h2 id={titleId} className="text-2xl font-semibold text-foreground">
          Crop your photo
        </h2>
        <p id={descriptionId} className="text-text-secondary">
          For best results, use a PNG or JPG image at least 300 × 300px.
        </p>
      </div>

      <div className="relative mx-auto aspect-square w-full max-w-sm overflow-hidden rounded-md bg-surface-muted">
        <Cropper
          image={imageSrc}
          crop={crop}
          zoom={zoom}
          aspect={1}
          cropShape="round"
          showGrid={false}
          onCropChange={setCrop}
          onZoomChange={setZoom}
          onCropComplete={onCropComplete}
        />
      </div>

      <div className="space-y-2">
        <label
          htmlFor={`${titleId}-zoom`}
          className="block text-sm font-medium text-foreground"
        >
          Zoom
        </label>
        <input
          id={`${titleId}-zoom`}
          type="range"
          autoFocus
          min={1}
          max={3}
          step={0.01}
          value={zoom}
          onChange={(event) => setZoom(Number(event.target.value))}
          className="w-full accent-primary"
        />
      </div>

      {error && (
        <p role="alert" className="text-sm text-error">
          {error}
        </p>
      )}

      <div className="flex flex-col-reverse gap-3 sm:flex-row">
        <Button
          variant="outline"
          className="flex-1"
          onClick={onCancel}
          disabled={isSaving}
        >
          Cancel
        </Button>
        <Button
          className="flex-1"
          onClick={() => void savePhoto()}
          disabled={!croppedArea}
          isLoading={isSaving}
        >
          Save Photo
        </Button>
      </div>
    </div>
  );
}
