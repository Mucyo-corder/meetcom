import { relations } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

export const departments = pgTable('departments', {
  id: uuid('id').defaultRandom().primaryKey(),
  departmentName: text('department_name').notNull().unique(),
  description: text('description').default('').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const users = pgTable(
  'users',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    uid: text('uid').unique(),
    fullName: text('full_name').notNull(),
    username: text('username').notNull().unique(),
    email: text('email').notNull().unique(),
    passwordHash: text('password_hash'),
    department: text('department').notNull().default('General'),
    position: text('position').notNull().default('Team Member'),
    role: text('role').notNull().default('RECEPTIONIST'), // ADMINISTRATOR | LEADER | RECEPTIONIST
    profileImage: text('profile_image'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_users_role').on(table.role),
    index('idx_users_department').on(table.department),
  ]
);

export const meetingRooms = pgTable(
  'meeting_rooms',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    roomName: text('room_name').notNull().unique(),
    description: text('description').notNull().default(''),
    location: text('location').notNull(),
    capacity: integer('capacity').notNull(),
    facilities: jsonb('facilities').$type<string[]>().notNull().default([]),
    imageUrl: text('image_url'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_rooms_active').on(table.isActive),
    index('idx_rooms_capacity').on(table.capacity),
  ]
);

export const bookings = pgTable(
  'bookings',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    bookingReference: text('booking_reference').notNull().unique(),
    meetingTitle: text('meeting_title').notNull(),
    meetingDescription: text('meeting_description').default('').notNull(),
    roomId: uuid('room_id')
      .notNull()
      .references(() => meetingRooms.id, { onDelete: 'restrict' }),
    organizerId: uuid('organizer_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    department: text('department').notNull(),
    meetingDate: text('meeting_date').notNull(), // YYYY-MM-DD in Africa/Kigali
    startTime: text('start_time').notNull(), // HH:MM in Africa/Kigali
    endTime: text('end_time').notNull(), // HH:MM in Africa/Kigali
    startAt: timestamp('start_at', { withTimezone: true }).notNull(),
    endAt: timestamp('end_at', { withTimezone: true }).notNull(),
    participantsCount: integer('participants_count').notNull(),
    additionalNotes: text('additional_notes').default('').notNull(),
    status: text('status').notNull().default('CONFIRMED'), // CONFIRMED | PENDING | CANCELLED | COMPLETED
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_bookings_room_date').on(table.roomId, table.meetingDate),
    index('idx_bookings_organizer').on(table.organizerId),
    index('idx_bookings_status').on(table.status),
    index('idx_bookings_start_at').on(table.startAt),
  ]
);

export const notifications = pgTable(
  'notifications',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    message: text('message').notNull(),
    notificationType: text('notification_type').notNull(),
    isRead: boolean('is_read').notNull().default(false),
    bookingId: uuid('booking_id').references(() => bookings.id, { onDelete: 'set null' }),
    scheduledFor: timestamp('scheduled_for', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_notifications_user_read').on(table.userId, table.isRead),
  ]
);

export const activityLogs = pgTable(
  'activity_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    action: text('action').notNull(),
    description: text('description').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_activity_created').on(table.createdAt),
  ]
);

export const systemSettings = pgTable('system_settings', {
  key: text('key').primaryKey(),
  value: jsonb('value').$type<Record<string, unknown>>().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  bookings: many(bookings),
  notifications: many(notifications),
  activityLogs: many(activityLogs),
}));

export const meetingRoomsRelations = relations(meetingRooms, ({ many }) => ({
  bookings: many(bookings),
}));

export const bookingsRelations = relations(bookings, ({ one, many }) => ({
  room: one(meetingRooms, {
    fields: [bookings.roomId],
    references: [meetingRooms.id],
  }),
  organizer: one(users, {
    fields: [bookings.organizerId],
    references: [users.id],
  }),
  notifications: many(notifications),
}));

export const notificationsRelations = relations(notifications, ({ one }) => ({
  user: one(users, {
    fields: [notifications.userId],
    references: [users.id],
  }),
  booking: one(bookings, {
    fields: [notifications.bookingId],
    references: [bookings.id],
  }),
}));
