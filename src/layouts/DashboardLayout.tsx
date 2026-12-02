import React, { useState } from 'react';
import {
  BarChart3,
  Bell,
  Building2,
  CalendarDays,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Settings,
  ShieldCheck,
  UserCircle,
  Users,
  X,
} from 'lucide-react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { BookingModal } from '../components/BookingModal.tsx';
import { MeetcomLogo } from '../components/MeetcomLogo.tsx';
import { NotificationBell } from '../components/NotificationBell.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { getTodayKigaliDate, formatLongDate } from '../utils/dateFormat.ts';

interface DashboardLayoutProps {
  children: React.ReactNode;
  onBookingCreated?: () => void;
}

export function DashboardLayout({ children, onBookingCreated }: DashboardLayoutProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [quickBookOpen, setQuickBookOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const pageTitleMap: Record<string, string> = {
    '/dashboard': 'Dashboard',
    '/rooms': 'Meeting Rooms',
    '/calendar': 'Scheduling Calendar',
    '/my-bookings': 'My Bookings',
    '/notifications': 'Notifications',
    '/profile': 'My Profile',
    '/management': 'Executive Overview',
    '/admin': 'Admin Dashboard',
    '/admin/rooms': 'Manage Rooms',
    '/admin/employees': 'Manage Employees',
    '/admin/bookings': 'All Bookings',
    '/admin/reports': 'Analytics & Reports',
    '/admin/settings': 'Workspace Settings',
  };

  const currentTitle = pageTitleMap[location.pathname] || 'MEETCOM';

  return (
    <div className="app-shell">
      <div
        className={`sidebar-backdrop ${sidebarOpen ? 'open' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-brand" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <MeetcomLogo variant="light" showTagline />
          <button
            type="button"
            className="btn btn-ghost btn-sm mobile-menu-btn"
            style={{ background: 'transparent', borderColor: 'rgba(255,255,255,0.2)', color: '#fff' }}
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Primary navigation">
          <div>
            <div className="sidebar-section-label">Workspace</div>
            <div className="sidebar-links">
              <NavLink to="/dashboard" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`} onClick={() => setSidebarOpen(false)}>
                <LayoutDashboard size={17} />
                <span>Dashboard</span>
              </NavLink>
              <NavLink to="/rooms" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`} onClick={() => setSidebarOpen(false)}>
                <Building2 size={17} />
                <span>Meeting Rooms</span>
              </NavLink>
              <NavLink to="/calendar" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`} onClick={() => setSidebarOpen(false)}>
                <CalendarDays size={17} />
                <span>Calendar</span>
              </NavLink>
              <NavLink to="/my-bookings" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`} onClick={() => setSidebarOpen(false)}>
                <ClipboardList size={17} />
                <span>My Bookings</span>
              </NavLink>
              <NavLink to="/notifications" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`} onClick={() => setSidebarOpen(false)}>
                <Bell size={17} />
                <span>Notifications</span>
              </NavLink>
              <NavLink to="/profile" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`} onClick={() => setSidebarOpen(false)}>
                <UserCircle size={17} />
                <span>Profile</span>
              </NavLink>
            </div>
          </div>

          {(user?.role === 'LEADER' || user?.role === 'ADMINISTRATOR') && (
            <div>
              <div className="sidebar-section-label">Management</div>
              <div className="sidebar-links">
                <NavLink to="/management" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`} onClick={() => setSidebarOpen(false)}>
                  <BarChart3 size={17} />
                  <span>Management Overview</span>
                </NavLink>
              </div>
            </div>
          )}

          {user?.role === 'ADMINISTRATOR' && (
            <div>
              <div className="sidebar-section-label">Administration</div>
              <div className="sidebar-links">
                <NavLink to="/admin" end className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`} onClick={() => setSidebarOpen(false)}>
                  <ShieldCheck size={17} />
                  <span>Admin Dashboard</span>
                </NavLink>
                <NavLink to="/admin/rooms" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`} onClick={() => setSidebarOpen(false)}>
                  <Building2 size={17} />
                  <span>Manage Rooms</span>
                </NavLink>
                <NavLink to="/admin/employees" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`} onClick={() => setSidebarOpen(false)}>
                  <Users size={17} />
                  <span>Manage Employees</span>
                </NavLink>
                <NavLink to="/admin/bookings" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`} onClick={() => setSidebarOpen(false)}>
                  <ClipboardList size={17} />
                  <span>All Bookings</span>
                </NavLink>
                <NavLink to="/admin/reports" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`} onClick={() => setSidebarOpen(false)}>
                  <BarChart3 size={17} />
                  <span>Reports & Analytics</span>
                </NavLink>
                <NavLink to="/admin/settings" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`} onClick={() => setSidebarOpen(false)}>
                  <Settings size={17} />
                  <span>Settings</span>
                </NavLink>
              </div>
            </div>
          )}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user-meta">
            <div className="sidebar-user-name">{user?.fullName}</div>
            <div className="sidebar-user-role">
              {user?.role} · {user?.department}
            </div>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ color: 'rgba(255,255,255,0.8)', padding: '6px' }}
            onClick={handleLogout}
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut size={17} />
          </button>
        </div>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={20} />
            </button>
            <span className="topbar-title">{currentTitle}</span>
            <span className="topbar-meta" aria-hidden="true">·</span>
            <span className="topbar-meta">{formatLongDate(getTodayKigaliDate())} (Africa/Kigali)</span>
          </div>

          <div className="topbar-actions">
            <NotificationBell />
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setQuickBookOpen(true)}
            >
              <Plus size={16} />
              <span>Book a Room</span>
            </button>
          </div>
        </header>

        <main className="page-content">{children}</main>
      </div>

      <BookingModal
        open={quickBookOpen}
        onClose={() => setQuickBookOpen(false)}
        onSuccess={() => {
          setQuickBookOpen(false);
          if (onBookingCreated) {
            onBookingCreated();
          } else {
            navigate('/my-bookings');
          }
        }}
      />
    </div>
  );
}
