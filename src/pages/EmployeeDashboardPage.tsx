import { useCallback, useEffect, useState } from 'react';
import { Calendar, Plus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { BookingModal } from '../components/BookingModal.tsx';
import { StatusBadge } from '../components/StatusBadge.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { DashboardLayout } from '../layouts/DashboardLayout.tsx';
import { api, extractErrorMessage } from '../services/api.ts';
import { formatDisplayDate, formatKigaliTimestamp, formatLongDate } from '../utils/dateFormat.ts';

interface EmployeeDashboardResponse {
  today: string;
  stats: {
    totalRooms: number;
    availableRooms: number;
    occupiedRooms: number;
    todaysMeetingsCount: number;
    upcomingMeetingsCount: number;
  };
  todaysMeetings: Array<{
    id: string;
    bookingReference: string;
    meetingTitle: string;
    roomName: string;
    roomLocation: string;
    organizerName: string;
    department: string;
    startTime: string;
    endTime: string;
    participantsCount: number;
    status: string;
  }>;
  myUpcoming: Array<{
    id: string;
    bookingReference: string;
    meetingTitle: string;
    roomName: string;
    meetingDate: string;
    startTime: string;
    endTime: string;
    participantsCount: number;
    status: string;
  }>;
  recentActivity: Array<{
    id: string;
    action: string;
    description: string;
    createdAt: string;
  }>;
}

export function EmployeeDashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState<EmployeeDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [bookOpen, setBookOpen] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<EmployeeDashboardResponse>('/dashboard/employee');
      setData(res.data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load dashboard metrics.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  return (
    <DashboardLayout onBookingCreated={loadDashboard}>
      <div className="page-header">
        <div>
          <h1 className="page-heading">Welcome back, {user?.fullName}</h1>
          <p className="page-subheading">
            {data ? formatLongDate(data.today) : 'Loading schedule...'} · {user?.department} · {user?.position}
          </p>
        </div>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary" onClick={() => navigate('/rooms')}>
            Browse Rooms
          </button>
          <button type="button" className="btn btn-primary" onClick={() => setBookOpen(true)}>
            <Plus size={16} />
            Book a Room
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <section className="kpi-grid" aria-label="Workspace overview metrics">
        <div className="kpi-card">
          <span className="kpi-label">Total Meeting Rooms</span>
          <div className="kpi-value-row">
            <span className="kpi-value">{loading ? '—' : data?.stats.totalRooms ?? 0}</span>
          </div>
          <span className="kpi-note">Active company rooms</span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Available Now</span>
          <div className="kpi-value-row">
            <span className="kpi-value" style={{ color: 'var(--color-success)' }}>
              {loading ? '—' : data?.stats.availableRooms ?? 0}
            </span>
          </div>
          <span className="kpi-note">Ready for immediate booking</span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Occupied Now</span>
          <div className="kpi-value-row">
            <span className="kpi-value" style={{ color: 'var(--color-warning)' }}>
              {loading ? '—' : data?.stats.occupiedRooms ?? 0}
            </span>
          </div>
          <span className="kpi-note">Meetings currently in session</span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Today's Meetings</span>
          <div className="kpi-value-row">
            <span className="kpi-value">{loading ? '—' : data?.stats.todaysMeetingsCount ?? 0}</span>
          </div>
          <span className="kpi-note">Company-wide schedule today</span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">My Upcoming</span>
          <div className="kpi-value-row">
            <span className="kpi-value" style={{ color: 'var(--color-blue)' }}>
              {loading ? '—' : data?.stats.upcomingMeetingsCount ?? 0}
            </span>
          </div>
          <span className="kpi-note">Reservations organized by you</span>
        </div>
      </section>

      <div className="split-layout">
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Today's Meeting Schedule</h2>
              <p className="card-subtitle">Active room reservations for {data ? formatDisplayDate(data.today) : 'today'}</p>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigate('/calendar')}>
              <Calendar size={14} />
              Open Calendar
            </button>
          </div>

          {loading ? (
            <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div className="skeleton-line" />
              <div className="skeleton-line" />
              <div className="skeleton-line" />
            </div>
          ) : !data || data.todaysMeetings.length === 0 ? (
            <div className="empty-state">
              <p>No meetings scheduled for today yet.</p>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setBookOpen(true)}>
                Book a Room
              </button>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Meeting Title</th>
                    <th>Room</th>
                    <th>Time</th>
                    <th>Organizer</th>
                    <th>Seats</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.todaysMeetings.map((m) => (
                    <tr key={m.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{m.meetingTitle}</div>
                        <div className="mono" style={{ fontSize: '11.5px', color: 'var(--color-text-secondary)' }}>
                          {m.bookingReference}
                        </div>
                      </td>
                      <td>{m.roomName}</td>
                      <td className="mono">{m.startTime} – {m.endTime}</td>
                      <td>{m.organizerName}</td>
                      <td className="tabular-nums">{m.participantsCount}</td>
                      <td><StatusBadge status={m.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">My Upcoming Meetings</h2>
                <p className="card-subtitle">Your next confirmed reservations</p>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigate('/my-bookings')}>
                View all
              </button>
            </div>
            <div className="card-body" style={{ padding: '0' }}>
              {!data || data.myUpcoming.length === 0 ? (
                <div className="empty-state" style={{ padding: '24px' }}>
                  <p style={{ fontSize: '13.5px' }}>You have no upcoming reservations.</p>
                </div>
              ) : (
                data.myUpcoming.map((b) => (
                  <div
                    key={b.id}
                    style={{
                      padding: '14px 20px',
                      borderBottom: '1px solid var(--color-border)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: '12px',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '14px' }}>{b.meetingTitle}</div>
                      <div className="meta-line" style={{ marginTop: '3px' }}>
                        <span>{b.roomName}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatDisplayDate(b.meetingDate)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="mono">{b.startTime}–{b.endTime}</span>
                      </div>
                    </div>
                    <StatusBadge status={b.status} />
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="card">
            <div className="card-header">
              <h2 className="card-title">Recent Activity</h2>
            </div>
            <div className="card-body" style={{ padding: '0' }}>
              {!data || data.recentActivity.length === 0 ? (
                <div className="empty-state" style={{ padding: '24px' }}>
                  <p style={{ fontSize: '13.5px' }}>No recent booking activity recorded.</p>
                </div>
              ) : (
                data.recentActivity.map((act) => (
                  <div
                    key={act.id}
                    style={{
                      padding: '12px 20px',
                      borderBottom: '1px solid var(--color-border)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '3px',
                    }}
                  >
                    <span style={{ fontSize: '13.5px', color: 'var(--color-text)' }}>{act.description}</span>
                    <span className="mono" style={{ fontSize: '11.5px', color: 'var(--color-text-secondary)' }}>
                      {formatKigaliTimestamp(act.createdAt)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>

      <BookingModal
        open={bookOpen}
        onClose={() => setBookOpen(false)}
        onSuccess={() => {
          setBookOpen(false);
          loadDashboard();
        }}
      />
    </DashboardLayout>
  );
}
