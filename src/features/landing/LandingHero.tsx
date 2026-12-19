import { Button } from '@/components/ui/Button';
import { ImagePlaceholder } from './ImagePlaceholder';

export function LandingHero({ onAuthEntry }: { onAuthEntry?: () => void }) {
  return (
    <main className="flex min-h-[1331px] flex-col items-center gap-5 px-6 py-24 text-center">
      <p className="text-xs font-normal tracking-wider text-text-secondary">
        PLACEHOLDER EYEBROW TEXT
      </p>
      <h1 className="max-w-[700px] text-4xl leading-tight font-bold text-foreground sm:text-5xl sm:leading-tight">
        Lo-Fi Dummy Headline Goes Here
      </h1>
      <p className="max-w-[650px] text-lg text-text-secondary">
        Placeholder supporting copy for the dummy landing page. This text stands
        in for real messaging until content is finalized.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button size="sm" onClick={onAuthEntry}>
          Get Started
        </Button>
        <Button variant="outline" size="sm">
          Learn More
        </Button>
      </div>
      <ImagePlaceholder />
    </main>
  );
}
