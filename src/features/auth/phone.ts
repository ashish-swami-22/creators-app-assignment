/** Returns an E.164 Indian mobile number, or an empty string when invalid. */
export function normalizeIndianMobile(input: string): string {
  const trimmed = input.trim();
  const digits = trimmed.replace(/\D/g, '');
  const national =
    trimmed.startsWith('+91') ||
    (digits.length === 12 && digits.startsWith('91'))
      ? digits.slice(2)
      : digits;

  return /^[6-9]\d{9}$/.test(national) ? `+91${national}` : '';
}

/** Formats national mobile digits for display. */
export function formatIndianMobile(digits: string): string {
  const national = digits.replace(/\D/g, '').slice(0, 10);
  if (!national) return '';
  return `+91 ${national.slice(0, 5)}${national.length > 5 ? ` ${national.slice(5)}` : ''}`;
}
