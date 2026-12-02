import crypto from 'crypto';
import { eq } from 'drizzle-orm';
import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { db } from '../../db/index.ts';
import { users } from '../../db/schema.ts';
import { adminAuth } from '../lib/firebaseAdmin.ts';

let ephemeralJwtSecret: string | null = null;

export function getJwtSecret(): string {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 16) {
    return process.env.JWT_SECRET;
  }
  if (!ephemeralJwtSecret) {
    ephemeralJwtSecret = crypto.randomBytes(32).toString('hex');
  }
  return ephemeralJwtSecret;
}

export interface AuthenticatedUser {
  id: string;
  uid: string | null;
  fullName: string;
  username: string;
  email: string;
  department: string;
  position: string;
  role: 'ADMINISTRATOR' | 'LEADER' | 'RECEPTIONIST';
  profileImage: string | null;
  isActive: boolean;
}

export interface AuthRequest extends Request {
  user?: AuthenticatedUser;
}

export function sanitizeUserRecord(row: typeof users.$inferSelect): AuthenticatedUser {
  return {
    id: row.id,
    uid: row.uid,
    fullName: row.fullName,
    username: row.username,
    email: row.email,
    department: row.department,
    position: row.position,
    role: row.role as AuthenticatedUser['role'],
    profileImage: row.profileImage,
    isActive: row.isActive,
  };
}

export function signAuthToken(user: AuthenticatedUser): string {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      role: user.role,
    },
    getJwtSecret(),
    { expiresIn: '12h' }
  );
}

const OWNER_ADMIN_EMAIL = 'mucyoepiphanie@gmail.com';

export async function syncFirebaseUserToDatabase(decoded: {
  uid: string;
  email?: string;
  name?: string;
  picture?: string;
}): Promise<AuthenticatedUser> {
  const email = (decoded.email || `${decoded.uid}@workspace.local`).toLowerCase();
  const displayName = decoded.name || email.split('@')[0];
  const baseUsername = email
    .split('@')[0]
    .replace(/[^a-zA-Z0-9._-]/g, '')
    .slice(0, 28) || `user_${decoded.uid.slice(0, 6)}`;

  const existingByUid = await db.select().from(users).where(eq(users.uid, decoded.uid)).limit(1);
  if (existingByUid.length > 0) {
    const current = existingByUid[0];
    const [updated] = await db
      .update(users)
      .set({
        profileImage: decoded.picture || current.profileImage,
        updatedAt: new Date(),
      })
      .where(eq(users.id, current.id))
      .returning();
    return sanitizeUserRecord(updated);
  }

  const existingByEmail = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (existingByEmail.length > 0) {
    const current = existingByEmail[0];
    const [updated] = await db
      .update(users)
      .set({
        uid: decoded.uid,
        profileImage: decoded.picture || current.profileImage,
        updatedAt: new Date(),
      })
      .where(eq(users.id, current.id))
      .returning();
    return sanitizeUserRecord(updated);
  }

  const assignedRole = email === OWNER_ADMIN_EMAIL ? 'ADMINISTRATOR' : 'RECEPTIONIST';
  const uniqueSuffix = decoded.uid.slice(0, 4).toLowerCase();
  const existingUsername = await db
    .select()
    .from(users)
    .where(eq(users.username, baseUsername))
    .limit(1);

  const username = existingUsername.length > 0 ? `${baseUsername}_${uniqueSuffix}` : baseUsername;

  const [created] = await db
    .insert(users)
    .values({
      uid: decoded.uid,
      fullName: displayName,
      username,
      email,
      department: assignedRole === 'ADMINISTRATOR' ? 'Operations' : 'General',
      position: assignedRole === 'ADMINISTRATOR' ? 'System Administrator' : 'Team Member',
      role: assignedRole,
      profileImage: decoded.picture || null,
      isActive: true,
    })
    .onConflictDoUpdate({
      target: users.uid,
      set: {
        email,
        updatedAt: new Date(),
      },
    })
    .returning();

  return sanitizeUserRecord(created);
}

export async function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return res.status(401).json({ error: 'Authentication token is missing.' });
  }

  // 1. Try local JWT verification first
  try {
    const payload = jwt.verify(token, getJwtSecret()) as { sub?: string };
    if (payload && payload.sub) {
      const [found] = await db.select().from(users).where(eq(users.id, payload.sub)).limit(1);
      if (!found) {
        return res.status(401).json({ error: 'User account not found.' });
      }
      if (!found.isActive) {
        return res.status(403).json({ error: 'Your account has been deactivated. Contact an administrator.' });
      }
      req.user = sanitizeUserRecord(found);
      return next();
    }
  } catch {
    // Not a local JWT or expired — fall through to Firebase ID token verification
  }

  // 2. Try Firebase ID token verification
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const syncedUser = await syncFirebaseUserToDatabase({
      uid: decoded.uid,
      email: decoded.email,
      name: decoded.name,
      picture: decoded.picture,
    });
    if (!syncedUser.isActive) {
      return res.status(403).json({ error: 'Your account has been deactivated. Contact an administrator.' });
    }
    req.user = syncedUser;
    return next();
  } catch {
    return res.status(401).json({ error: 'Session expired or invalid token. Please sign in again.' });
  }
}

export function requireRole(...allowedRoles: AuthenticatedUser['role'][]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: 'Access denied. You do not have permission to perform this action.',
      });
    }
    return next();
  };
}
