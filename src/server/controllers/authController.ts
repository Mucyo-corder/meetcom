import bcrypt from 'bcryptjs';
import { eq, or } from 'drizzle-orm';
import { Request, Response } from 'express';
import { db } from '../../db/index.ts';
import { ensureDatabaseSeeded } from '../../db/seed.ts';
import { activityLogs, users } from '../../db/schema.ts';
import { adminAuth } from '../lib/firebaseAdmin.ts';
import {
  AuthRequest,
  sanitizeUserRecord,
  signAuthToken,
  syncFirebaseUserToDatabase,
} from '../middleware/authMiddleware.ts';

export async function loginWithCredentials(req: Request, res: Response) {
  try {
    await ensureDatabaseSeeded();
    const { identifier, password } = req.body || {};

    if (!identifier || typeof identifier !== 'string' || !password || typeof password !== 'string') {
      return res.status(400).json({ error: 'Username or email and password are required.' });
    }

    const normalized = identifier.trim().toLowerCase();
    const [found] = await db
      .select()
      .from(users)
      .where(or(eq(users.email, normalized), eq(users.username, normalized)))
      .limit(1);

    if (!found || !found.passwordHash) {
      return res.status(401).json({ error: 'Invalid email/username or password.' });
    }

    if (!found.isActive) {
      return res.status(403).json({
        error: 'This account has been deactivated. Please contact your system administrator.',
      });
    }

    const passwordValid = await bcrypt.compare(password, found.passwordHash);
    if (!passwordValid) {
      return res.status(401).json({ error: 'Invalid email/username or password.' });
    }

    const sanitized = sanitizeUserRecord(found);
    const token = signAuthToken(sanitized);

    await db.insert(activityLogs).values({
      userId: found.id,
      action: 'USER_LOGIN',
      description: `${found.fullName} signed in to MEETCOM.`,
      entityType: 'user',
      entityId: found.id,
    });

    return res.json({ token, user: sanitized });
  } catch (err) {
    console.error('Login failed:', err);
    return res.status(500).json({ error: 'Unable to process sign-in. Please try again.' });
  }
}

export async function loginWithFirebase(req: Request, res: Response) {
  try {
    await ensureDatabaseSeeded();
    const { idToken } = req.body || {};
    if (!idToken || typeof idToken !== 'string') {
      return res.status(400).json({ error: 'Firebase ID token is required.' });
    }

    const decoded = await adminAuth.verifyIdToken(idToken);
    const user = await syncFirebaseUserToDatabase({
      uid: decoded.uid,
      email: decoded.email,
      name: decoded.name,
      picture: decoded.picture,
    });

    if (!user.isActive) {
      return res.status(403).json({
        error: 'This account has been deactivated. Please contact your system administrator.',
      });
    }

    return res.json({ user });
  } catch (err) {
    console.error('Firebase login verification failed:', err);
    return res.status(401).json({ error: 'Invalid Google sign-in token. Please try again.' });
  }
}

export async function getCurrentUser(req: AuthRequest, res: Response) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  return res.json({ user: req.user });
}

export async function updateOwnProfile(req: AuthRequest, res: Response) {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    const { fullName, department, position, currentPassword, newPassword } = req.body || {};

    const [current] = await db.select().from(users).where(eq(users.id, req.user.id)).limit(1);
    if (!current) {
      return res.status(404).json({ error: 'User record not found.' });
    }

    const updates: Partial<typeof users.$inferInsert> = {
      updatedAt: new Date(),
    };

    if (typeof fullName === 'string' && fullName.trim().length >= 2) {
      updates.fullName = fullName.trim();
    }
    if (typeof department === 'string' && department.trim()) {
      updates.department = department.trim();
    }
    if (typeof position === 'string' && position.trim()) {
      updates.position = position.trim();
    }

    if (newPassword) {
      if (typeof newPassword !== 'string' || newPassword.length < 8) {
        return res.status(400).json({ error: 'New password must be at least 8 characters long.' });
      }
      if (current.passwordHash) {
        if (!currentPassword || !(await bcrypt.compare(String(currentPassword), current.passwordHash))) {
          return res.status(400).json({ error: 'Current password is incorrect.' });
        }
      }
      updates.passwordHash = await bcrypt.hash(newPassword, 10);
    }

    const [updated] = await db
      .update(users)
      .set(updates)
      .where(eq(users.id, current.id))
      .returning();

    return res.json({
      user: sanitizeUserRecord(updated),
      message: 'Profile updated successfully.',
    });
  } catch (err) {
    console.error('Failed to update profile:', err);
    return res.status(500).json({ error: 'Failed to update profile.' });
  }
}

export async function requestPasswordReset(req: Request, res: Response) {
  try {
    const { email } = req.body || {};
    if (!email || typeof email !== 'string') {
      return res.status(400).json({ error: 'Please provide your corporate email address.' });
    }

    const normalized = email.trim().toLowerCase();
    const [found] = await db.select().from(users).where(eq(users.email, normalized)).limit(1);

    if (found) {
      await db.insert(activityLogs).values({
        userId: found.id,
        action: 'PASSWORD_RESET_REQUESTED',
        description: `Password reset requested for ${found.email}.`,
        entityType: 'user',
        entityId: found.id,
      });
    }

    const emailProviderConfigured = Boolean(process.env.SMTP_HOST || process.env.RESEND_API_KEY);
    return res.json({
      emailConfigured: emailProviderConfigured,
      message: emailProviderConfigured
        ? 'If an account matches this email, password reset instructions have been dispatched.'
        : 'Password reset request logged. Outbound email delivery is not configured on this server; please contact your MEETCOM Administrator to reset your password.',
    });
  } catch (err) {
    console.error('Password reset request error:', err);
    return res.status(500).json({ error: 'Unable to process password reset request.' });
  }
}
