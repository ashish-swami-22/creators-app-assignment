// URL format for the future public booking service; this app does not host it yet.
export const bookingBaseUrl = (
  import.meta.env.VITE_BOOKING_BASE_URL?.trim() || 'https://creator.link'
).replace(/\/+$/, '');
