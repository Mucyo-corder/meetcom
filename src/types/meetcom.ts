export type UserRole = 'ADMINISTRATOR' | 'LEADER' | 'RECEPTIONIST';

export interface User {
  id: string;
  uid: string | null;
  fullName: string;
  username: string;
  email: string;
  department: string;
  position: string;
  role: UserRole;
  profileImage: string | null;
  isActive: boolean;
}

export interface Department {
  id: string;
  departmentName: string;
  description: string;
}

export interface MeetingRoom {
  id: string;
  roomName: string;
  description: string;
  location: string;
  capacity: number;
  facilities: string[];
  imageUrl: string | null;
  isActive: boolean;
  isOccupied?: boolean;
  isAvailable?: boolean;
  todayBookingsCount?: number;
  currentMeeting?: {
    id: string;
    meetingTitle: string;
    startTime: string;
    endTime: string;
    organizerName: string;
  } | null;
}

export type BookingStatus = 'CONFIRMED' | 'PENDING' | 'CANCELLED' | 'COMPLETED';

export interface Booking {
  id: string;
  bookingReference: string;
  meetingTitle: string;
  meetingDescription: string;
  roomId: string;
  roomName: string;
  roomLocation: string;
  roomCapacity: number;
  organizerId: string;
  organizerName: string;
  organizerEmail?: string;
  department: string;
  meetingDate: string;
  startTime: string;
  endTime: string;
  startAt: string;
  endAt: string;
  participantsCount: number;
  additionalNotes: string;
  status: BookingStatus;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  notificationType: string;
  isRead: boolean;
  bookingId: string | null;
  createdAt: string;
}

export interface WorkspaceSettings {
  companyName: string;
  timezone: string;
  workingHoursStart: string;
  workingHoursEnd: string;
  maxBookingDurationMinutes: number;
  allowBackToBackBookings: boolean;
  autoConfirmBookings: boolean;
  emailNotificationsEnabled: boolean;
}
