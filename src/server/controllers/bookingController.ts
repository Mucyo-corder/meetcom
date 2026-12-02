import { and, desc, eq, gte, lte } from 'drizzle-orm';
import { Response } from 'express';
import { db } from '../../db/index.ts';
import { ensureDatabaseSeeded } from '../../db/seed.ts';
import { bookings, meetingRooms, users } from '../../db/schema.ts';
import { AuthRequest } from '../middleware/authMiddleware.ts';
import {
  cancelBooking,
  checkAvailability,
  createBooking,
  getBookingDetail,
  HttpError,
  syncCompletedBookings,
  updateBooking,
} from '../services/bookingService.ts';

function handleControllerError(res: Response, err: unknown, fallback: string) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message });
  }
  console.error(fallback, err);
  return res.status(500).json({ error: fallback });
}

export async function listBookings(req: AuthRequest, res: Response) {
  try {
    await ensureDatabaseSeeded();
    await syncCompletedBookings();

    const conditions = [];

    if (req.query.mine === 'true' && req.user) {
      conditions.push(eq(bookings.organizerId, req.user.id));
    }
    if (req.query.roomId) {
      conditions.push(eq(bookings.roomId, String(req.query.roomId)));
    }
    if (req.query.department && req.query.department !== 'ALL') {
      conditions.push(eq(bookings.department, String(req.query.department)));
    }
    if (req.query.status && req.query.status !== 'ALL') {
      conditions.push(eq(bookings.status, String(req.query.status)));
    }
    if (req.query.date) {
      conditions.push(eq(bookings.meetingDate, String(req.query.date)));
    }
    if (req.query.startDate) {
      conditions.push(gte(bookings.meetingDate, String(req.query.startDate)));
    }
    if (req.query.endDate) {
      conditions.push(lte(bookings.meetingDate, String(req.query.endDate)));
    }

    const rows = await db
      .select({
        id: bookings.id,
        bookingReference: bookings.bookingReference,
        meetingTitle: bookings.meetingTitle,
        meetingDescription: bookings.meetingDescription,
        roomId: bookings.roomId,
        roomName: meetingRooms.roomName,
        roomLocation: meetingRooms.location,
        roomCapacity: meetingRooms.capacity,
        organizerId: bookings.organizerId,
        organizerName: users.fullName,
        organizerEmail: users.email,
        department: bookings.department,
        meetingDate: bookings.meetingDate,
        startTime: bookings.startTime,
        endTime: bookings.endTime,
        startAt: bookings.startAt,
        endAt: bookings.endAt,
        participantsCount: bookings.participantsCount,
        additionalNotes: bookings.additionalNotes,
        status: bookings.status,
        createdAt: bookings.createdAt,
        updatedAt: bookings.updatedAt,
      })
      .from(bookings)
      .innerJoin(meetingRooms, eq(bookings.roomId, meetingRooms.id))
      .innerJoin(users, eq(bookings.organizerId, users.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(bookings.startAt));

    return res.json({ bookings: rows });
  } catch (err) {
    return handleControllerError(res, err, 'Failed to retrieve bookings.');
  }
}

export async function getBookingById(req: AuthRequest, res: Response) {
  try {
    await syncCompletedBookings();
    const booking = await getBookingDetail(req.params.id);
    return res.json({ booking });
  } catch (err) {
    return handleControllerError(res, err, 'Failed to retrieve booking details.');
  }
}

export async function checkRoomAvailabilityHandler(req: AuthRequest, res: Response) {
  try {
    const meetingDate = String(req.query.date || '');
    const startTime = String(req.query.startTime || '');
    const endTime = String(req.query.endTime || '');
    const roomId = req.query.roomId ? String(req.query.roomId) : undefined;
    const excludeBookingId = req.query.excludeBookingId
      ? String(req.query.excludeBookingId)
      : undefined;

    if (!meetingDate || !startTime || !endTime) {
      return res.status(400).json({
        error: 'Date, start time, and end time are required to check availability.',
      });
    }

    const result = await checkAvailability({
      roomId,
      meetingDate,
      startTime,
      endTime,
      excludeBookingId,
    });
    return res.json(result);
  } catch (err) {
    return handleControllerError(res, err, 'Failed to check room availability.');
  }
}

export async function createBookingHandler(req: AuthRequest, res: Response) {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    const created = await createBooking(req.user, req.body);
    return res.status(201).json({
      booking: created,
      message: `Booking confirmed! Reference: ${created.bookingReference}`,
    });
  } catch (err) {
    return handleControllerError(res, err, 'Failed to create booking.');
  }
}

export async function updateBookingHandler(req: AuthRequest, res: Response) {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    const updated = await updateBooking(req.params.id, req.user, req.body);
    return res.json({
      booking: updated,
      message: 'Booking updated successfully.',
    });
  } catch (err) {
    return handleControllerError(res, err, 'Failed to update booking.');
  }
}

export async function cancelBookingHandler(req: AuthRequest, res: Response) {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    const cancelled = await cancelBooking(req.params.id, req.user);
    return res.json({
      booking: cancelled,
      message: 'Booking cancelled and room released.',
    });
  } catch (err) {
    return handleControllerError(res, err, 'Failed to cancel booking.');
  }
}
