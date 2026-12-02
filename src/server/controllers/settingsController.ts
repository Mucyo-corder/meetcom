import { eq } from 'drizzle-orm';
import { Response } from 'express';
import { db } from '../../db/index.ts';
import { ensureDatabaseSeeded } from '../../db/seed.ts';
import { activityLogs, systemSettings } from '../../db/schema.ts';
import { AuthRequest } from '../middleware/authMiddleware.ts';

export async function getSystemSettings(_req: AuthRequest, res: Response) {
  try {
    await ensureDatabaseSeeded();
    const [row] = await db
      .select()
      .from(systemSettings)
      .where(eq(systemSettings.key, 'workspace_config'))
      .limit(1);

    return res.json({
      settings: row?.value || {
        companyName: 'MEETCOM Enterprise',
        timezone: 'Africa/Kigali',
        workingHoursStart: '07:00',
        workingHoursEnd: '20:00',
        maxBookingDurationMinutes: 480,
        allowBackToBackBookings: true,
        autoConfirmBookings: true,
        emailNotificationsEnabled: false,
      },
    });
  } catch (err) {
    console.error('Failed to get settings:', err);
    return res.status(500).json({ error: 'Failed to load workspace settings.' });
  }
}

export async function updateSystemSettings(req: AuthRequest, res: Response) {
  try {
    const incoming = req.body || {};
    const sanitized = {
      companyName: String(incoming.companyName || 'MEETCOM Enterprise').trim(),
      timezone: 'Africa/Kigali',
      workingHoursStart: String(incoming.workingHoursStart || '07:00'),
      workingHoursEnd: String(incoming.workingHoursEnd || '20:00'),
      maxBookingDurationMinutes: Math.min(
        720,
        Math.max(30, Number(incoming.maxBookingDurationMinutes || 480))
      ),
      allowBackToBackBookings: Boolean(incoming.allowBackToBackBookings ?? true),
      autoConfirmBookings: Boolean(incoming.autoConfirmBookings ?? true),
      emailNotificationsEnabled: Boolean(incoming.emailNotificationsEnabled ?? false),
    };

    const [updated] = await db
      .insert(systemSettings)
      .values({
        key: 'workspace_config',
        value: sanitized,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: systemSettings.key,
        set: {
          value: sanitized,
          updatedAt: new Date(),
        },
      })
      .returning();

    await db.insert(activityLogs).values({
      userId: req.user?.id || null,
      action: 'SETTINGS_UPDATED',
      description: `Administrator updated workspace configuration.`,
      entityType: 'settings',
      entityId: 'workspace_config',
    });

    return res.json({
      settings: updated.value,
      message: 'Workspace settings saved.',
    });
  } catch (err) {
    console.error('Failed to update settings:', err);
    return res.status(500).json({ error: 'Failed to save workspace settings.' });
  }
}
