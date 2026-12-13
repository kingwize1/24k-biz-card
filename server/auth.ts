import jwt from 'jsonwebtoken';
import type { Request, Response, NextFunction } from 'express';
import { db } from './db.js';

const JWT_SECRET = process.env.JWT_SECRET || '24k-biz-card-ultra-luxury-secret-2026';

export interface AuthUser {
  id: string;
  email: string;
  role: 'admin' | 'member';
  slug: string;
  full_name: string;
  referral_code: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function signToken(user: AuthUser): string {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role, slug: user.slug },
    JWT_SECRET,
    { expiresIn: '14d' }
  );
}

export function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7);
  }
  if (req.cookies && req.cookies['24k_token']) {
    return req.cookies['24k_token'];
  }
  return null;
}

export function attachOptionalUser(req: Request, _res: Response, next: NextFunction) {
  const token = extractToken(req);
  if (token) {
    try {
      const payload = jwt.verify(token, JWT_SECRET) as { id: string };
      const user = db
        .prepare('SELECT id, email, role, slug, full_name, referral_code FROM users WHERE id = ?')
        .get(payload.id) as unknown as AuthUser | undefined;
      if (user) req.user = user;
    } catch {
      // ignore invalid optional token
    }
  }
  next();
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = extractToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  try {
    const payload = jwt.verify(token, JWT_SECRET) as { id: string };
    const user = db
      .prepare('SELECT id, email, role, slug, full_name, referral_code FROM users WHERE id = ?')
      .get(payload.id) as unknown as AuthUser | undefined;
    if (!user) {
      res.status(401).json({ error: 'Session expired or user not found' });
      return;
    }
    req.user = user;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid authentication token' });
  }
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  requireAuth(req, res, () => {
    if (req.user?.role !== 'admin') {
      res.status(403).json({ error: 'Admin privileges required' });
      return;
    }
    next();
  });
}
