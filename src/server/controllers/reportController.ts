import { and, eq, gte, lte, ne } from 'drizzle-orm';
import { Response } from 'express';
import { db } from '../../db/index.ts';
import { bookings, meetingRooms } from '../../db/schema.ts';
import { AuthRequest } from '../middleware/authMiddleware.ts';
import { syncCompletedBookings } from '../services/bookingService.ts';
import { addDaysToDateString, getKigaliTodayDate } from '../utils/timezone.ts';

export async function getRoomUtilizationReport(req: AuthRequest, res: Response) {
  try {
    await syncCompletedBookings();
    const startDate = req.query.startDate ? String(req.query.startDate) : undefined;
    const endDate = req.query.endDate ? String(req.query.endDate) : undefined;

    const conditions = [ne(bookings.status, 'CANCELLED')];
    if (startDate) conditions.push(gte(bookings.meetingDate, startDate));
    if (endDate) conditions.push(lte(bookings.meetingDate, endDate));

    const rooms = await db.select().from(meetingRooms);
    const rows = await db
      .select({
        roomId: bookings.roomId,
        startAt: bookings.startAt,
        endAt: bookings.endAt,
        participantsCount: bookings.participantsCount,
      })
      .from(bookings)
      .where(and(...conditions));

    const report = rooms.map((room) => {
      const roomBookings = rows.filter((r) => r.roomId === room.id);
      const totalHours = roomBookings.reduce(
        (acc, b) => acc + Math.max(0, (b.endAt.getTime() - b.startAt.getTime()) / 3600000),
        0
      );
      const avgParticipants =
        roomBookings.length > 0
          ? Math.round(
              roomBookings.reduce((acc, b) => acc + b.participantsCount, 0) / roomBookings.length
            )
          : 0;
      return {
        roomId: room.id,
        roomName: room.roomName,
        location: room.location,
        capacity: room.capacity,
        totalBookings: roomBookings.length,
        totalHours: Number(totalHours.toFixed(1)),
        avgParticipants,
        utilizationPercent: Math.min(100, Math.round((totalHours / 40) * 100)),
      };
    });

    return res.json({ report });
  } catch (err) {
    console.error('Room utilization report error:', err);
    return res.status(500).json({ error: 'Failed to generate room utilization report.' });
  }
}

export async function getDepartmentBookingsReport(req: AuthRequest, res: Response) {
  try {
    await syncCompletedBookings();
    const startDate = req.query.startDate ? String(req.query.startDate) : undefined;
    const endDate = req.query.endDate ? String(req.query.endDate) : undefined;

    const conditions = [];
    if (startDate) conditions.push(gte(bookings.meetingDate, startDate));
    if (endDate) conditions.push(lte(bookings.meetingDate, endDate));

    const rows = await db
      .select({
        department: bookings.department,
        status: bookings.status,
        startAt: bookings.startAt,
        endAt: bookings.endAt,
        participantsCount: bookings.participantsCount,
      })
      .from(bookings)
      .where(conditions.length > 0 ? and(...conditions) : undefined);

    const map = new Map<
      string,
      { department: string; totalBookings: number; cancelled: number; totalHours: number }
    >();

    for (const row of rows) {
      const entry = map.get(row.department) || {
        department: row.department,
        totalBookings: 0,
        cancelled: 0,
        totalHours: 0,
      };
      if (row.status === 'CANCELLED') {
        entry.cancelled += 1;
      } else {
        entry.totalBookings += 1;
        entry.totalHours = Number(
          (
            entry.totalHours +
            Math.max(0, (row.endAt.getTime() - row.startAt.getTime()) / 3600000)
          ).toFixed(1)
        );
      }
      map.set(row.department, entry);
    }

    return res.json({
      report: Array.from(map.values()).sort((a, b) => b.totalBookings - a.totalBookings),
    });
  } catch (err) {
    console.error('Department bookings report error:', err);
    return res.status(500).json({ error: 'Failed to generate department bookings report.' });
  }
}

export async function getBookingTrendsReport(req: AuthRequest, res: Response) {
  try {
    const days = Math.min(30, Math.max(7, Number(req.query.days || 14)));
    const today = getKigaliTodayDate();
    const startDate = addDaysToDateString(today, -(days - 1));

    const rows = await db
      .select({
        meetingDate: bookings.meetingDate,
        status: bookings.status,
      })
      .from(bookings)
      .where(and(gte(bookings.meetingDate, startDate), lte(bookings.meetingDate, today)));

    const series = [];
    for (let i = 0; i < days; i++) {
      const d = addDaysToDateString(startDate, i);
      const dayRows = rows.filter((r) => r.meetingDate === d);
      series.push({
        date: d,
        confirmed: dayRows.filter((r) => r.status !== 'CANCELLED').length,
        cancelled: dayRows.filter((r) => r.status === 'CANCELLED').length,
      });
    }

    return res.json({ report: series });
  } catch (err) {
    console.error('Booking trends report error:', err);
    return res.status(500).json({ error: 'Failed to generate booking trends report.' });
  }
}
