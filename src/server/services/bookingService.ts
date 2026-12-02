import { and, eq, gt, inArray, lt, ne, sql } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { activityLogs, bookings, meetingRooms, notifications, users } from '../../db/schema.ts';
import { AuthenticatedUser } from '../middleware/authMiddleware.ts';
import {
  generateBookingReference,
  isPastKigaliDateTime,
  kigaliDateTimeToDate,
} from '../utils/timezone.ts';

export const CONFLICT_MESSAGE =
  'This room is already booked during the selected time. Please choose another room or time slot.';

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string, options?: ErrorOptions) {
    super(message, options);
    this.status = status;
  }
}

export async function syncCompletedBookings(): Promise<void> {
  try {
    await db
      .update(bookings)
      .set({ status: 'COMPLETED', updatedAt: new Date() })
      .where(and(eq(bookings.status, 'CONFIRMED'), lt(bookings.endAt, new Date())));
  } catch (err) {
    console.error('Failed to sync completed bookings:', err);
  }
}

function extractPgCode(error: unknown): string | undefined {
  if (!error || typeof error !== 'object') return undefined;
  const err = error as { code?: string; cause?: { code?: string } };
  return err.code || err.cause?.code;
}

export interface BookingInput {
  meetingTitle: string;
  meetingDescription?: string;
  roomId: string;
  department?: string;
  meetingDate: string;
  startTime: string;
  endTime: string;
  participantsCount: number;
  additionalNotes?: string;
}

export async function checkAvailability(params: {
  roomId?: string;
  meetingDate: string;
  startTime: string;
  endTime: string;
  excludeBookingId?: string;
}) {
  const { roomId, meetingDate, startTime, endTime, excludeBookingId } = params;

  const startAt = kigaliDateTimeToDate(meetingDate, startTime);
  const endAt = kigaliDateTimeToDate(meetingDate, endTime);
  if (endAt <= startAt) {
    throw new HttpError(400, 'End time must be later than start time.');
  }

  await syncCompletedBookings();

  const conditions = [
    inArray(bookings.status, ['CONFIRMED', 'PENDING']),
    lt(bookings.startAt, endAt),
    gt(bookings.endAt, startAt),
  ];

  if (roomId) {
    conditions.push(eq(bookings.roomId, roomId));
  }
  if (excludeBookingId) {
    conditions.push(ne(bookings.id, excludeBookingId));
  }

  const conflicts = await db
    .select({
      id: bookings.id,
      roomId: bookings.roomId,
      bookingReference: bookings.bookingReference,
      meetingTitle: bookings.meetingTitle,
      startTime: bookings.startTime,
      endTime: bookings.endTime,
    })
    .from(bookings)
    .where(and(...conditions));

  if (roomId) {
    const [room] = await db
      .select()
      .from(meetingRooms)
      .where(eq(meetingRooms.id, roomId))
      .limit(1);
    if (!room) {
      throw new HttpError(404, 'Meeting room not found.');
    }
    return {
      available: room.isActive && conflicts.length === 0,
      isActiveRoom: room.isActive,
      conflicts,
      message: !room.isActive
        ? 'This room is currently inactive and cannot be booked.'
        : conflicts.length > 0
          ? CONFLICT_MESSAGE
          : 'Room is available for the selected time slot.',
    };
  }

  const allActiveRooms = await db
    .select()
    .from(meetingRooms)
    .where(eq(meetingRooms.isActive, true));

  const conflictedRoomIds = new Set(conflicts.map((c) => c.roomId));
  return {
    rooms: allActiveRooms.map((r) => ({
      ...r,
      available: !conflictedRoomIds.has(r.id),
      conflictingBookings: conflicts.filter((c) => c.roomId === r.id),
    })),
  };
}

export async function createBooking(organizer: AuthenticatedUser, input: BookingInput) {
  const title = (input.meetingTitle || '').trim();
  if (!title) {
    throw new HttpError(400, 'Meeting title is required.');
  }
  if (!input.roomId) {
    throw new HttpError(400, 'Please select a meeting room.');
  }

  const participantsCount = Number(input.participantsCount);
  if (!Number.isInteger(participantsCount) || participantsCount <= 0) {
    throw new HttpError(400, 'Number of participants must be at least 1.');
  }

  let startAt: Date;
  let endAt: Date;
  try {
    startAt = kigaliDateTimeToDate(input.meetingDate, input.startTime);
    endAt = kigaliDateTimeToDate(input.meetingDate, input.endTime);
  } catch (err: any) {
    throw new HttpError(400, err.message || 'Invalid meeting date or time.');
  }

  if (endAt <= startAt) {
    throw new HttpError(400, 'End time must be later than start time.');
  }

  if (isPastKigaliDateTime(input.meetingDate, input.startTime)) {
    throw new HttpError(400, 'Cannot create a booking in the past (Africa/Kigali time).');
  }

  const department = (input.department || organizer.department || 'General').trim();
  const description = (input.meetingDescription || '').trim();
  const additionalNotes = (input.additionalNotes || '').trim();

  try {
    return await db.transaction(async (tx) => {
      const [room] = await tx
        .select()
        .from(meetingRooms)
        .where(eq(meetingRooms.id, input.roomId))
        .limit(1);

      if (!room) {
        throw new HttpError(404, 'Selected meeting room does not exist.');
      }
      if (!room.isActive) {
        throw new HttpError(400, 'This meeting room is currently inactive and cannot be booked.');
      }
      if (participantsCount > room.capacity) {
        throw new HttpError(
          400,
          `Participants (${participantsCount}) exceed ${room.roomName} capacity of ${room.capacity} seats.`
        );
      }

      // Level 1 Conflict Prevention: Explicit transactional overlap query
      const overlapping = await tx
        .select({ id: bookings.id })
        .from(bookings)
        .where(
          and(
            eq(bookings.roomId, room.id),
            inArray(bookings.status, ['CONFIRMED', 'PENDING']),
            lt(bookings.startAt, endAt),
            gt(bookings.endAt, startAt)
          )
        )
        .limit(1);

      if (overlapping.length > 0) {
        throw new HttpError(409, CONFLICT_MESSAGE);
      }

      const bookingReference = generateBookingReference(input.meetingDate);

      // Level 2 Conflict Prevention: PostgreSQL EXCLUDE USING gist (bookings_no_overlap)
      const [created] = await tx
        .insert(bookings)
        .values({
          bookingReference,
          meetingTitle: title,
          meetingDescription: description,
          roomId: room.id,
          organizerId: organizer.id,
          department,
          meetingDate: input.meetingDate,
          startTime: input.startTime,
          endTime: input.endTime,
          startAt,
          endAt,
          participantsCount,
          additionalNotes,
          status: 'CONFIRMED',
        })
        .returning();

      await tx.insert(notifications).values({
        userId: organizer.id,
        title: 'Booking Confirmed',
        message: `${room.roomName} reserved for "${title}" on ${input.meetingDate} (${input.startTime} – ${input.endTime}). Ref: ${bookingReference}`,
        notificationType: 'BOOKING_CONFIRMED',
        bookingId: created.id,
        scheduledFor: new Date(startAt.getTime() - 15 * 60 * 1000),
      });

      await tx.insert(activityLogs).values({
        userId: organizer.id,
        action: 'BOOKING_CREATED',
        description: `${organizer.fullName} booked ${room.roomName} for "${title}" (${input.meetingDate} ${input.startTime}-${input.endTime}).`,
        entityType: 'booking',
        entityId: created.id,
      });

      return {
        ...created,
        roomName: room.roomName,
        roomLocation: room.location,
        roomCapacity: room.capacity,
        organizerName: organizer.fullName,
      };
    });
  } catch (err: any) {
    if (err instanceof HttpError) throw err;
    if (extractPgCode(err) === '23P01') {
      throw new HttpError(409, CONFLICT_MESSAGE, { cause: err });
    }
    console.error('Error creating booking:', err);
    throw new HttpError(500, 'Unable to create booking right now. Please try again.', {
      cause: err,
    });
  }
}

export async function updateBooking(
  bookingId: string,
  actor: AuthenticatedUser,
  input: Partial<BookingInput>
) {
  try {
    return await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(bookings)
        .where(eq(bookings.id, bookingId))
        .limit(1);

      if (!existing) {
        throw new HttpError(404, 'Booking not found.');
      }

      if (existing.organizerId !== actor.id && actor.role !== 'ADMINISTRATOR') {
        throw new HttpError(403, 'You are only permitted to modify your own bookings.');
      }

      if (existing.status === 'CANCELLED') {
        throw new HttpError(400, 'Cancelled bookings cannot be edited.');
      }
      if (existing.status === 'COMPLETED' || existing.endAt < new Date()) {
        throw new HttpError(400, 'Completed or past bookings cannot be edited.');
      }

      const meetingTitle = (input.meetingTitle ?? existing.meetingTitle).trim();
      if (!meetingTitle) {
        throw new HttpError(400, 'Meeting title is required.');
      }

      const roomId = input.roomId ?? existing.roomId;
      const meetingDate = input.meetingDate ?? existing.meetingDate;
      const startTime = input.startTime ?? existing.startTime;
      const endTime = input.endTime ?? existing.endTime;
      const participantsCount = Number(input.participantsCount ?? existing.participantsCount);
      const department = (input.department ?? existing.department).trim();
      const meetingDescription = (input.meetingDescription ?? existing.meetingDescription).trim();
      const additionalNotes = (input.additionalNotes ?? existing.additionalNotes).trim();

      if (!Number.isInteger(participantsCount) || participantsCount <= 0) {
        throw new HttpError(400, 'Number of participants must be at least 1.');
      }

      let startAt: Date;
      let endAt: Date;
      try {
        startAt = kigaliDateTimeToDate(meetingDate, startTime);
        endAt = kigaliDateTimeToDate(meetingDate, endTime);
      } catch (err: any) {
        throw new HttpError(400, err.message || 'Invalid meeting date or time.');
      }

      if (endAt <= startAt) {
        throw new HttpError(400, 'End time must be later than start time.');
      }

      if (isPastKigaliDateTime(meetingDate, startTime)) {
        throw new HttpError(400, 'Cannot reschedule a booking into the past.');
      }

      const [room] = await tx
        .select()
        .from(meetingRooms)
        .where(eq(meetingRooms.id, roomId))
        .limit(1);

      if (!room) {
        throw new HttpError(404, 'Selected meeting room not found.');
      }
      if (!room.isActive) {
        throw new HttpError(400, 'Selected meeting room is inactive.');
      }
      if (participantsCount > room.capacity) {
        throw new HttpError(
          400,
          `Participants (${participantsCount}) exceed ${room.roomName} capacity of ${room.capacity} seats.`
        );
      }

      const overlapping = await tx
        .select({ id: bookings.id })
        .from(bookings)
        .where(
          and(
            eq(bookings.roomId, room.id),
            ne(bookings.id, existing.id),
            inArray(bookings.status, ['CONFIRMED', 'PENDING']),
            lt(bookings.startAt, endAt),
            gt(bookings.endAt, startAt)
          )
        )
        .limit(1);

      if (overlapping.length > 0) {
        throw new HttpError(409, CONFLICT_MESSAGE);
      }

      const [updated] = await tx
        .update(bookings)
        .set({
          meetingTitle,
          meetingDescription,
          roomId: room.id,
          department,
          meetingDate,
          startTime,
          endTime,
          startAt,
          endAt,
          participantsCount,
          additionalNotes,
          updatedAt: new Date(),
        })
        .where(eq(bookings.id, existing.id))
        .returning();

      await tx.insert(notifications).values({
        userId: existing.organizerId,
        title: 'Booking Updated',
        message: `"${meetingTitle}" (${existing.bookingReference}) was updated to ${room.roomName} on ${meetingDate} (${startTime} – ${endTime}).`,
        notificationType: 'BOOKING_UPDATED',
        bookingId: updated.id,
        scheduledFor: new Date(startAt.getTime() - 15 * 60 * 1000),
      });

      await tx.insert(activityLogs).values({
        userId: actor.id,
        action: 'BOOKING_UPDATED',
        description: `${actor.fullName} updated booking ${existing.bookingReference} (${meetingTitle}).`,
        entityType: 'booking',
        entityId: updated.id,
      });

      return updated;
    });
  } catch (err: any) {
    if (err instanceof HttpError) throw err;
    if (extractPgCode(err) === '23P01') {
      throw new HttpError(409, CONFLICT_MESSAGE, { cause: err });
    }
    console.error('Error updating booking:', err);
    throw new HttpError(500, 'Unable to update booking right now.', { cause: err });
  }
}

export async function cancelBooking(bookingId: string, actor: AuthenticatedUser) {
  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(bookings)
      .where(eq(bookings.id, bookingId))
      .limit(1);

    if (!existing) {
      throw new HttpError(404, 'Booking not found.');
    }

    if (existing.organizerId !== actor.id && actor.role !== 'ADMINISTRATOR') {
      throw new HttpError(403, 'You are only permitted to cancel your own bookings.');
    }

    if (existing.status === 'CANCELLED') {
      throw new HttpError(400, 'This booking has already been cancelled.');
    }
    if (existing.status === 'COMPLETED' || existing.endAt < new Date()) {
      throw new HttpError(400, 'Completed bookings cannot be cancelled.');
    }

    const [cancelled] = await tx
      .update(bookings)
      .set({
        status: 'CANCELLED',
        updatedAt: new Date(),
      })
      .where(eq(bookings.id, existing.id))
      .returning();

    const [room] = await tx
      .select({ roomName: meetingRooms.roomName })
      .from(meetingRooms)
      .where(eq(meetingRooms.id, existing.roomId))
      .limit(1);

    await tx.insert(notifications).values({
      userId: existing.organizerId,
      title: 'Booking Cancelled',
      message: `Your reservation "${existing.meetingTitle}" (${existing.bookingReference}) in ${room?.roomName || 'meeting room'} on ${existing.meetingDate} was cancelled.`,
      notificationType: 'BOOKING_CANCELLED',
      bookingId: cancelled.id,
    });

    await tx.insert(activityLogs).values({
      userId: actor.id,
      action: 'BOOKING_CANCELLED',
      description: `${actor.fullName} cancelled booking ${existing.bookingReference} (${existing.meetingTitle}).`,
      entityType: 'booking',
      entityId: cancelled.id,
    });

    return cancelled;
  });
}

export async function getBookingDetail(bookingId: string) {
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
    .where(eq(bookings.id, bookingId))
    .limit(1);

  if (rows.length === 0) {
    throw new HttpError(404, 'Booking not found.');
  }
  return rows[0];
}
