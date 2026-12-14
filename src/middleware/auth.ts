import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { adminAuth } from '../lib/firebase-admin.ts';

const SESSION_SECRET =
  process.env['SESSION_SECRET'] || crypto.randomBytes(32).toString('hex');

export interface VerifiedAuthUser {
  uid: string;
  email: string;
  name: string;
  provider: 'google' | 'email';
}

export interface AuthRequest extends Request {
  authUser?: VerifiedAuthUser;
}

interface LocalTokenPayload {
  uid: string;
  email: string;
  name: string;
  exp: number;
}

function base64UrlEncode(input: string): string {
  return Buffer.from(input, 'utf8')
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(input: string): string {
  const padded = input + '='.repeat((4 - (input.length % 4)) % 4);
  const base64 = padded.replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(base64, 'base64').toString('utf8');
}

export function signLocalSessionToken(payload: Omit<LocalTokenPayload, 'exp'>): string {
  const fullPayload: LocalTokenPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7, // 7 days
  };
  const encoded = base64UrlEncode(JSON.stringify(fullPayload));
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `br.${encoded}.${sig}`;
}

export function verifyLocalSessionToken(token: string): VerifiedAuthUser | null {
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== 'br') return null;
  const [, encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const decoded = JSON.parse(base64UrlDecode(encoded)) as LocalTokenPayload;
    if (!decoded.uid || !decoded.email || typeof decoded.exp !== 'number') {
      return null;
    }
    if (decoded.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return {
      uid: decoded.uid,
      email: decoded.email,
      name: decoded.name || decoded.email.split('@')[0],
      provider: 'email',
    };
  } catch {
    return null;
  }
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in to continue.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication token is missing.' });
    return;
  }

  if (token.startsWith('br.')) {
    const localUser = verifyLocalSessionToken(token);
    if (!localUser) {
      res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
      return;
    }
    req.authUser = localUser;
    next();
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.authUser = {
      uid: decoded.uid,
      email: decoded.email ?? '',
      name: decoded.name || (decoded.email ? decoded.email.split('@')[0] : 'Workspace User'),
      provider: 'google',
    };
    next();
    return;
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
    return;
  }
};

// Sliding-window in-memory rate limiter for AI endpoints (20 requests per 10 minutes per user)
const aiRateBuckets = new Map<string, number[]>();
const AI_RATE_LIMIT_MAX = 20;
const AI_RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;

export const rateLimitAI = (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): void => {
  const key = req.authUser?.uid || req.ip || 'anonymous';
  const now = Date.now();
  const timestamps = (aiRateBuckets.get(key) ?? []).filter(
    (ts) => now - ts < AI_RATE_LIMIT_WINDOW_MS,
  );

  if (timestamps.length >= AI_RATE_LIMIT_MAX) {
    const oldest = timestamps[0];
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((AI_RATE_LIMIT_WINDOW_MS - (now - oldest)) / 1000),
    );
    res.status(429).json({
      error: `AI analysis rate limit reached. Please wait ${retryAfterSeconds}s before submitting another request.`,
      retryAfterSeconds,
    });
    return;
  }

  timestamps.push(now);
  aiRateBuckets.set(key, timestamps);
  next();
};
