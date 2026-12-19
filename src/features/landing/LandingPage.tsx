import { LandingHero } from './LandingHero';
import { LandingNavbar } from './LandingNavbar';

export interface LandingPageProps {
  onAuthEntry?: () => void;
}

export function LandingPage({ onAuthEntry }: LandingPageProps) {
  return (
    <>
      <LandingNavbar onAuthEntry={onAuthEntry} />
      <LandingHero onAuthEntry={onAuthEntry} />
    </>
  );
}
