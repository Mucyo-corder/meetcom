import { and, desc, eq } from 'drizzle-orm';
import { Response } from 'express';
import { db } from '../../db/index.ts';
import { notifications } from '../../db/schema.ts';
import { AuthRequest } from '../middleware/authMiddleware.ts';

export async function listNotifications(req: AuthRequest, res: Response) {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    const items = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, req.user.id))
      .orderBy(desc(notifications.createdAt))
      .limit(50);

    const unreadCount = items.filter((n) => !n.isRead).length;

    return res.json({ notifications: items, unreadCount });
  } catch (err) {
    console.error('Failed to load notifications:', err);
    return res.status(500).json({ error: 'Failed to load notifications.' });
  }
}

export async function markNotificationRead(req: AuthRequest, res: Response) {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    const [updated] = await db
      .update(notifications)
      .set({ isRead: true })
      .where(and(eq(notifications.id, req.params.id), eq(notifications.userId, req.user.id)))
      .returning();

    if (!updated) {
      return res.status(404).json({ error: 'Notification not found.' });
    }

    return res.json({ notification: updated });
  } catch (err) {
    console.error('Failed to mark notification read:', err);
    return res.status(500).json({ error: 'Failed to update notification.' });
  }
}

export async function markAllNotificationsRead(req: AuthRequest, res: Response) {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    await db
      .update(notifications)
      .set({ isRead: true })
      .where(and(eq(notifications.userId, req.user.id), eq(notifications.isRead, false)));

    return res.json({ message: 'All notifications marked as read.' });
  } catch (err) {
    console.error('Failed to mark all notifications read:', err);
    return res.status(500).json({ error: 'Failed to update notifications.' });
  }
}
