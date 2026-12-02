import { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DashboardLayout } from '../layouts/DashboardLayout.tsx';
import { api, extractErrorMessage } from '../services/api.ts';
import { formatKigaliTimestamp } from '../utils/dateFormat.ts';

interface AdminDashboardResponse {
  today: string;
  stats: {
    totalEmployees: number;
    totalRooms: number;
    totalBookings: number;
    todaysMeetings: number;
    availableRooms: number;
    occupiedRooms: number;
  };
  charts: {
    mostBookedRooms: Array<{ roomName: string; bookings: number; hours: number }>;
    roomUtilization: Array<{ roomName: string; bookings: number; hours: number }>;
    bookingsByDepartment: Array<{ department: string; total: number }>;
    weeklyTrends: Array<{ date: string; bookings: number }>;
  };
  recentLogs: Array<{
    id: string;
    action: string;
    description: string;
    entityType: string;
    createdAt: string;
  }>;
}

export function AdminDashboardPage() {
  const [data, setData] = useState<AdminDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAdmin = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<AdminDashboardResponse>('/dashboard/admin');
      setData(res.data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load administrator dashboard.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAdmin();
  }, [loadAdmin]);

  return (
    <DashboardLayout onBookingCreated={loadAdmin}>
      <div className="page-header">
        <div>
          <h1 className="page-heading">Administrator Dashboard</h1>
          <p className="page-subheading">
            Organization-wide occupancy metrics, booking analytics, and system audit logs.
          </p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <section className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">Active Employees</span>
          <span className="kpi-value">{loading ? '—' : data?.stats.totalEmployees ?? 0}</span>
          <span className="kpi-note">Enabled user accounts</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Meeting Rooms</span>
          <span className="kpi-value">{loading ? '—' : data?.stats.totalRooms ?? 0}</span>
          <span className="kpi-note">Active spaces</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Total Bookings</span>
          <span className="kpi-value">{loading ? '—' : data?.stats.totalBookings ?? 0}</span>
          <span className="kpi-note">All-time reservations</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Today's Meetings</span>
          <span className="kpi-value" style={{ color: 'var(--color-blue)' }}>
            {loading ? '—' : data?.stats.todaysMeetings ?? 0}
          </span>
          <span className="kpi-note">Scheduled for today</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Available Rooms</span>
          <span className="kpi-value" style={{ color: 'var(--color-success)' }}>
            {loading ? '—' : data?.stats.availableRooms ?? 0}
          </span>
          <span className="kpi-note">Open right now</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Occupied Rooms</span>
          <span className="kpi-value" style={{ color: 'var(--color-warning)' }}>
            {loading ? '—' : data?.stats.occupiedRooms ?? 0}
          </span>
          <span className="kpi-note">Currently in use</span>
        </div>
      </section>

      <div className="charts-grid">
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Most Frequently Booked Rooms</h2>
              <p className="card-subtitle">Reservation count by meeting room</p>
            </div>
          </div>
          <div className="card-body" style={{ height: '280px' }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.charts.mostBookedRooms || []} margin={{ top: 8, right: 12, left: -12, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="roomName" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Bar dataKey="bookings" name="Bookings" fill="#2563EB" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Room Utilization (Hours)</h2>
              <p className="card-subtitle">Cumulative occupied hours per room</p>
            </div>
          </div>
          <div className="card-body" style={{ height: '280px' }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.charts.roomUtilization || []} margin={{ top: 8, right: 12, left: -12, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="roomName" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Bar dataKey="hours" name="Hours" fill="#142B4A" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Bookings by Department</h2>
              <p className="card-subtitle">Departmental meeting demand</p>
            </div>
          </div>
          <div className="card-body" style={{ height: '280px' }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.charts.bookingsByDepartment || []} margin={{ top: 8, right: 12, left: -12, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="department" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Bar dataKey="total" name="Bookings" fill="#16A34A" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Weekly Booking Trends</h2>
              <p className="card-subtitle">7-day reservation activity</p>
            </div>
          </div>
          <div className="card-body" style={{ height: '280px' }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data?.charts.weeklyTrends || []} margin={{ top: 8, right: 16, left: -12, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Line type="monotone" dataKey="bookings" name="Bookings" stroke="#2563EB" strokeWidth={2.5} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      <section className="card">
        <div className="card-header">
          <h2 className="card-title">Recent Audit Activity</h2>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Action</th>
                <th>Description</th>
                <th>Entity</th>
                <th>Timestamp</th>
              </tr>
            </thead>
            <tbody>
              {!data || data.recentLogs.length === 0 ? (
                <tr>
                  <td colSpan={4} style={{ textAlign: 'center', padding: '24px', color: 'var(--color-text-secondary)' }}>
                    No audit activity recorded yet.
                  </td>
                </tr>
              ) : (
                data.recentLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="mono" style={{ fontWeight: 600 }}>{log.action}</td>
                    <td>{log.description}</td>
                    <td>{log.entityType}</td>
                    <td className="mono">{formatKigaliTimestamp(log.createdAt)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </DashboardLayout>
  );
}
