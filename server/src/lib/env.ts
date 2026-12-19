import 'dotenv/config';

const nodeEnv = process.env.NODE_ENV;
if (
  nodeEnv !== 'development' &&
  nodeEnv !== 'production' &&
  nodeEnv !== 'test'
) {
  throw new Error('NODE_ENV must be development, production, or test');
}
const development = nodeEnv === 'development';
function required(name: string, fallback?: string): string {
  const value = process.env[name] || (development ? fallback : undefined);
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}
const port = Number(process.env.PORT || (development ? '3001' : ''));
if (!Number.isInteger(port) || port < 1 || port > 65535)
  throw new Error('Invalid PORT');
const jwtSecret = required(
  'JWT_SECRET',
  'development-only-jwt-secret-change-me',
);
const otpSecret = required(
  'OTP_SECRET',
  'development-only-otp-secret-change-me',
);
if (jwtSecret.length < 32 || otpSecret.length < 32)
  throw new Error(
    'JWT_SECRET and OTP_SECRET must each be at least 32 characters',
  );
if (
  nodeEnv === 'production' &&
  (jwtSecret.includes('development') || otpSecret.includes('development'))
) {
  throw new Error('Development secrets cannot be used in production');
}
const publicAppUrl = new URL(
  required('PUBLIC_APP_URL', 'http://localhost:5173'),
);
if (
  !['http:', 'https:'].includes(publicAppUrl.protocol) ||
  (nodeEnv === 'production' && publicAppUrl.protocol !== 'https:')
)
  throw new Error('Invalid PUBLIC_APP_URL');
export const env = {
  development,
  production: nodeEnv === 'production',
  port,
  jwtSecret,
  otpSecret,
  publicAppUrl: publicAppUrl.toString(),
  databaseUrl: required(
    'DATABASE_URL',
    'postgresql://postgres:postgres@localhost:5432/creators',
  ),
  uploadDir: required('UPLOAD_DIR', './uploads'),
};
process.env.DATABASE_URL = env.databaseUrl;
