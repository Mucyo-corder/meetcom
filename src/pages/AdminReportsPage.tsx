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

interface RoomUtilRow {
  roomId: string;
  roomName: string;
  location: string;
  capacity: number;
  totalBookings: number;
  totalHours: number;
  avgParticipants: number;
  utilizationPercent: number;
}

interface DeptReportRow {
  department: string;
  totalBookings: number;
  cancelled: number;
  totalHours: number;
}

interface TrendRow {
  date: string;
  confirmed: number;
  cancelled: number;
}

export function AdminReportsPage() {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [roomUtil, setRoomUtil] = useState<RoomUtilRow[]>([]);
  const [deptReport, setDeptReport] = useState<DeptReportRow[]>([]);
  const [trends, setTrends] = useState<TrendRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      };
      const [uRes, dRes, tRes] = await Promise.all([
        api.get('/reports/room-utilization', { params }),
        api.get('/reports/department-bookings', { params }),
        api.get('/reports/booking-trends', { params: { days: 14 } }),
      ]);
      setRoomUtil(uRes.data.report || []);
      setDeptReport(dRes.data.report || []);
      setTrends(tRes.data.report || []);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to generate analytics reports.'));
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  return (
    <DashboardLayout>
      <div className="page-header">
        <div>
          <h1 className="page-heading">Analytics & Reports</h1>
          <p className="page-subheading">
            Room occupancy efficiency, departmental demand, and 14-day booking volume trends.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <input type="date" className="form-input" value={startDate} onChange={(e) => setStartDate(e.target.value)} aria-label="Start date" />
          <input type="date" className="form-input" value={endDate} onChange={(e) => setEndDate(e.target.value)} aria-label="End date" />
          {(startDate || endDate) && (
            <button type="button" className="btn btn-secondary" onClick={() => { setStartDate(''); setEndDate(''); }}>
              Clear
            </button>
          )}
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="charts-grid">
        <section className="card">
          <div className="card-header">
            <h2 className="card-title">14-Day Booking Trend</h2>
          </div>
          <div className="card-body" style={{ height: '280px' }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trends} margin={{ top: 8, right: 16, left: -12, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Line type="monotone" dataKey="confirmed" name="Confirmed" stroke="#2563EB" strokeWidth={2.5} />
                <Line type="monotone" dataKey="cancelled" name="Cancelled" stroke="#DC2626" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card">
          <div className="card-header">
            <h2 className="card-title">Hours Booked by Department</h2>
          </div>
          <div className="card-body" style={{ height: '280px' }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={deptReport} margin={{ top: 8, right: 16, left: -12, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="department" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Bar dataKey="totalHours" name="Hours" fill="#142B4A" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      <section className="card">
        <div className="card-header">
          <h2 className="card-title">Room Utilization Breakdown</h2>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Room</th>
                <th>Location</th>
                <th>Capacity</th>
                <th>Total Bookings</th>
                <th>Hours Booked</th>
                <th>Avg. Attendees</th>
                <th>Weekly Utilization</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} style={{ padding: '24px', textAlign: 'center' }}>Loading report...</td></tr>
              ) : (
                roomUtil.map((r) => (
                  <tr key={r.roomId}>
                    <td style={{ fontWeight: 600 }}>{r.roomName}</td>
                    <td>{r.location}</td>
                    <td className="tabular-nums">{r.capacity}</td>
                    <td className="tabular-nums">{r.totalBookings}</td>
                    <td className="tabular-nums">{r.totalHours}h</td>
                    <td className="tabular-nums">{r.avgParticipants}</td>
                    <td className="tabular-nums" style={{ fontWeight: 600 }}>{r.utilizationPercent}%</td>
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
