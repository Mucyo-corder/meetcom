import { and, asc, count, desc, eq, gt, gte, inArray, lt, lte } from 'drizzle-orm';
import { Response } from 'express';
import { db } from '../../db/index.ts';
import { ensureDatabaseSeeded } from '../../db/seed.ts';
import { activityLogs, bookings, meetingRooms, users } from '../../db/schema.ts';
import { AuthRequest } from '../middleware/authMiddleware.ts';
import { syncCompletedBookings } from '../services/bookingService.ts';
import { addDaysToDateString, getKigaliTodayDate } from '../utils/timezone.ts';

async function getRoomOccupancySummary() {
  const activeRooms = await db
    .select()
    .from(meetingRooms)
    .where(eq(meetingRooms.isActive, true));

  const now = new Date();
  const occupiedRows = await db
    .select({ roomId: bookings.roomId })
    .from(bookings)
    .where(
      and(
        inArray(bookings.status, ['CONFIRMED', 'PENDING']),
        lte(bookings.startAt, now),
        gt(bookings.endAt, now)
      )
    );

  const occupiedRoomIds = new Set(occupiedRows.map((r) => r.roomId));
  const totalRooms = activeRooms.length;
  const occupiedRooms = activeRooms.filter((r) => occupiedRoomIds.has(r.id)).length;
  const availableRooms = totalRooms - occupiedRooms;

  return { totalRooms, occupiedRooms, availableRooms, occupiedRoomIds };
}

export async function getEmployeeDashboard(req: AuthRequest, res: Response) {
  try {
    await ensureDatabaseSeeded();
    await syncCompletedBookings();

    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    const today = getKigaliTodayDate();
    const now = new Date();
    const { totalRooms, availableRooms, occupiedRooms } = await getRoomOccupancySummary();

    const todaysMeetings = await db
      .select({
        id: bookings.id,
        bookingReference: bookings.bookingReference,
        meetingTitle: bookings.meetingTitle,
        roomId: bookings.roomId,
        roomName: meetingRooms.roomName,
        roomLocation: meetingRooms.location,
        organizerId: bookings.organizerId,
        organizerName: users.fullName,
        department: bookings.department,
        meetingDate: bookings.meetingDate,
        startTime: bookings.startTime,
        endTime: bookings.endTime,
        participantsCount: bookings.participantsCount,
        status: bookings.status,
      })
      .from(bookings)
      .innerJoin(meetingRooms, eq(bookings.roomId, meetingRooms.id))
      .innerJoin(users, eq(bookings.organizerId, users.id))
      .where(
        and(
          eq(bookings.meetingDate, today),
          inArray(bookings.status, ['CONFIRMED', 'PENDING'])
        )
      )
      .orderBy(asc(bookings.startTime));

    const myUpcoming = await db
      .select({
        id: bookings.id,
        bookingReference: bookings.bookingReference,
        meetingTitle: bookings.meetingTitle,
        roomId: bookings.roomId,
        roomName: meetingRooms.roomName,
        roomLocation: meetingRooms.location,
        meetingDate: bookings.meetingDate,
        startTime: bookings.startTime,
        endTime: bookings.endTime,
        participantsCount: bookings.participantsCount,
        status: bookings.status,
      })
      .from(bookings)
      .innerJoin(meetingRooms, eq(bookings.roomId, meetingRooms.id))
      .where(
        and(
          eq(bookings.organizerId, req.user.id),
          inArray(bookings.status, ['CONFIRMED', 'PENDING']),
          gt(bookings.endAt, now)
        )
      )
      .orderBy(asc(bookings.startAt))
      .limit(6);

    const recentActivity = await db
      .select({
        id: activityLogs.id,
        action: activityLogs.action,
        description: activityLogs.description,
        createdAt: activityLogs.createdAt,
      })
      .from(activityLogs)
      .where(eq(activityLogs.userId, req.user.id))
      .orderBy(desc(activityLogs.createdAt))
      .limit(8);

    return res.json({
      today,
      timezone: 'Africa/Kigali',
      stats: {
        totalRooms,
        availableRooms,
        occupiedRooms,
        todaysMeetingsCount: todaysMeetings.length,
        upcomingMeetingsCount: myUpcoming.length,
      },
      todaysMeetings,
      myUpcoming,
      recentActivity,
    });
  } catch (err) {
    console.error('Failed to load employee dashboard:', err);
    return res.status(500).json({ error: 'Failed to load dashboard data.' });
  }
}

export async function getAdminDashboard(req: AuthRequest, res: Response) {
  try {
    await ensureDatabaseSeeded();
    await syncCompletedBookings();

    const today = getKigaliTodayDate();
    const weekStart = addDaysToDateString(today, -6);

    const [{ value: totalEmployees }] = await db
      .select({ value: count() })
      .from(users)
      .where(eq(users.isActive, true));

    const [{ value: totalBookings }] = await db.select({ value: count() }).from(bookings);
    const { totalRooms, availableRooms, occupiedRooms } = await getRoomOccupancySummary();

    const allRooms = await db.select().from(meetingRooms);
    const allBookings = await db
      .select({
        id: bookings.id,
        roomId: bookings.roomId,
        roomName: meetingRooms.roomName,
        department: bookings.department,
        meetingDate: bookings.meetingDate,
        startTime: bookings.startTime,
        endTime: bookings.endTime,
        startAt: bookings.startAt,
        endAt: bookings.endAt,
        status: bookings.status,
      })
      .from(bookings)
      .innerJoin(meetingRooms, eq(bookings.roomId, meetingRooms.id));

    const todaysMeetingsCount = allBookings.filter(
      (b) => b.meetingDate === today && (b.status === 'CONFIRMED' || b.status === 'PENDING')
    ).length;

    const activeBookings = allBookings.filter((b) => b.status !== 'CANCELLED');

    const roomCounts = new Map<string, { roomName: string; bookings: number; hours: number }>();
    for (const r of allRooms) {
      roomCounts.set(r.id, { roomName: r.roomName, bookings: 0, hours: 0 });
    }
    for (const b of activeBookings) {
      const entry = roomCounts.get(b.roomId);
      if (entry) {
        entry.bookings += 1;
        const durationHours =
          Math.max(0, (new Date(b.endAt).getTime() - new Date(b.startAt).getTime()) / 3600000);
        entry.hours = Number((entry.hours + durationHours).toFixed(1));
      }
    }

    const roomUtilization = Array.from(roomCounts.values()).sort((a, b) => b.bookings - a.bookings);

    const deptMap = new Map<string, number>();
    for (const b of activeBookings) {
      deptMap.set(b.department, (deptMap.get(b.department) || 0) + 1);
    }
    const bookingsByDepartment = Array.from(deptMap.entries())
      .map(([department, total]) => ({ department, total }))
      .sort((a, b) => b.total - a.total);

    const trendDays: { date: string; bookings: number }[] = [];
    for (let i = 0; i < 7; i++) {
      const d = addDaysToDateString(weekStart, i);
      trendDays.push({
        date: d,
        bookings: activeBookings.filter((b) => b.meetingDate === d).length,
      });
    }

    const recentLogs = await db
      .select({
        id: activityLogs.id,
        action: activityLogs.action,
        description: activityLogs.description,
        entityType: activityLogs.entityType,
        createdAt: activityLogs.createdAt,
      })
      .from(activityLogs)
      .orderBy(desc(activityLogs.createdAt))
      .limit(10);

    return res.json({
      today,
      timezone: 'Africa/Kigali',
      stats: {
        totalEmployees: Number(totalEmployees),
        totalRooms,
        totalBookings: Number(totalBookings),
        todaysMeetings: todaysMeetingsCount,
        availableRooms,
        occupiedRooms,
      },
      charts: {
        mostBookedRooms: roomUtilization,
        roomUtilization,
        bookingsByDepartment,
        weeklyTrends: trendDays,
      },
      recentLogs,
    });
  } catch (err) {
    console.error('Failed to load admin dashboard:', err);
    return res.status(500).json({ error: 'Failed to load administrator dashboard.' });
  }
}

export async function getManagementDashboard(req: AuthRequest, res: Response) {
  try {
    await ensureDatabaseSeeded();
    await syncCompletedBookings();

    const startDate = req.query.startDate ? String(req.query.startDate) : undefined;
    const endDate = req.query.endDate ? String(req.query.endDate) : undefined;
    const department =
      req.query.department && req.query.department !== 'ALL'
        ? String(req.query.department)
        : undefined;
    const roomId =
      req.query.roomId && req.query.roomId !== 'ALL' ? String(req.query.roomId) : undefined;

    const conditions = [];
    if (startDate) conditions.push(gte(bookings.meetingDate, startDate));
    if (endDate) conditions.push(lte(bookings.meetingDate, endDate));
    if (department) conditions.push(eq(bookings.department, department));
    if (roomId) conditions.push(eq(bookings.roomId, roomId));

    const filteredBookings = await db
      .select({
        id: bookings.id,
        bookingReference: bookings.bookingReference,
        meetingTitle: bookings.meetingTitle,
        roomId: bookings.roomId,
        roomName: meetingRooms.roomName,
        roomLocation: meetingRooms.location,
        organizerName: users.fullName,
        department: bookings.department,
        meetingDate: bookings.meetingDate,
        startTime: bookings.startTime,
        endTime: bookings.endTime,
        startAt: bookings.startAt,
        endAt: bookings.endAt,
        participantsCount: bookings.participantsCount,
        status: bookings.status,
      })
      .from(bookings)
      .innerJoin(meetingRooms, eq(bookings.roomId, meetingRooms.id))
      .innerJoin(users, eq(bookings.organizerId, users.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(bookings.startAt));

    const active = filteredBookings.filter((b) => b.status !== 'CANCELLED');
    const now = new Date();
    const upcoming = active.filter((b) => new Date(b.endAt) >= now);
    const historical = filteredBookings.filter((b) => new Date(b.endAt) < now || b.status === 'CANCELLED');

    const { totalRooms, availableRooms, occupiedRooms } = await getRoomOccupancySummary();

    const roomMap = new Map<string, { roomName: string; bookings: number; hours: number }>();
    const deptMap = new Map<string, { department: string; bookings: number; participants: number }>();

    for (const b of active) {
      const rEntry = roomMap.get(b.roomName) || { roomName: b.roomName, bookings: 0, hours: 0 };
      rEntry.bookings += 1;
      const hrs = Math.max(0, (new Date(b.endAt).getTime() - new Date(b.startAt).getTime()) / 3600000);
      rEntry.hours = Number((rEntry.hours + hrs).toFixed(1));
      roomMap.set(b.roomName, rEntry);

      const dEntry = deptMap.get(b.department) || {
        department: b.department,
        bookings: 0,
        participants: 0,
      };
      dEntry.bookings += 1;
      dEntry.participants += b.participantsCount;
      deptMap.set(b.department, dEntry);
    }

    return res.json({
      timezone: 'Africa/Kigali',
      summary: {
        totalFilteredBookings: filteredBookings.length,
        activeBookingsCount: active.length,
        cancelledCount: filteredBookings.filter((b) => b.status === 'CANCELLED').length,
        totalRooms,
        availableRooms,
        occupiedRooms,
      },
      roomUtilization: Array.from(roomMap.values()).sort((a, b) => b.bookings - a.bookings),
      departmentStats: Array.from(deptMap.values()).sort((a, b) => b.bookings - a.bookings),
      upcomingMeetings: upcoming,
      historicalBookings: historical,
    });
  } catch (err) {
    console.error('Failed to load management dashboard:', err);
    return res.status(500).json({ error: 'Failed to load management overview.' });
  }
}
