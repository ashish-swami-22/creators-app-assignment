import {
  Router,
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { requireAuth, type AuthRequest } from '../../middleware/auth.js';

const router = Router();
const settingsSchema = z.object({
  color: z.enum(['purple', 'charcoal', 'orange', 'red']),
  font: z.enum(['geist', 'figtree', 'dm-sans', 'urbanist']),
});
const defaults = { color: 'purple', font: 'geist' };

function handle(handler: (req: AuthRequest, res: Response) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction) => {
    void handler(req as AuthRequest, res).catch(next);
  };
}

router.use(requireAuth);

router.get(
  '/',
  handle(async (req, res) => {
    const website = await prisma.websiteConfiguration.upsert({
      where: { userId: req.userId },
      create: { userId: req.userId, ...defaults },
      update: {},
      select: { color: true, font: true },
    });
    res.json({ website });
  }),
);

router.put(
  '/',
  handle(async (req, res) => {
    const settings = settingsSchema.parse(req.body);
    const website = await prisma.websiteConfiguration.upsert({
      where: { userId: req.userId },
      create: { userId: req.userId, ...settings },
      update: settings,
      select: { color: true, font: true },
    });
    res.json({ website });
  }),
);

export default router;
