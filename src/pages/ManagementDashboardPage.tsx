import { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { StatusBadge } from '../components/StatusBadge.tsx';
import { DashboardLayout } from '../layouts/DashboardLayout.tsx';
import { api, extractErrorMessage } from '../services/api.ts';
import { Department, MeetingRoom } from '../types/meetcom.ts';
import { formatDisplayDate } from '../utils/dateFormat.ts';

interface ManagementOverviewResponse {
  summary: {
    totalFilteredBookings: number;
    activeBookingsCount: number;
    cancelledCount: number;
    totalRooms: number;
    availableRooms: number;
    occupiedRooms: number;
  };
  roomUtilization: Array<{ roomName: string; bookings: number; hours: number }>;
  departmentStats: Array<{ department: string; bookings: number; participants: number }>;
  upcomingMeetings: Array<{
    id: string;
    bookingReference: string;
    meetingTitle: string;
    roomName: string;
    organizerName: string;
    department: string;
    meetingDate: string;
    startTime: string;
    endTime: string;
    participantsCount: number;
    status: string;
  }>;
  historicalBookings: Array<{
    id: string;
    bookingReference: string;
    meetingTitle: string;
    roomName: string;
    organizerName: string;
    department: string;
    meetingDate: string;
    startTime: string;
    endTime: string;
    status: string;
  }>;
}

export function ManagementDashboardPage() {
  const [data, setData] = useState<ManagementOverviewResponse | null>(null);
  const [rooms, setRooms] = useState<MeetingRoom[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [department, setDepartment] = useState('ALL');
  const [roomId, setRoomId] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api.get('/rooms'), api.get('/departments')])
      .then(([rRes, dRes]) => {
        setRooms(rRes.data.rooms || []);
        setDepartments(dRes.data.departments || []);
      })
      .catch(() => {});
  }, []);

  const loadManagementData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<ManagementOverviewResponse>('/dashboard/management', {
        params: {
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          department,
          roomId,
        },
      });
      setData(res.data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load management analytics.'));
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, department, roomId]);

  useEffect(() => {
    loadManagementData();
  }, [loadManagementData]);

  return (
    <DashboardLayout>
      <div className="page-header">
        <div>
          <h1 className="page-heading">Management Overview</h1>
          <p className="page-subheading">
            Read-only executive visibility into workspace utilization, departmental demand, and meeting schedules.
          </p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <section className="card">
        <div className="card-body">
          <div className="filter-row">
            <div className="form-field" style={{ minWidth: '155px' }}>
              <label className="form-label" htmlFor="mgmt-start">From Date</label>
              <input
                id="mgmt-start"
                type="date"
                className="form-input"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>

            <div className="form-field" style={{ minWidth: '155px' }}>
              <label className="form-label" htmlFor="mgmt-end">To Date</label>
              <input
                id="mgmt-end"
                type="date"
                className="form-input"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>

            <div className="form-field" style={{ minWidth: '175px' }}>
              <label className="form-label" htmlFor="mgmt-dept">Department</label>
              <select
                id="mgmt-dept"
                className="form-select"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
              >
                <option value="ALL">All Departments</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.departmentName}>
                    {d.departmentName}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field" style={{ minWidth: '185px' }}>
              <label className="form-label" htmlFor="mgmt-room">Room</label>
              <select
                id="mgmt-room"
                className="form-select"
                value={roomId}
                onChange={(e) => setRoomId(e.target.value)}
              >
                <option value="ALL">All Rooms</option>
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.roomName}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ alignSelf: 'flex-end' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setStartDate('');
                  setEndDate('');
                  setDepartment('ALL');
                  setRoomId('ALL');
                }}
              >
                Reset
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">Active / Completed Bookings</span>
          <span className="kpi-value">{loading ? '—' : data?.summary.activeBookingsCount ?? 0}</span>
          <span className="kpi-note">Within selected filters</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Cancelled Reservations</span>
          <span className="kpi-value" style={{ color: 'var(--color-danger)' }}>
            {loading ? '—' : data?.summary.cancelledCount ?? 0}
          </span>
          <span className="kpi-note">Released room slots</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Available Rooms Now</span>
          <span className="kpi-value" style={{ color: 'var(--color-success)' }}>
            {loading ? '—' : data?.summary.availableRooms ?? 0}
          </span>
          <span className="kpi-note">Out of {data?.summary.totalRooms ?? 0} active rooms</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Occupied Rooms Now</span>
          <span className="kpi-value" style={{ color: 'var(--color-warning)' }}>
            {loading ? '—' : data?.summary.occupiedRooms ?? 0}
          </span>
          <span className="kpi-note">Currently in session</span>
        </div>
      </section>

      <div className="charts-grid">
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Room Utilization (Booked Hours)</h2>
              <p className="card-subtitle">Total scheduled hours per meeting room</p>
            </div>
          </div>
          <div className="card-body" style={{ height: '290px' }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.roomUtilization || []} margin={{ top: 8, right: 12, left: -12, bottom: 16 }}>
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
              <h2 className="card-title">Department Booking Volume</h2>
              <p className="card-subtitle">Reservations across company departments</p>
            </div>
          </div>
          <div className="card-body" style={{ height: '290px' }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.departmentStats || []} margin={{ top: 8, right: 12, left: -12, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="department" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Bar dataKey="bookings" name="Bookings" fill="#2563EB" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      <section className="card">
        <div className="card-header">
          <h2 className="card-title">Upcoming Company Meetings</h2>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Reference</th>
                <th>Meeting</th>
                <th>Room</th>
                <th>Department</th>
                <th>Organizer</th>
                <th>Date</th>
                <th>Time</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {!data || data.upcomingMeetings.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', color: 'var(--color-text-secondary)', padding: '24px' }}>
                    No upcoming meetings match these filters.
                  </td>
                </tr>
              ) : (
                data.upcomingMeetings.map((b) => (
                  <tr key={b.id}>
                    <td className="mono">{b.bookingReference}</td>
                    <td style={{ fontWeight: 600 }}>{b.meetingTitle}</td>
                    <td>{b.roomName}</td>
                    <td>{b.department}</td>
                    <td>{b.organizerName}</td>
                    <td className="tabular-nums">{formatDisplayDate(b.meetingDate)}</td>
                    <td className="mono">{b.startTime}–{b.endTime}</td>
                    <td><StatusBadge status={b.status} /></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <div className="card-header">
          <h2 className="card-title">Historical Booking Reports</h2>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Reference</th>
                <th>Meeting</th>
                <th>Room</th>
                <th>Department</th>
                <th>Organizer</th>
                <th>Date</th>
                <th>Time</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {!data || data.historicalBookings.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', color: 'var(--color-text-secondary)', padding: '24px' }}>
                    No historical bookings recorded for these filters.
                  </td>
                </tr>
              ) : (
                data.historicalBookings.map((b) => (
                  <tr key={b.id}>
                    <td className="mono">{b.bookingReference}</td>
                    <td style={{ fontWeight: 600 }}>{b.meetingTitle}</td>
                    <td>{b.roomName}</td>
                    <td>{b.department}</td>
                    <td>{b.organizerName}</td>
                    <td className="tabular-nums">{formatDisplayDate(b.meetingDate)}</td>
                    <td className="mono">{b.startTime}–{b.endTime}</td>
                    <td><StatusBadge status={b.status} /></td>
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
