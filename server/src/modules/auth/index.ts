import {
  createHmac,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from 'node:crypto';
import bcrypt from 'bcrypt';
import { Prisma } from '@prisma/client';
import {
  Router,
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { env } from '../../lib/env.js';
import { HttpError } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import {
  COOKIE_NAME,
  cookieOptions,
  requireAuth,
  setSession,
  type AuthRequest,
} from '../../middleware/auth.js';
import { getAuthDelivery } from './delivery.js';

const router = Router();
const asyncRoute =
  (handler: (req: Request, res: Response) => Promise<void>) =>
  (req: Request, res: Response, next: NextFunction): void => {
    void handler(req, res).catch(next);
  };
const limiter = (max: number, minutes: number) =>
  rateLimit({
    windowMs: minutes * 60_000,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res
        .status(429)
        .json({ error: 'Too many requests. Please try again later.' });
    },
  });
router.use(limiter(120, 15));
const sensitive = limiter(15, 15);
const email = z
  .string()
  .trim()
  .email()
  .max(254)
  .transform((value) => value.toLowerCase());
const phone = z
  .string()
  .trim()
  .regex(
    /^\+?[1-9][0-9]{9,14}$/,
    'Enter a valid phone number including country code',
  )
  .transform((value) => (value.startsWith('+') ? value : `+${value}`));
const password = z
  .string()
  .min(8)
  .max(72)
  .refine(
    (value) =>
      Buffer.byteLength(value, 'utf8') <= 72 &&
      /[a-zA-Z]/.test(value) &&
      /[0-9]/.test(value) &&
      /[^a-zA-Z0-9]/.test(value),
    'Password must contain a letter, number and symbol',
  );
const credentials = z.object({ email, password });
const hmac = (value: string) =>
  createHmac('sha256', env.otpSecret).update(value).digest('hex');
const otpHash = (number: string, code: string) => hmac(`otp:${number}:${code}`);
const equalHash = (a: string, b: string) => {
  const left = Buffer.from(a, 'hex');
  const right = Buffer.from(b, 'hex');
  return left.length === right.length && timingSafeEqual(left, right);
};
const profileDto = (
  profile: {
    firstName: string;
    lastName: string;
    username: string;
    photoPath: string | null;
    completed: boolean;
    userId: string;
  } | null,
) =>
  profile && {
    firstName: profile.firstName,
    lastName: profile.lastName,
    username: profile.username,
    photoUrl: profile.photoPath ? '/api/profile/photo' : null,
    completed: profile.completed,
    userId: profile.userId,
  };
const userDto = (user: {
  id: string;
  email: string | null;
  phone: string | null;
}) => ({ id: user.id, email: user.email, phone: user.phone });

router.post(
  '/lookup',
  sensitive,
  asyncRoute(async (req, res) => {
    const input = z.object({ email }).parse(req.body);
    const user = await prisma.user.findUnique({
      where: { email: input.email },
      select: { id: true },
    });
    res.json({ account: user ? 'existing-account' : 'new-account' });
  }),
);
router.post(
  '/register',
  sensitive,
  asyncRoute(async (req, res) => {
    const input = credentials.parse(req.body);
    const passwordHash = await bcrypt.hash(input.password, 12);
    try {
      const user = await prisma.user.create({
        data: { email: input.email, passwordHash },
        include: { profile: true },
      });
      setSession(res, user.id, user.sessionVersion);
      res
        .status(201)
        .json({ user: userDto(user), profile: profileDto(user.profile) });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      )
        throw new HttpError(409, 'An account with this email already exists');
      throw error;
    }
  }),
);
router.post(
  '/login',
  sensitive,
  asyncRoute(async (req, res) => {
    const input = z
      .object({ email, password: z.string().max(256) })
      .parse(req.body);
    const user = await prisma.user.findUnique({
      where: { email: input.email },
      include: { profile: true },
    });
    const valid = await bcrypt.compare(
      input.password,
      user?.passwordHash ??
        '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxGqF1gbWxZEhU3W3jHEUwmvWRq',
    );
    if (
      !user ||
      !user.passwordHash ||
      !valid ||
      Buffer.byteLength(input.password, 'utf8') > 72
    )
      throw new HttpError(401, 'Invalid email or password');
    setSession(res, user.id, user.sessionVersion);
    res.json({ user: userDto(user), profile: profileDto(user.profile) });
  }),
);
router.post(
  '/otp/request',
  sensitive,
  asyncRoute(async (req, res) => {
    const input = z.object({ phone }).parse(req.body);
    const delivery = getAuthDelivery();
    const now = new Date();
    const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
    const data = {
      codeHash: otpHash(input.phone, code),
      expiresAt: new Date(now.getTime() + 5 * 60_000),
      attempts: 0,
      lastSentAt: now,
      consumedAt: null,
    };
    const updated = await prisma.oTPChallenge.updateMany({
      where: {
        phone: input.phone,
        lastSentAt: { lte: new Date(now.getTime() - 30_000) },
      },
      data,
    });
    if (!updated.count) {
      try {
        await prisma.oTPChallenge.create({
          data: { phone: input.phone, ...data },
        });
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002'
        )
          throw new HttpError(
            429,
            'Please wait before requesting another code',
          );
        throw error;
      }
    }
    await delivery.sendOtp(input.phone, code);
    res.json({ resendAfter: 30 });
  }),
);
router.post(
  '/otp/verify',
  sensitive,
  asyncRoute(async (req, res) => {
    const input = z
      .object({ phone, code: z.string().regex(/^\d{6}$/) })
      .parse(req.body);
    const now = new Date();
    const result = await prisma.$transaction(async (tx) => {
      const attempt = await tx.oTPChallenge.updateMany({
        where: {
          phone: input.phone,
          consumedAt: null,
          expiresAt: { gt: now },
          attempts: { lt: 5 },
        },
        data: { attempts: { increment: 1 } },
      });
      if (!attempt.count) return null;
      const challenge = await tx.oTPChallenge.findUniqueOrThrow({
        where: { phone: input.phone },
      });
      if (!equalHash(challenge.codeHash, otpHash(input.phone, input.code)))
        return null;
      const consumed = await tx.oTPChallenge.updateMany({
        where: { id: challenge.id, consumedAt: null },
        data: { consumedAt: now },
      });
      if (!consumed.count) return null;
      return tx.user.upsert({
        where: { phone: input.phone },
        update: {},
        create: { phone: input.phone },
        include: { profile: true },
      });
    });
    if (!result) throw new HttpError(400, 'Invalid or expired code');
    setSession(res, result.id, result.sessionVersion);
    res.json({ user: userDto(result), profile: profileDto(result.profile) });
  }),
);
router.post(
  '/reset/request',
  sensitive,
  asyncRoute(async (req, res) => {
    const input = z.object({ email }).parse(req.body);
    const delivery = getAuthDelivery();
    const user = await prisma.user.findUnique({
      where: { email: input.email },
      select: { id: true },
    });
    if (user) {
      const token = randomBytes(32).toString('base64url');
      await prisma.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash: hmac(`reset:${token}`),
          expiresAt: new Date(Date.now() + 30 * 60_000),
        },
      });
      const link = new URL(env.publicAppUrl);
      link.searchParams.set('resetToken', token);
      await delivery.sendResetLink(input.email, link.toString());
    }
    res.json({
      message:
        'If an account exists, follow the configured recovery instructions.',
    });
  }),
);
router.post(
  '/reset/complete',
  sensitive,
  asyncRoute(async (req, res) => {
    const input = z
      .object({ token: z.string().regex(/^[A-Za-z0-9_-]{43}$/), password })
      .parse(req.body);
    const passwordHash = await bcrypt.hash(input.password, 12);
    const now = new Date();
    const success = await prisma.$transaction(async (tx) => {
      const tokenHash = hmac(`reset:${input.token}`);
      const token = await tx.passwordResetToken.findUnique({
        where: { tokenHash },
      });
      if (!token) return false;
      // Serialize resets for the same account so only one outstanding link wins.
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${token.userId} FOR UPDATE`;
      const consumed = await tx.passwordResetToken.updateMany({
        where: { id: token.id, consumedAt: null, expiresAt: { gt: now } },
        data: { consumedAt: now },
      });
      if (!consumed.count) return false;
      await tx.user.update({
        where: { id: token.userId },
        data: { passwordHash, sessionVersion: { increment: 1 } },
      });
      await tx.passwordResetToken.updateMany({
        where: { userId: token.userId, consumedAt: null },
        data: { consumedAt: now },
      });
      return true;
    });
    if (!success) throw new HttpError(400, 'Invalid or expired reset link');
    res.json({ message: 'Password updated' });
  }),
);
router.get(
  '/me',
  requireAuth,
  asyncRoute(async (req, res) => {
    const user = await prisma.user.findUnique({
      where: { id: (req as AuthRequest).userId },
      include: { profile: true, website: true },
    });
    if (!user) throw new HttpError(401, 'Authentication required');
    res.json({
      user: userDto(user),
      profile: profileDto(user.profile),
      website: user.website
        ? { color: user.website.color, font: user.website.font }
        : null,
    });
  }),
);
router.post(
  '/logout',
  requireAuth,
  asyncRoute(async (req, res) => {
    await prisma.user.update({
      where: { id: (req as AuthRequest).userId },
      data: { sessionVersion: { increment: 1 } },
    });
    res.clearCookie(COOKIE_NAME, cookieOptions);
    res.json({ message: 'Logged out' });
  }),
);
export default router;
