import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../lib/env.js';
import { HttpError } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';

export const COOKIE_NAME = 'session';
export type AuthRequest = Request & { userId: string };
export const cookieOptions = {
  httpOnly: true,
  secure: env.production,
  sameSite: 'lax' as const,
  path: '/',
};
export function setSession(
  res: Response,
  userId: string,
  version: number,
): void {
  const token = jwt.sign({ sub: userId, version }, env.jwtSecret, {
    expiresIn: '7d',
    algorithm: 'HS256',
  });
  res.cookie(COOKIE_NAME, token, {
    ...cookieOptions,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}
export function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  try {
    const token: unknown = req.cookies?.[COOKIE_NAME];
    if (typeof token !== 'string') throw new Error('Missing session');
    const payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
    if (
      typeof payload === 'string' ||
      typeof payload.sub !== 'string' ||
      !payload.sub ||
      !Number.isInteger(payload.version)
    )
      throw new Error('Invalid session');
    const userId = payload.sub;
    const version = payload.version;
    void prisma.user
      .findUnique({ where: { id: userId }, select: { sessionVersion: true } })
      .then((user) => {
        if (!user || user.sessionVersion !== version) {
          next(new HttpError(401, 'Authentication required'));
          return;
        }
        (req as AuthRequest).userId = userId;
        next();
      })
      .catch(next);
  } catch {
    next(new HttpError(401, 'Authentication required'));
  }
}
