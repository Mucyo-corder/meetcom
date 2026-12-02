import { Router } from 'express';
import { pool } from '../../db/index.ts';
import {
  getCurrentUser,
  loginWithCredentials,
  loginWithFirebase,
  requestPasswordReset,
  updateOwnProfile,
} from '../controllers/authController.ts';
import {
  cancelBookingHandler,
  checkRoomAvailabilityHandler,
  createBookingHandler,
  getBookingById,
  listBookings,
  updateBookingHandler,
} from '../controllers/bookingController.ts';
import {
  getAdminDashboard,
  getEmployeeDashboard,
  getManagementDashboard,
} from '../controllers/dashboardController.ts';
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../controllers/notificationController.ts';
import {
  getBookingTrendsReport,
  getDepartmentBookingsReport,
  getRoomUtilizationReport,
} from '../controllers/reportController.ts';
import {
  createRoom,
  deleteRoom,
  getRoomById,
  listRooms,
  updateRoom,
} from '../controllers/roomController.ts';
import { getSystemSettings, updateSystemSettings } from '../controllers/settingsController.ts';
import {
  createDepartment,
  createUser,
  deleteUser,
  getUserById,
  listDepartments,
  listUsers,
  updateUser,
} from '../controllers/userController.ts';
import { requireAuth, requireRole } from '../middleware/authMiddleware.ts';
import { authRateLimiter } from '../middleware/rateLimiter.ts';

const router = Router();

// Health check
router.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    return res.json({
      status: 'ok',
      service: 'MEETCOM API',
      database: 'connected',
      timezone: 'Africa/Kigali',
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error('Database health check failed:', err);
    return res.status(503).json({
      status: 'error',
      service: 'MEETCOM API',
      database: 'disconnected',
      timestamp: new Date().toISOString(),
    });
  }
});

// Authentication routes
router.post('/auth/login', authRateLimiter, loginWithCredentials);
router.post('/auth/firebase', authRateLimiter, loginWithFirebase);
router.post('/auth/password-reset-request', authRateLimiter, requestPasswordReset);
router.get('/auth/me', requireAuth, getCurrentUser);
router.put('/auth/profile', requireAuth, updateOwnProfile);

// Departments
router.get('/departments', requireAuth, listDepartments);
router.post('/departments', requireAuth, requireRole('ADMINISTRATOR'), createDepartment);

// Users (Administrator managed, self-profile read permitted)
router.get('/users', requireAuth, requireRole('ADMINISTRATOR'), listUsers);
router.get('/users/:id', requireAuth, getUserById);
router.post('/users', requireAuth, requireRole('ADMINISTRATOR'), createUser);
router.put('/users/:id', requireAuth, requireRole('ADMINISTRATOR'), updateUser);
router.delete('/users/:id', requireAuth, requireRole('ADMINISTRATOR'), deleteUser);

// Meeting Rooms
router.get('/rooms', requireAuth, listRooms);
router.get('/rooms/:id', requireAuth, getRoomById);
router.post('/rooms', requireAuth, requireRole('ADMINISTRATOR'), createRoom);
router.put('/rooms/:id', requireAuth, requireRole('ADMINISTRATOR'), updateRoom);
router.delete('/rooms/:id', requireAuth, requireRole('ADMINISTRATOR'), deleteRoom);

// Bookings & Availability (note: /bookings/availability must come before /bookings/:id)
router.get('/bookings/availability', requireAuth, checkRoomAvailabilityHandler);
router.get('/bookings', requireAuth, listBookings);
router.get('/bookings/:id', requireAuth, getBookingById);
router.post('/bookings', requireAuth, createBookingHandler);
router.put('/bookings/:id', requireAuth, updateBookingHandler);
router.patch('/bookings/:id/cancel', requireAuth, cancelBookingHandler);

// Dashboards
router.get('/dashboard/employee', requireAuth, getEmployeeDashboard);
router.get('/dashboard/admin', requireAuth, requireRole('ADMINISTRATOR'), getAdminDashboard);
router.get(
  '/dashboard/management',
  requireAuth,
  requireRole('LEADER', 'ADMINISTRATOR'),
  getManagementDashboard
);

// Notifications
router.get('/notifications', requireAuth, listNotifications);
router.patch('/notifications/read-all', requireAuth, markAllNotificationsRead);
router.patch('/notifications/:id/read', requireAuth, markNotificationRead);

// Reports
router.get(
  '/reports/room-utilization',
  requireAuth,
  requireRole('ADMINISTRATOR', 'LEADER'),
  getRoomUtilizationReport
);
router.get(
  '/reports/department-bookings',
  requireAuth,
  requireRole('ADMINISTRATOR', 'LEADER'),
  getDepartmentBookingsReport
);
router.get(
  '/reports/booking-trends',
  requireAuth,
  requireRole('ADMINISTRATOR', 'LEADER'),
  getBookingTrendsReport
);

// System Settings
router.get('/settings', requireAuth, getSystemSettings);
router.put('/settings', requireAuth, requireRole('ADMINISTRATOR'), updateSystemSettings);

export default router;
