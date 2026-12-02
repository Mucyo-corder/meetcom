import bcrypt from 'bcryptjs';
import { count, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  activityLogs,
  bookings,
  departments,
  meetingRooms,
  notifications,
  systemSettings,
  users,
} from './schema.ts';
import {
  addDaysToDateString,
  generateBookingReference,
  getKigaliTodayDate,
  kigaliDateTimeToDate,
} from '../server/utils/timezone.ts';

let seedPromise: Promise<void> | null = null;

export async function ensureDatabaseSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runIdempotentSeed().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

async function runIdempotentSeed(): Promise<void> {
  const [{ value: roomCount }] = await db.select({ value: count() }).from(meetingRooms);
  if (Number(roomCount) > 0) {
    return;
  }

  // 1. Seed Departments
  const departmentSeeds = [
    { departmentName: 'Engineering', description: 'Software architecture, platform, and product engineering' },
    { departmentName: 'Operations', description: 'Workplace logistics, delivery, and client operations' },
    { departmentName: 'Finance', description: 'Financial planning, procurement, and corporate accounting' },
    { departmentName: 'Human Resources', description: 'People operations, talent acquisition, and training' },
    { departmentName: 'Executive', description: 'Executive leadership and corporate strategy' },
    { departmentName: 'Sales & Marketing', description: 'Enterprise partnerships, brand, and commercial growth' },
  ];

  await db.insert(departments).values(departmentSeeds).onConflictDoNothing();

  // 2. Seed Default System Settings
  await db
    .insert(systemSettings)
    .values({
      key: 'workspace_config',
      value: {
        companyName: 'MEETCOM Enterprise',
        timezone: 'Africa/Kigali',
        workingHoursStart: '07:00',
        workingHoursEnd: '20:00',
        maxBookingDurationMinutes: 480,
        allowBackToBackBookings: true,
        autoConfirmBookings: true,
        emailNotificationsEnabled: false,
      },
    })
    .onConflictDoNothing();

  // 3. Seed Sample Meeting Rooms
  const roomSeeds = [
    {
      roomName: 'Board Room',
      description: 'Flagship boardroom designed for executive committee meetings, board reviews, and confidential briefings.',
      location: 'Floor 5, Executive Suite',
      capacity: 16,
      facilities: ['4K Display', 'Conference Audio', 'Video Conferencing', 'Catering Ready', 'Privacy Glass'],
      imageUrl: '/src/assets/images/room_executive_boardroom_1795770792194.jpg',
      isActive: true,
    },
    {
      roomName: 'VIP Room',
      description: 'Acoustically treated collaboration suite ideal for sprint ceremonies, architecture reviews, and vendor briefings.',
      location: 'Floor 2, West Wing',
      capacity: 10,
      facilities: ['Dual Displays', 'Video Conferencing', 'Acoustic Panels', 'High-Speed Wi-Fi'],
      imageUrl: '/src/assets/images/room_conference_b_1795770792087.jpg',
      isActive: true,
    },
    {
      roomName: 'Training Room',
      description: 'Flexible workshop space with modular desks, projection system, and full-wall glass whiteboard.',
      location: 'Floor 1, Learning Center',
      capacity: 24,
      facilities: ['Projector', 'Whiteboard Wall', 'Modular Desks', 'Microphones', 'High-Speed Wi-Fi'],
      imageUrl: '/src/assets/images/room_training_room_1795770793008.jpg',
      isActive: true,
    },
  ];

  await db.insert(meetingRooms).values(roomSeeds).onConflictDoNothing();
  const insertedRooms = await db.select().from(meetingRooms);
  const roomByName = new Map(insertedRooms.map((r) => [r.roomName, r]));

  // 4. Seed Initial Corporate Users (bcrypt hashed)
  const adminHash = await bcrypt.hash('Admin@2026!', 10);
  const mgmtHash = await bcrypt.hash('Manager@2026!', 10);
  const empHash = await bcrypt.hash('Employee@2026!', 10);

  const userSeeds = [
    {
      fullName: 'Claire Niyonsaba',
      username: 'claire.admin',
      email: 'admin@meetcom.rw',
      passwordHash: adminHash,
      department: 'Operations',
      position: 'Workplace Administrator',
      role: 'ADMINISTRATOR',
      isActive: true,
    },
    {
      fullName: 'David Habimana',
      username: 'david.mgmt',
      email: 'management@meetcom.rw',
      passwordHash: mgmtHash,
      department: 'Executive',
      position: 'VP of Operations',
      role: 'LEADER',
      isActive: true,
    },
    {
      fullName: 'Grace Uwase',
      username: 'grace.uwase',
      email: 'grace.uwase@meetcom.rw',
      passwordHash: empHash,
      department: 'Engineering',
      position: 'Senior Product Engineer',
      role: 'RECEPTIONIST',
      isActive: true,
    },
    {
      fullName: 'Jean-Paul Mugisha',
      username: 'jp.mugisha',
      email: 'jp.mugisha@meetcom.rw',
      passwordHash: empHash,
      department: 'Finance',
      position: 'Financial Controller',
      role: 'RECEPTIONIST',
      isActive: true,
    },
  ];

  await db.insert(users).values(userSeeds).onConflictDoNothing();
  const insertedUsers = await db.select().from(users);
  const userByUsername = new Map(insertedUsers.map((u) => [u.username, u]));

  const grace = userByUsername.get('grace.uwase') || insertedUsers[0];
  const jeanPaul = userByUsername.get('jp.mugisha') || insertedUsers[0];
  const david = userByUsername.get('david.mgmt') || insertedUsers[0];
  const claire = userByUsername.get('claire.admin') || insertedUsers[0];

  const today = getKigaliTodayDate();
  const tomorrow = addDaysToDateString(today, 1);
  const dayAfter = addDaysToDateString(today, 2);
  const yesterday = addDaysToDateString(today, -1);
  const twoDaysAgo = addDaysToDateString(today, -2);

  const boardRoom = roomByName.get('Board Room');
  const vipRoom = roomByName.get('VIP Room');
  const training = roomByName.get('Training Room');

  if (!boardRoom || !vipRoom || !training || !grace || !jeanPaul || !david || !claire) {
    return;
  }

  const bookingSeeds = [
    {
      bookingReference: generateBookingReference(yesterday, 'SEED01'),
      meetingTitle: 'Q4 Infrastructure Roadmap Review',
      meetingDescription: 'Quarterly capacity planning and cloud reliability targets across teams.',
      roomId: boardRoom.id,
      organizerId: grace.id,
      department: 'Engineering',
      meetingDate: yesterday,
      startTime: '09:00',
      endTime: '10:30',
      startAt: kigaliDateTimeToDate(yesterday, '09:00'),
      endAt: kigaliDateTimeToDate(yesterday, '10:30'),
      participantsCount: 10,
      additionalNotes: 'Slide deck projected on main 4K display.',
      status: 'COMPLETED',
    },
    {
      bookingReference: generateBookingReference(twoDaysAgo, 'SEED02'),
      meetingTitle: 'Annual Budget Alignment',
      meetingDescription: 'Departmental capital expenditure review for upcoming fiscal cycle.',
      roomId: boardRoom.id,
      organizerId: jeanPaul.id,
      department: 'Finance',
      meetingDate: twoDaysAgo,
      startTime: '14:00',
      endTime: '16:00',
      startAt: kigaliDateTimeToDate(twoDaysAgo, '14:00'),
      endAt: kigaliDateTimeToDate(twoDaysAgo, '16:00'),
      participantsCount: 12,
      additionalNotes: 'Executive financial binders prepared.',
      status: 'COMPLETED',
    },
    {
      bookingReference: generateBookingReference(today, 'SEED03'),
      meetingTitle: 'Platform Architecture Sync',
      meetingDescription: 'API versioning strategy and mobile client contract alignment.',
      roomId: vipRoom.id,
      organizerId: grace.id,
      department: 'Engineering',
      meetingDate: today,
      startTime: '09:00',
      endTime: '10:30',
      startAt: kigaliDateTimeToDate(today, '09:00'),
      endAt: kigaliDateTimeToDate(today, '10:30'),
      participantsCount: 8,
      additionalNotes: 'Hybrid link shared with remote leads.',
      status: 'CONFIRMED',
    },
    {
      bookingReference: generateBookingReference(today, 'SEED04'),
      meetingTitle: 'Client Onboarding Workshop',
      meetingDescription: 'Enterprise client launch readiness and SLA walkthrough.',
      roomId: vipRoom.id,
      organizerId: david.id,
      department: 'Operations',
      meetingDate: today,
      startTime: '11:00',
      endTime: '12:30',
      startAt: kigaliDateTimeToDate(today, '11:00'),
      endAt: kigaliDateTimeToDate(today, '12:30'),
      participantsCount: 7,
      additionalNotes: 'Dual displays configured for live walkthrough.',
      status: 'CONFIRMED',
    },
    {
      bookingReference: generateBookingReference(today, 'SEED05'),
      meetingTitle: 'Quarterly Compliance Briefing',
      meetingDescription: 'Audit readiness checklist with finance and operations leads.',
      roomId: boardRoom.id,
      organizerId: jeanPaul.id,
      department: 'Finance',
      meetingDate: today,
      startTime: '14:00',
      endTime: '15:30',
      startAt: kigaliDateTimeToDate(today, '14:00'),
      endAt: kigaliDateTimeToDate(today, '15:30'),
      participantsCount: 11,
      additionalNotes: 'Confidential briefing.',
      status: 'CONFIRMED',
    },
    {
      bookingReference: generateBookingReference(tomorrow, 'SEED06'),
      meetingTitle: 'New Hire Security & Systems Orientation',
      meetingDescription: 'Hands-on training session for incoming engineering and ops staff.',
      roomId: training.id,
      organizerId: claire.id,
      department: 'Human Resources',
      meetingDate: tomorrow,
      startTime: '09:30',
      endTime: '12:00',
      startAt: kigaliDateTimeToDate(tomorrow, '09:30'),
      endAt: kigaliDateTimeToDate(tomorrow, '12:00'),
      participantsCount: 18,
      additionalNotes: 'Projector and wireless microphones reserved.',
      status: 'CONFIRMED',
    },
    {
      bookingReference: generateBookingReference(tomorrow, 'SEED07'),
      meetingTitle: 'Product Design Critique',
      meetingDescription: 'UX iteration review for Q1 enterprise release.',
      roomId: vipRoom.id,
      organizerId: grace.id,
      department: 'Engineering',
      meetingDate: tomorrow,
      startTime: '15:00',
      endTime: '16:00',
      startAt: kigaliDateTimeToDate(tomorrow, '15:00'),
      endAt: kigaliDateTimeToDate(tomorrow, '16:00'),
      participantsCount: 5,
      additionalNotes: 'Wall monitor HDMI adapter required.',
      status: 'CONFIRMED',
    },
    {
      bookingReference: generateBookingReference(dayAfter, 'SEED08'),
      meetingTitle: 'Commercial Partnership Forecast',
      meetingDescription: 'Enterprise sales pipeline review and Q1 target calibration.',
      roomId: boardRoom.id,
      organizerId: david.id,
      department: 'Sales & Marketing',
      meetingDate: dayAfter,
      startTime: '10:00',
      endTime: '11:30',
      startAt: kigaliDateTimeToDate(dayAfter, '10:00'),
      endAt: kigaliDateTimeToDate(dayAfter, '11:30'),
      participantsCount: 9,
      additionalNotes: '',
      status: 'CONFIRMED',
    },
  ];

  for (const seed of bookingSeeds) {
    try {
      const [created] = await db.insert(bookings).values(seed).onConflictDoNothing().returning();
      if (created && created.status === 'CONFIRMED') {
        await db.insert(notifications).values({
          userId: created.organizerId,
          title: 'Booking Confirmed',
          message: `${created.meetingTitle} (${created.bookingReference}) is scheduled for ${created.meetingDate} from ${created.startTime} to ${created.endTime}.`,
          notificationType: 'BOOKING_CONFIRMED',
          bookingId: created.id,
          isRead: false,
        });
      }
    } catch {
      // Ignore duplicate or constraint errors during idempotent seed
    }
  }

  await db.insert(activityLogs).values([
    {
      userId: claire.id,
      action: 'SYSTEM_INITIALIZED',
      description: 'MEETCOM workspace rooms, departments, and initial schedule seeded.',
      entityType: 'system',
      entityId: 'workspace_config',
    },
    {
      userId: grace.id,
      action: 'BOOKING_CREATED',
      description: 'Reserved VIP Room for Platform Architecture Sync.',
      entityType: 'booking',
      entityId: vipRoom.id,
    },
  ]);
}

// Allow direct execution via `npx tsx src/db/seed.ts`
const isDirectRun = process.argv[1]?.endsWith('seed.ts');
if (isDirectRun) {
  ensureDatabaseSeeded()
    .then(() => {
      console.log('MEETCOM database seeded successfully.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('Failed to seed MEETCOM database:', err);
      process.exit(1);
    });
}
