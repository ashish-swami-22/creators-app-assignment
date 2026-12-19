import { existsSync } from 'node:fs';
import path from 'node:path';
import express, { type ErrorRequestHandler } from 'express';
import cookieParser from 'cookie-parser';
import multer from 'multer';
import { ZodError } from 'zod';
import { env } from './lib/env.js';
import { HttpError } from './lib/errors.js';
import authRouter from './modules/auth/index.js';
import profileRouter from './modules/profile/index.js';
import websiteRouter from './modules/website/index.js';
import bookingsRouter from './modules/bookings/index.js';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use((req, res, next) => {
  const started = Date.now();
  res.on('finish', () => {
    console.info(`${req.method} ${res.statusCode} ${Date.now() - started}ms`);
  });
  next();
});
const allowedOrigin = new URL(env.publicAppUrl).origin;
app.use((req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    next();
    return;
  }
  const origin = req.get('Origin');
  if (
    (origin && origin !== allowedOrigin) ||
    req.get('Sec-Fetch-Site') === 'cross-site'
  ) {
    res.status(403).json({ error: 'Cross-origin request denied' });
    return;
  }
  next();
});
app.use(express.json({ limit: '32kb' }));
app.use(cookieParser());
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});
app.use('/api/auth', authRouter);
app.use('/api/profile', profileRouter);
app.use('/api/website', websiteRouter);
app.use('/api/bookings', bookingsRouter);
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

const frontendPath = path.resolve(process.cwd(), '../dist');
const frontendIndex = path.join(frontendPath, 'index.html');
if (env.production && !existsSync(frontendIndex)) {
  throw new Error('Production frontend build is missing');
}
if (existsSync(frontendIndex)) {
  app.use(express.static(frontendPath));
  app.get('*', (_req, res, next) => {
    res.sendFile(frontendIndex, (error) => {
      if (error) next(error);
    });
  });
}
app.use((_req, res) => {
  res.status(404).json({ error: 'Not found' });
});
const errorHandler: ErrorRequestHandler = (
  error: unknown,
  _req,
  res,
  _next,
) => {
  void _next;
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message });
  } else if (error instanceof ZodError) {
    res
      .status(400)
      .json({ error: error.issues[0]?.message ?? 'Invalid request' });
  } else if (error instanceof multer.MulterError) {
    res.status(400).json({ error: 'Invalid upload' });
  } else if (
    error instanceof SyntaxError &&
    'status' in error &&
    error.status === 400
  ) {
    res.status(400).json({ error: 'Invalid JSON' });
  } else if (
    error instanceof Error &&
    'status' in error &&
    error.status === 413
  ) {
    res.status(413).json({ error: 'Request too large' });
  } else {
    console.error('Unexpected server error');
    res.status(500).json({ error: 'Internal server error' });
  }
};
app.use(errorHandler);
app.listen(env.port, () => {
  console.info(`Server listening on port ${env.port}`);
});
