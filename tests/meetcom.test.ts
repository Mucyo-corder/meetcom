import assert from 'node:assert/strict';
import test from 'node:test';
import http from 'node:http';
import dotenv from 'dotenv';
import { createApiApp } from '../src/server/app.ts';
import { pool } from '../src/db/index.ts';
import { addDaysToDateString, getKigaliTodayDate } from '../src/server/utils/timezone.ts';

dotenv.config();

let server: http.Server;
let baseUrl = '';

async function requestJson(
  path: string,
  options: { method?: string; token?: string; body?: unknown } = {}
) {
  const res = await fetch(`${baseUrl}${path}`, {
    method: options.method || 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

test.before(async () => {
  const app = createApiApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        baseUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });
});

test.after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await pool.end();
});

test('MEETCOM end-to-end authentication, RBAC, booking conflict prevention & notifications', async () => {
  // 0. Health Check
  const health = await requestJson('/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.data.database, 'connected');

  // 1. Employee, Admin & Management Login
  const empLogin = await requestJson('/api/auth/login', {
    method: 'POST',
    body: { identifier: 'grace.uwase@meetcom.rw', password: 'Employee@2026!' },
  });
  assert.equal(empLogin.status, 200);
  assert.ok(empLogin.data.token);
  const empToken = empLogin.data.token as string;

  const emp2Login = await requestJson('/api/auth/login', {
    method: 'POST',
    body: { identifier: 'jp.mugisha@meetcom.rw', password: 'Employee@2026!' },
  });
  assert.equal(emp2Login.status, 200);
  const emp2Token = emp2Login.data.token as string;

  const adminLogin = await requestJson('/api/auth/login', {
    method: 'POST',
    body: { identifier: 'admin@meetcom.rw', password: 'Admin@2026!' },
  });
  assert.equal(adminLogin.status, 200);
  const adminToken = adminLogin.data.token as string;

  // 2. Employee cannot access administrator endpoints
  const forbiddenAdmin = await requestJson('/api/dashboard/admin', { token: empToken });
  assert.equal(forbiddenAdmin.status, 403);

  const forbiddenUsers = await requestJson('/api/users', { token: empToken });
  assert.equal(forbiddenUsers.status, 403);

  // 3. Administrator can create a room (and clean up or deactivate after)
  const uniqueRoomName = `Test Suite Room ${Date.now()}`;
  const createRoom = await requestJson('/api/rooms', {
    method: 'POST',
    token: adminToken,
    body: {
      roomName: uniqueRoomName,
      location: 'Floor 4, Test Wing',
      capacity: 8,
      facilities: ['4K Display', 'Whiteboard'],
    },
  });
  assert.equal(createRoom.status, 201);
  const roomId = createRoom.data.room.id as string;

  // 4. Employee can view available rooms
  const roomsRes = await requestJson('/api/rooms', { token: empToken });
  assert.equal(roomsRes.status, 200);
  assert.ok(roomsRes.data.rooms.some((r: { id: string }) => r.id === roomId));

  const futureDate = addDaysToDateString(getKigaliTodayDate(), 5);

  // 10. Participants cannot exceed room capacity
  const overCap = await requestJson('/api/bookings', {
    method: 'POST',
    token: empToken,
    body: {
      meetingTitle: 'Over Capacity Check',
      roomId,
      department: 'Engineering',
      meetingDate: futureDate,
      startTime: '10:00',
      endTime: '11:00',
      participantsCount: 12,
    },
  });
  assert.equal(overCap.status, 400);

  // 5. Employee can create a valid booking (10:00 - 11:00)
  const firstBooking = await requestJson('/api/bookings', {
    method: 'POST',
    token: empToken,
    body: {
      meetingTitle: 'Architecture Planning',
      roomId,
      department: 'Engineering',
      meetingDate: futureDate,
      startTime: '10:00',
      endTime: '11:00',
      participantsCount: 6,
    },
  });
  assert.equal(firstBooking.status, 201);
  const bookingId = firstBooking.data.booking.id as string;

  // 6. Overlapping booking (10:30 - 11:30) must be rejected
  const overlapBooking = await requestJson('/api/bookings', {
    method: 'POST',
    token: emp2Token,
    body: {
      meetingTitle: 'Conflicting Sync',
      roomId,
      department: 'Finance',
      meetingDate: futureDate,
      startTime: '10:30',
      endTime: '11:30',
      participantsCount: 4,
    },
  });
  assert.equal(overlapBooking.status, 409);

  // 7. Concurrent parallel overlapping bookings must allow at most ONE success
  const [c1, c2] = await Promise.all([
    requestJson('/api/bookings', {
      method: 'POST',
      token: empToken,
      body: {
        meetingTitle: 'Concurrent A',
        roomId,
        department: 'Engineering',
        meetingDate: futureDate,
        startTime: '13:00',
        endTime: '14:00',
        participantsCount: 4,
      },
    }),
    requestJson('/api/bookings', {
      method: 'POST',
      token: emp2Token,
      body: {
        meetingTitle: 'Concurrent B',
        roomId,
        department: 'Finance',
        meetingDate: futureDate,
        startTime: '13:00',
        endTime: '14:00',
        participantsCount: 4,
      },
    }),
  ]);
  const statuses = [c1.status, c2.status].sort();
  assert.deepEqual(statuses, [201, 409]);

  // 8. Back-to-back booking (11:00 - 12:00) must be allowed
  const backToBack = await requestJson('/api/bookings', {
    method: 'POST',
    token: emp2Token,
    body: {
      meetingTitle: 'Back-to-Back Finance Sync',
      roomId,
      department: 'Finance',
      meetingDate: futureDate,
      startTime: '11:00',
      endTime: '12:00',
      participantsCount: 5,
    },
  });
  assert.equal(backToBack.status, 201);

  // 11. Employee 2 cannot modify or cancel Employee 1's booking
  const unauthorizedEdit = await requestJson(`/api/bookings/${bookingId}`, {
    method: 'PUT',
    token: emp2Token,
    body: { meetingTitle: 'Hijacked Title' },
  });
  assert.equal(unauthorizedEdit.status, 403);

  // 9. Cancelling booking releases the room slot
  const cancelRes = await requestJson(`/api/bookings/${bookingId}/cancel`, {
    method: 'PATCH',
    token: empToken,
  });
  assert.equal(cancelRes.status, 200);

  const rebookReleased = await requestJson('/api/bookings', {
    method: 'POST',
    token: emp2Token,
    body: {
      meetingTitle: 'Rebooked Released Slot',
      roomId,
      department: 'Finance',
      meetingDate: futureDate,
      startTime: '10:00',
      endTime: '11:00',
      participantsCount: 4,
    },
  });
  assert.equal(rebookReleased.status, 201);

  // 12 & 13. Dashboard statistics & calendar query reflect real records
  const empDash = await requestJson('/api/dashboard/employee', { token: empToken });
  assert.equal(empDash.status, 200);
  assert.ok(empDash.data.stats.totalRooms >= 5);

  const calRes = await requestJson(`/api/bookings?date=${futureDate}&roomId=${roomId}`, {
    token: empToken,
  });
  assert.equal(calRes.status, 200);
  assert.ok(calRes.data.bookings.length >= 2);

  // 14. Notifications are generated for booking and cancellation
  const notifRes = await requestJson('/api/notifications', { token: empToken });
  assert.equal(notifRes.status, 200);
  assert.ok(notifRes.data.notifications.some((n: { notificationType: string }) => n.notificationType === 'BOOKING_CANCELLED'));

  // Cleanup test room by deactivating
  await requestJson(`/api/rooms/${roomId}`, { method: 'DELETE', token: adminToken });
});
