import { lazy, Suspense } from 'react';
import { AuthLanding } from '@/features/auth/AuthLanding';
import { BookingsRoute } from '@/features/booking/BookingsRoute';

const ComponentPreview = import.meta.env.DEV
  ? lazy(() => import('./ComponentPreview'))
  : null;

export default function App() {
  if (ComponentPreview && window.location.pathname === '/component-preview') {
    return (
      <Suspense fallback={null}>
        <ComponentPreview />
      </Suspense>
    );
  }

  if (
    window.location.pathname === '/bookings' ||
    window.location.pathname.startsWith('/bookings/')
  ) {
    return <BookingsRoute />;
  }

  return <AuthLanding />;
}
