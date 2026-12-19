import { Button } from '@/components/ui/Button';

export interface LandingNavbarProps {
  onAuthEntry?: () => void;
}

export function LandingNavbar({ onAuthEntry }: LandingNavbarProps) {
  return (
    <header className="bg-background px-6">
      <div className="relative mx-auto flex min-h-16 max-w-[1440px] flex-wrap items-center justify-between gap-x-2 gap-y-2 py-3 md:py-0">
        <div
          aria-label="Logo placeholder"
          className="h-6 w-[110px] shrink-0 bg-image-placeholder"
        />
        <nav
          aria-label="Main navigation"
          className="order-last flex w-full justify-center gap-6 pb-1 text-sm text-text-secondary md:absolute md:left-1/2 md:order-none md:w-auto md:-translate-x-1/2 md:pb-0"
        >
          <span>Nav 1</span>
          <span>Nav 2</span>
          <span>Nav 3</span>
          <span>Nav 4</span>
        </nav>
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <Button variant="ghost" size="sm" onClick={onAuthEntry}>
            Sign In
          </Button>
          <Button size="sm" onClick={onAuthEntry}>
            Join as a Creator
          </Button>
        </div>
      </div>
    </header>
  );
}
