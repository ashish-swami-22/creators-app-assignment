import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Prisma } from '@prisma/client';
import {
  Router,
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import multer from 'multer';
import sharp from 'sharp';
import { z } from 'zod';
import { env } from '../../lib/env.js';
import { HttpError } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import { requireAuth, type AuthRequest } from '../../middleware/auth.js';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
});
const usernameSchema = z
  .string()
  .min(3)
  .max(30)
  .regex(/^[a-z0-9_]+$/);
const fieldsSchema = z.object({
  firstName: z.string().trim().min(1),
  lastName: z.string().trim().min(1),
  username: usernameSchema,
});
const uploads = path.resolve(env.uploadDir);
const storedPhoto = /^[0-9a-f-]{36}\.(png|jpg)$/;

function photoPath(filename: string): string {
  if (!storedPhoto.test(filename)) throw new HttpError(404, 'Photo not found');
  return path.join(uploads, filename);
}

function dto(profile: {
  firstName: string;
  lastName: string;
  username: string;
  photoPath: string | null;
  completed: boolean;
  userId: string;
}) {
  return {
    firstName: profile.firstName,
    lastName: profile.lastName,
    username: profile.username,
    photoUrl: profile.photoPath ? '/api/profile/photo' : null,
    completed: profile.completed,
    userId: profile.userId,
  };
}

function handle(handler: (req: AuthRequest, res: Response) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction) => {
    void handler(req as AuthRequest, res).catch(next);
  };
}

function usernameConflict(error: unknown): never {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  ) {
    throw new HttpError(409, 'Username is already taken');
  }
  throw error;
}

async function removePhoto(filename: string) {
  try {
    await unlink(photoPath(filename));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
}

router.use(requireAuth);

router.get(
  '/availability',
  handle(async (req, res) => {
    const username = usernameSchema.parse(req.query.username);
    const existing = await prisma.creatorProfile.findUnique({
      where: { username },
      select: { userId: true },
    });
    res.json({ available: !existing || existing.userId === req.userId });
  }),
);

router.get(
  '/photo',
  handle(async (req, res) => {
    const profile = await prisma.creatorProfile.findUnique({
      where: { userId: req.userId },
      select: { photoPath: true },
    });
    if (!profile?.photoPath) throw new HttpError(404, 'Photo not found');
    let data: Buffer;
    try {
      data = await readFile(photoPath(profile.photoPath));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT')
        throw new HttpError(404, 'Photo not found');
      throw error;
    }
    res.set('Cache-Control', 'private, no-store');
    res
      .type(profile.photoPath.endsWith('.png') ? 'image/png' : 'image/jpeg')
      .send(data);
  }),
);

router.get(
  '/',
  handle(async (req, res) => {
    const profile = await prisma.creatorProfile.findUnique({
      where: { userId: req.userId },
    });
    res.json({ profile: profile ? dto(profile) : null });
  }),
);

router.put(
  '/',
  handle(async (req, res) => {
    const fields = fieldsSchema.parse(req.body);
    try {
      const profile = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${req.userId} FOR UPDATE`;
        const existing = await tx.creatorProfile.findUnique({
          where: { userId: req.userId },
        });
        return tx.creatorProfile.upsert({
          where: { userId: req.userId },
          create: { userId: req.userId, ...fields, completed: false },
          update: { ...fields, completed: Boolean(existing?.photoPath) },
        });
      });
      res.json({ profile: dto(profile) });
    } catch (error) {
      usernameConflict(error);
    }
  }),
);

router.post(
  '/photo',
  upload.single('photo'),
  handle(async (req, res) => {
    if (!req.file) throw new HttpError(400, 'Photo is required');
    if (
      req.file.mimetype !== 'image/png' &&
      req.file.mimetype !== 'image/jpeg'
    ) {
      throw new HttpError(400, 'Choose a PNG or JPEG image');
    }
    let image: Buffer;
    let extension: 'png' | 'jpg';
    try {
      const input = sharp(req.file.buffer, {
        limitInputPixels: 40_000_000,
        failOn: 'error',
      });
      const metadata = await input.metadata();
      if (
        !metadata.width ||
        !metadata.height ||
        !['png', 'jpeg'].includes(metadata.format ?? '') ||
        (metadata.format === 'png' ? 'image/png' : 'image/jpeg') !==
          req.file.mimetype
      ) {
        throw new Error('Invalid image');
      }
      extension = metadata.format === 'png' ? 'png' : 'jpg';
      image = await (
        extension === 'png' ? input.png() : input.jpeg()
      ).toBuffer();
      if (image.length > 5 * 1024 * 1024) throw new Error('Image too large');
    } catch {
      throw new HttpError(400, 'Invalid or oversized PNG or JPEG image');
    }

    await mkdir(uploads, { recursive: true });
    const filename = `${randomUUID()}.${extension}`;
    const target = photoPath(filename);
    const temporary = path.join(uploads, `.${randomUUID()}.tmp`);
    let saved = false;
    try {
      await writeFile(temporary, image, { flag: 'wx' });
      await rename(temporary, target);
      const result = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${req.userId} FOR UPDATE`;
        const existing = await tx.creatorProfile.findUnique({
          where: { userId: req.userId },
        });
        const complete = existing
          ? fieldsSchema.safeParse(existing).success
          : false;
        const profile = await tx.creatorProfile.upsert({
          where: { userId: req.userId },
          create: {
            userId: req.userId,
            firstName: '',
            lastName: '',
            username: `pending_${randomUUID().replaceAll('-', '').slice(0, 22)}`,
            photoPath: filename,
            completed: false,
          },
          update: { photoPath: filename, completed: complete },
        });
        return { profile, oldPhoto: existing?.photoPath };
      });
      saved = true;
      if (result.oldPhoto) {
        try {
          await removePhoto(result.oldPhoto);
        } catch {
          console.error('Could not remove replaced profile photo');
        }
      }
      res.json({ profile: dto(result.profile) });
    } finally {
      if (!saved) {
        await Promise.all([
          removePhoto(filename),
          unlink(temporary).catch((error: NodeJS.ErrnoException) => {
            if (error.code !== 'ENOENT') throw error;
          }),
        ]);
      }
    }
  }),
);

export default router;
