import { useState, type ReactNode } from 'react';
import {
  BarChart3,
  BriefcaseBusiness,
  CalendarDays,
  CalendarRange,
  ChevronRight,
  ChevronsUpDown,
  CircleHelp,
  Home,
  MessageCircle,
  MessagesSquare,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { logout, type User } from '../../auth/api';
import type { CreatorProfile } from '../../profile/profileStore';
import { BookingRuntimeProvider } from '../BookingRuntimeProvider';

type DashboardLayoutProps = {
  user: User;
  profile: CreatorProfile;
  children: ReactNode;
  onSignOut?: (signOut: () => void) => void;
};

type NavigationItem = { label: string; icon: LucideIcon };

const navigation: { label: string; items: NavigationItem[] }[] = [
  {
    label: 'Overview',
    items: [
      { label: 'Home', icon: Home },
      { label: 'Bookings', icon: CalendarDays },
      { label: 'Messages', icon: MessageCircle },
      { label: 'Analytics', icon: BarChart3 },
    ],
  },
  {
    label: 'Main',
    items: [
      { label: 'Brands & Work', icon: BriefcaseBusiness },
      { label: 'DM Automation', icon: MessagesSquare },
      { label: 'Scheduling Posts', icon: CalendarRange },
    ],
  },
  {
    label: 'More',
    items: [
      { label: 'Wallet & Earnings', icon: Wallet },
      { label: 'Learn & Earn', icon: CircleHelp },
    ],
  },
];

function CreatorAvatar({
  profile,
  size = 'normal',
}: {
  profile: CreatorProfile;
  size?: 'small' | 'normal';
}) {
  const [failedPhotoUrl, setFailedPhotoUrl] = useState<string | null>(null);
  const initials =
    `${profile.firstName.charAt(0)}${profile.lastName.charAt(0)}`.toUpperCase();
  const dimensions = size === 'small' ? 'h-8 w-8 text-xs' : 'h-10 w-10 text-sm';

  return profile.photoUrl && failedPhotoUrl !== profile.photoUrl ? (
    <img
      src={profile.photoUrl}
      alt=""
      onError={() => setFailedPhotoUrl(profile.photoUrl)}
      className={`${dimensions} shrink-0 rounded-full object-cover`}
    />
  ) : (
    <span
      aria-hidden="true"
      className={`${dimensions} flex shrink-0 items-center justify-center rounded-full bg-violet-100 font-semibold text-violet-700`}
    >
      {initials}
    </span>
  );
}

export function DashboardSidebar({
  user,
  profile,
  onSignOut,
}: Pick<DashboardLayoutProps, 'user' | 'profile' | 'onSignOut'>) {
  const fullName = `${profile.firstName} ${profile.lastName}`.trim();
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState('');
  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    setSignOutError('');
    try {
      await logout();
    } catch (error) {
      setSignOutError(
        error instanceof Error ? error.message : 'Could not sign out.',
      );
      setSigningOut(false);
    }
  }

  return (
    <aside className="flex w-full shrink-0 flex-col border-b border-zinc-200 bg-[#f4f5f8] px-5 py-6 md:min-h-screen md:w-[264px] md:border-b-0 md:border-r">
      <div className="flex items-center gap-2 text-base font-bold tracking-tight text-zinc-950">
        <span aria-hidden="true" className="h-6 w-6 rounded-md bg-zinc-950" />
        Creators.app
      </div>

      <div className="mt-9">
        <p className="px-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
          Your website
        </p>
        <div className="mt-3 flex items-center gap-2.5 rounded-md border border-zinc-200 bg-white p-2">
          <CreatorAvatar profile={profile} size="small" />
          <span className="min-w-0 flex-1 truncate text-xs font-medium text-zinc-700">
            creators.app/{profile.username}
          </span>
          <ChevronRight
            aria-hidden="true"
            className="h-4 w-4 shrink-0 text-zinc-400"
          />
        </div>
      </div>

      <nav
        aria-label="Dashboard"
        className="mt-7 flex flex-wrap gap-x-6 gap-y-5 md:block"
      >
        {navigation.map((section) => (
          <div key={section.label} className="min-w-36 flex-1 md:mb-7">
            <p className="px-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
              {section.label}
            </p>
            <ul className="mt-2 space-y-1">
              {section.items.map(({ label, icon: Icon }) => (
                <li key={label}>
                  <div
                    aria-current={label === 'Bookings' ? 'page' : undefined}
                    className={`flex h-10 items-center gap-3 rounded-md border px-3 text-sm ${label === 'Bookings' ? 'border-zinc-200 bg-white font-medium text-zinc-950' : 'border-transparent font-medium text-zinc-600'}`}
                  >
                    <Icon
                      aria-hidden="true"
                      className="h-[18px] w-[18px] shrink-0"
                      strokeWidth={1.7}
                    />
                    {label}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="mt-5 flex items-center gap-3 rounded-md border border-zinc-200 bg-white p-2 md:mt-auto">
        <CreatorAvatar profile={profile} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-zinc-900">
            {fullName}
          </p>
          <p className="truncate text-xs text-zinc-500">
            {user.email || user.phone}
          </p>
        </div>
        <ChevronsUpDown
          aria-hidden="true"
          className="h-4 w-4 shrink-0 text-zinc-400"
        />
      </div>
      {signOutError && (
        <p role="alert" className="mt-2 text-xs text-red-700">
          {signOutError}
        </p>
      )}
      <button
        type="button"
        disabled={signingOut}
        onClick={() => {
          if (onSignOut) onSignOut(() => void signOut());
          else void signOut();
        }}
        className="mt-2 self-end px-2 text-xs font-medium text-zinc-600 underline disabled:opacity-50"
      >
        {signingOut ? 'Signing out…' : 'Sign out'}
      </button>
    </aside>
  );
}

export function DashboardLayout({
  user,
  profile,
  children,
  onSignOut,
}: DashboardLayoutProps) {
  return (
    <BookingRuntimeProvider key={user.id} userId={user.id}>
      <div className="min-h-screen bg-white font-sans text-zinc-950 md:flex">
        <DashboardSidebar user={user} profile={profile} onSignOut={onSignOut} />
        <main className="min-w-0 flex-1 px-5 py-10 sm:px-8 md:px-10">
          {children}
        </main>
      </div>
    </BookingRuntimeProvider>
  );
}
