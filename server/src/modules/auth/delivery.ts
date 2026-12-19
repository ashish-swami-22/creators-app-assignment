import { env } from '../../lib/env.js';
import { HttpError } from '../../lib/errors.js';

interface AuthDelivery {
  sendOtp(phone: string, code: string): Promise<void>;
  sendResetLink(email: string, link: string): Promise<void>;
}

const developmentDelivery: AuthDelivery = {
  async sendOtp(phone, code) {
    console.info(`[development delivery] OTP for ${phone}: ${code}`);
  },
  async sendResetLink(email, link) {
    console.info(`[development delivery] Password reset for ${email}: ${link}`);
  },
};

export function getAuthDelivery(): AuthDelivery {
  if (!env.development)
    throw new HttpError(503, 'Message delivery is not configured');
  return developmentDelivery;
}
