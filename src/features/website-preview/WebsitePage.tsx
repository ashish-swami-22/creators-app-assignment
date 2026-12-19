import { useState, type CSSProperties } from 'react';
import { saveWebsite } from '@/features/auth/api';
import { Button } from '@/components/ui/Button';
import type { CreatorProfile } from '@/features/profile/profileStore';
import { CustomizationPanel } from './CustomizationPanel';
import { WebsiteMockup } from './WebsiteMockup';
import { useWebsiteTheme, type WebsiteSettings } from './websiteTheme';

export interface WebsitePageProps {
  profile: CreatorProfile;
  onComplete?: (settings: WebsiteSettings) => void;
  onSkip?: (settings: WebsiteSettings) => void;
}

export function WebsitePage({ profile, onComplete, onSkip }: WebsitePageProps) {
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  async function persist(callback?: (settings: WebsiteSettings) => void) {
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      const { color, font } = useWebsiteTheme.getState();
      const settings = await saveWebsite({ color, font });
      useWebsiteTheme.getState().setSettings(settings);
      callback?.(settings);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Could not save your website. Please try again.',
      );
    } finally {
      setSaving(false);
    }
  }
  const color = useWebsiteTheme((state) => state.color);
  const font = useWebsiteTheme((state) => state.font);
  const setColor = useWebsiteTheme((state) => state.setColor);
  const setFont = useWebsiteTheme((state) => state.setFont);
  const style = {
    '--website-accent': `var(--creator-theme-${color})`,
    fontFamily: `var(--font-${font})`,
  } as CSSProperties;

  return (
    <main className="mx-auto min-h-screen max-w-[1440px] bg-surface px-6 py-12 text-foreground sm:px-12">
      <header className="mb-8 text-center">
        <h1 className="text-3xl font-semibold">Here's your website</h1>
        <p className="mt-2 text-text-secondary">
          Preview and customize the look — you can always change this later.
        </p>
        <p className="mt-2 text-sm text-text-secondary">
          This is a mockup, not a published website. Its content and controls
          are examples; only your profile and selected look are yours.
        </p>
      </header>
      <div className="mx-auto max-w-[1328px]">
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(320px,1fr)]">
          <div style={style} className="min-w-0">
            <WebsiteMockup profile={profile} />
          </div>
          <fieldset disabled={saving} className="min-w-0">
            <CustomizationPanel
              color={color}
              font={font}
              onColorChange={setColor}
              onFontChange={setFont}
            />
          </fieldset>
        </div>
        {error && (
          <p role="alert" className="mt-4 text-sm text-red-600">
            {error}
          </p>
        )}
        <div className="mt-10 flex flex-wrap gap-4">
          <Button
            variant="accent"
            disabled={saving}
            onClick={() => void persist(onComplete)}
          >
            Complete Building the Website
          </Button>
          <Button
            variant="secondary"
            disabled={saving}
            onClick={() => void persist(onSkip)}
          >
            Skip to Dashboard
          </Button>
        </div>
      </div>
    </main>
  );
}
