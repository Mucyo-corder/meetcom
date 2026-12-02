import { and, asc, eq, gt, inArray, lt } from 'drizzle-orm';
import { Response } from 'express';
import { db } from '../../db/index.ts';
import { ensureDatabaseSeeded } from '../../db/seed.ts';
import { activityLogs, bookings, meetingRooms, users } from '../../db/schema.ts';
import { AuthRequest } from '../middleware/authMiddleware.ts';
import { syncCompletedBookings } from '../services/bookingService.ts';
import { getKigaliTodayDate, kigaliDateTimeToDate } from '../utils/timezone.ts';

export async function listRooms(req: AuthRequest, res: Response) {
  try {
    await ensureDatabaseSeeded();
    await syncCompletedBookings();

    const includeInactive =
      req.query.includeInactive === 'true' && req.user?.role === 'ADMINISTRATOR';
    const search = String(req.query.search || '').trim().toLowerCase();
    const minCapacity = Number(req.query.minCapacity || 0);
    const facility = String(req.query.facility || '').trim().toLowerCase();
    const availabilityFilter = String(req.query.availability || 'all'); // all | available | occupied
    const checkDate = String(req.query.date || '');
    const checkStart = String(req.query.startTime || '');
    const checkEnd = String(req.query.endTime || '');

    const roomRows = await db
      .select()
      .from(meetingRooms)
      .where(includeInactive ? undefined : eq(meetingRooms.isActive, true))
      .orderBy(asc(meetingRooms.roomName));

    const now = new Date();
    let windowStart = now;
    let windowEnd = new Date(now.getTime() + 60 * 1000);

    if (checkDate && checkStart && checkEnd) {
      try {
        const s = kigaliDateTimeToDate(checkDate, checkStart);
        const e = kigaliDateTimeToDate(checkDate, checkEnd);
        if (e > s) {
          windowStart = s;
          windowEnd = e;
        }
      } catch {
        // Fallback to current instant if invalid query range
      }
    }

    const activeOverlaps = await db
      .select({
        id: bookings.id,
        roomId: bookings.roomId,
        meetingTitle: bookings.meetingTitle,
        startTime: bookings.startTime,
        endTime: bookings.endTime,
        meetingDate: bookings.meetingDate,
        organizerName: users.fullName,
      })
      .from(bookings)
      .innerJoin(users, eq(bookings.organizerId, users.id))
      .where(
        and(
          inArray(bookings.status, ['CONFIRMED', 'PENDING']),
          lt(bookings.startAt, windowEnd),
          gt(bookings.endAt, windowStart)
        )
      );

    const today = getKigaliTodayDate();
    const todayBookings = await db
      .select({
        id: bookings.id,
        roomId: bookings.roomId,
        meetingTitle: bookings.meetingTitle,
        startTime: bookings.startTime,
        endTime: bookings.endTime,
        status: bookings.status,
      })
      .from(bookings)
      .where(
        and(
          eq(bookings.meetingDate, today),
          inArray(bookings.status, ['CONFIRMED', 'PENDING'])
        )
      );

    const overlapByRoom = new Map<string, (typeof activeOverlaps)[number]>();
    for (const b of activeOverlaps) {
      if (!overlapByRoom.has(b.roomId)) {
        overlapByRoom.set(b.roomId, b);
      }
    }

    const enriched = roomRows
      .map((room) => {
        const currentMeeting = overlapByRoom.get(room.id) || null;
        const isAvailable = room.isActive && !currentMeeting;
        const todayCount = todayBookings.filter((b) => b.roomId === room.id).length;
        return {
          ...room,
          isOccupied: Boolean(currentMeeting),
          isAvailable,
          currentMeeting,
          todayBookingsCount: todayCount,
        };
      })
      .filter((room) => {
        if (search) {
          const matches =
            room.roomName.toLowerCase().includes(search) ||
            room.location.toLowerCase().includes(search) ||
            room.description.toLowerCase().includes(search);
          if (!matches) return false;
        }
        if (minCapacity > 0 && room.capacity < minCapacity) {
          return false;
        }
        if (facility) {
          const hasFacility = (room.facilities || []).some((f) =>
            f.toLowerCase().includes(facility)
          );
          if (!hasFacility) return false;
        }
        if (availabilityFilter === 'available' && !room.isAvailable) {
          return false;
        }
        if (availabilityFilter === 'occupied' && !room.isOccupied) {
          return false;
        }
        return true;
      });

    return res.json({ rooms: enriched });
  } catch (err) {
    console.error('Failed to list rooms:', err);
    return res.status(500).json({ error: 'Failed to load meeting rooms.' });
  }
}

export async function getRoomById(req: AuthRequest, res: Response) {
  try {
    await syncCompletedBookings();
    const { id } = req.params;
    const [room] = await db
      .select()
      .from(meetingRooms)
      .where(eq(meetingRooms.id, id))
      .limit(1);

    if (!room) {
      return res.status(404).json({ error: 'Meeting room not found.' });
    }

    const upcomingBookings = await db
      .select({
        id: bookings.id,
        bookingReference: bookings.bookingReference,
        meetingTitle: bookings.meetingTitle,
        meetingDate: bookings.meetingDate,
        startTime: bookings.startTime,
        endTime: bookings.endTime,
        participantsCount: bookings.participantsCount,
        department: bookings.department,
        status: bookings.status,
        organizerName: users.fullName,
      })
      .from(bookings)
      .innerJoin(users, eq(bookings.organizerId, users.id))
      .where(
        and(
          eq(bookings.roomId, room.id),
          inArray(bookings.status, ['CONFIRMED', 'PENDING']),
          gt(bookings.endAt, new Date())
        )
      )
      .orderBy(asc(bookings.startAt));

    return res.json({ room, upcomingBookings });
  } catch (err) {
    console.error('Failed to get room details:', err);
    return res.status(500).json({ error: 'Failed to retrieve meeting room details.' });
  }
}

export async function createRoom(req: AuthRequest, res: Response) {
  try {
    const { roomName, description, location, capacity, facilities, imageUrl, isActive } =
      req.body || {};

    if (!roomName || !location || !capacity) {
      return res.status(400).json({
        error: 'Room name, location, and seating capacity are required.',
      });
    }

    const parsedCapacity = Number(capacity);
    if (!Number.isInteger(parsedCapacity) || parsedCapacity <= 0) {
      return res.status(400).json({ error: 'Capacity must be a positive whole number.' });
    }

    const existing = await db
      .select({ id: meetingRooms.id })
      .from(meetingRooms)
      .where(eq(meetingRooms.roomName, String(roomName).trim()))
      .limit(1);

    if (existing.length > 0) {
      return res.status(409).json({ error: 'A meeting room with this name already exists.' });
    }

    const normalizedFacilities = Array.isArray(facilities)
      ? facilities.map((f) => String(f).trim()).filter(Boolean)
      : String(facilities || '')
          .split(',')
          .map((f) => f.trim())
          .filter(Boolean);

    const [created] = await db
      .insert(meetingRooms)
      .values({
        roomName: String(roomName).trim(),
        description: String(description || '').trim(),
        location: String(location).trim(),
        capacity: parsedCapacity,
        facilities: normalizedFacilities,
        imageUrl: typeof imageUrl === 'string' && imageUrl.trim() ? imageUrl.trim() : null,
        isActive: typeof isActive === 'boolean' ? isActive : true,
      })
      .returning();

    await db.insert(activityLogs).values({
      userId: req.user?.id || null,
      action: 'ROOM_CREATED',
      description: `Administrator added ${created.roomName} (${created.capacity} seats, ${created.location}).`,
      entityType: 'room',
      entityId: created.id,
    });

    return res.status(201).json({ room: created });
  } catch (err) {
    console.error('Failed to create room:', err);
    return res.status(500).json({ error: 'Failed to create meeting room.' });
  }
}

export async function updateRoom(req: AuthRequest, res: Response) {
  try {
    const { id } = req.params;
    const { roomName, description, location, capacity, facilities, imageUrl, isActive } =
      req.body || {};

    const [existing] = await db
      .select()
      .from(meetingRooms)
      .where(eq(meetingRooms.id, id))
      .limit(1);

    if (!existing) {
      return res.status(404).json({ error: 'Meeting room not found.' });
    }

    const updates: Partial<typeof meetingRooms.$inferInsert> = {
      updatedAt: new Date(),
    };

    if (typeof roomName === 'string' && roomName.trim()) {
      updates.roomName = roomName.trim();
    }
    if (typeof description === 'string') {
      updates.description = description.trim();
    }
    if (typeof location === 'string' && location.trim()) {
      updates.location = location.trim();
    }
    if (capacity !== undefined) {
      const parsedCapacity = Number(capacity);
      if (!Number.isInteger(parsedCapacity) || parsedCapacity <= 0) {
        return res.status(400).json({ error: 'Capacity must be a positive whole number.' });
      }
      updates.capacity = parsedCapacity;
    }
    if (facilities !== undefined) {
      updates.facilities = Array.isArray(facilities)
        ? facilities.map((f) => String(f).trim()).filter(Boolean)
        : String(facilities)
            .split(',')
            .map((f) => f.trim())
            .filter(Boolean);
    }
    if (imageUrl !== undefined) {
      updates.imageUrl = typeof imageUrl === 'string' && imageUrl.trim() ? imageUrl.trim() : null;
    }
    if (typeof isActive === 'boolean') {
      updates.isActive = isActive;
    }

    const [updated] = await db
      .update(meetingRooms)
      .set(updates)
      .where(eq(meetingRooms.id, id))
      .returning();

    await db.insert(activityLogs).values({
      userId: req.user?.id || null,
      action: 'ROOM_UPDATED',
      description: `Administrator updated ${updated.roomName} (active: ${updated.isActive}).`,
      entityType: 'room',
      entityId: updated.id,
    });

    return res.json({ room: updated });
  } catch (err) {
    console.error('Failed to update room:', err);
    return res.status(500).json({ error: 'Failed to update meeting room.' });
  }
}

export async function deleteRoom(req: AuthRequest, res: Response) {
  try {
    const { id } = req.params;
    const [updated] = await db
      .update(meetingRooms)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(meetingRooms.id, id))
      .returning();

    if (!updated) {
      return res.status(404).json({ error: 'Meeting room not found.' });
    }

    await db.insert(activityLogs).values({
      userId: req.user?.id || null,
      action: 'ROOM_DEACTIVATED',
      description: `Administrator deactivated ${updated.roomName}.`,
      entityType: 'room',
      entityId: updated.id,
    });

    return res.json({ room: updated, message: 'Meeting room deactivated.' });
  } catch (err) {
    console.error('Failed to deactivate room:', err);
    return res.status(500).json({ error: 'Failed to deactivate meeting room.' });
  }
}
