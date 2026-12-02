import bcrypt from 'bcryptjs';
import { asc, eq, or } from 'drizzle-orm';
import { Response } from 'express';
import { db } from '../../db/index.ts';
import { activityLogs, departments, users } from '../../db/schema.ts';
import { AuthRequest, sanitizeUserRecord } from '../middleware/authMiddleware.ts';

const VALID_ROLES = ['ADMINISTRATOR', 'LEADER', 'RECEPTIONIST'] as const;

export async function listUsers(req: AuthRequest, res: Response) {
  try {
    const rows = await db.select().from(users).orderBy(asc(users.fullName));
    return res.json({ users: rows.map(sanitizeUserRecord) });
  } catch (err) {
    console.error('Failed to list users:', err);
    return res.status(500).json({ error: 'Failed to retrieve employee directory.' });
  }
}

export async function getUserById(req: AuthRequest, res: Response) {
  try {
    const { id } = req.params;
    if (req.user?.role !== 'ADMINISTRATOR' && req.user?.id !== id) {
      return res.status(403).json({ error: 'Access denied.' });
    }

    const [found] = await db.select().from(users).where(eq(users.id, id)).limit(1);
    if (!found) {
      return res.status(404).json({ error: 'User not found.' });
    }
    return res.json({ user: sanitizeUserRecord(found) });
  } catch (err) {
    console.error('Failed to get user:', err);
    return res.status(500).json({ error: 'Failed to retrieve user details.' });
  }
}

export async function createUser(req: AuthRequest, res: Response) {
  try {
    const { fullName, username, email, password, department, position, role } = req.body || {};

    if (!fullName || !username || !email || !password) {
      return res.status(400).json({
        error: 'Full name, username, email, and initial password are required.',
      });
    }

    if (typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({ error: 'Initial password must be at least 8 characters.' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const normalizedUsername = String(username).trim().toLowerCase();
    const assignedRole = VALID_ROLES.includes(role) ? role : 'RECEPTIONIST';

    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(or(eq(users.email, normalizedEmail), eq(users.username, normalizedUsername)))
      .limit(1);

    if (existing.length > 0) {
      return res.status(409).json({
        error: 'An account with this email or username already exists.',
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const [created] = await db
      .insert(users)
      .values({
        fullName: String(fullName).trim(),
        username: normalizedUsername,
        email: normalizedEmail,
        passwordHash,
        department: String(department || 'General').trim(),
        position: String(position || 'Team Member').trim(),
        role: assignedRole,
        isActive: true,
      })
      .returning();

    await db.insert(activityLogs).values({
      userId: req.user?.id || null,
      action: 'USER_CREATED',
      description: `Administrator created account for ${created.fullName} (${created.email}) with role ${assignedRole}.`,
      entityType: 'user',
      entityId: created.id,
    });

    return res.status(201).json({ user: sanitizeUserRecord(created) });
  } catch (err) {
    console.error('Failed to create user:', err);
    return res.status(500).json({ error: 'Failed to create employee account.' });
  }
}

export async function updateUser(req: AuthRequest, res: Response) {
  try {
    const { id } = req.params;
    const { fullName, department, position, role, isActive, newPassword } = req.body || {};

    const [existing] = await db.select().from(users).where(eq(users.id, id)).limit(1);
    if (!existing) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const updates: Partial<typeof users.$inferInsert> = {
      updatedAt: new Date(),
    };

    if (typeof fullName === 'string' && fullName.trim()) {
      updates.fullName = fullName.trim();
    }
    if (typeof department === 'string' && department.trim()) {
      updates.department = department.trim();
    }
    if (typeof position === 'string' && position.trim()) {
      updates.position = position.trim();
    }
    if (role && VALID_ROLES.includes(role)) {
      if (existing.id === req.user?.id && role !== 'ADMINISTRATOR') {
        return res.status(400).json({ error: 'You cannot revoke your own administrator role.' });
      }
      updates.role = role;
    }
    if (typeof isActive === 'boolean') {
      if (existing.id === req.user?.id && !isActive) {
        return res.status(400).json({ error: 'You cannot deactivate your own account.' });
      }
      updates.isActive = isActive;
    }
    if (typeof newPassword === 'string' && newPassword.length > 0) {
      if (newPassword.length < 8) {
        return res.status(400).json({ error: 'Password must be at least 8 characters.' });
      }
      updates.passwordHash = await bcrypt.hash(newPassword, 10);
    }

    const [updated] = await db.update(users).set(updates).where(eq(users.id, id)).returning();

    await db.insert(activityLogs).values({
      userId: req.user?.id || null,
      action: 'USER_UPDATED',
      description: `Administrator updated account for ${updated.fullName} (role: ${updated.role}, active: ${updated.isActive}).`,
      entityType: 'user',
      entityId: updated.id,
    });

    return res.json({ user: sanitizeUserRecord(updated) });
  } catch (err) {
    console.error('Failed to update user:', err);
    return res.status(500).json({ error: 'Failed to update employee account.' });
  }
}

export async function deleteUser(req: AuthRequest, res: Response) {
  try {
    const { id } = req.params;
    if (req.user?.id === id) {
      return res.status(400).json({ error: 'You cannot deactivate your own account.' });
    }

    const [updated] = await db
      .update(users)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();

    if (!updated) {
      return res.status(404).json({ error: 'User not found.' });
    }

    await db.insert(activityLogs).values({
      userId: req.user?.id || null,
      action: 'USER_DEACTIVATED',
      description: `Administrator deactivated account for ${updated.fullName}.`,
      entityType: 'user',
      entityId: updated.id,
    });

    return res.json({ user: sanitizeUserRecord(updated), message: 'Account deactivated.' });
  } catch (err) {
    console.error('Failed to deactivate user:', err);
    return res.status(500).json({ error: 'Failed to deactivate user account.' });
  }
}

export async function listDepartments(_req: AuthRequest, res: Response) {
  try {
    const rows = await db
      .select()
      .from(departments)
      .orderBy(asc(departments.departmentName));
    return res.json({ departments: rows });
  } catch (err) {
    console.error('Failed to list departments:', err);
    return res.status(500).json({ error: 'Failed to retrieve departments.' });
  }
}

export async function createDepartment(req: AuthRequest, res: Response) {
  try {
    const { departmentName, description } = req.body || {};
    if (!departmentName || typeof departmentName !== 'string' || !departmentName.trim()) {
      return res.status(400).json({ error: 'Department name is required.' });
    }

    const [created] = await db
      .insert(departments)
      .values({
        departmentName: departmentName.trim(),
        description: String(description || '').trim(),
      })
      .returning();

    return res.status(201).json({ department: created });
  } catch (err) {
    console.error('Failed to create department:', err);
    return res.status(409).json({ error: 'Department already exists or could not be created.' });
  }
}
