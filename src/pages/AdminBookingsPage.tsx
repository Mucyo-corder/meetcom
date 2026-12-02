import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Edit3, Eye, XCircle } from 'lucide-react';
import { BookingDetailModal } from '../components/BookingDetailModal.tsx';
import { BookingModal } from '../components/BookingModal.tsx';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import { StatusBadge } from '../components/StatusBadge.tsx';
import { DashboardLayout } from '../layouts/DashboardLayout.tsx';
import { api, extractErrorMessage } from '../services/api.ts';
import { Booking, MeetingRoom } from '../types/meetcom.ts';
import { formatDisplayDate } from '../utils/dateFormat.ts';

export function AdminBookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [rooms, setRooms] = useState<MeetingRoom[]>([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [roomFilter, setRoomFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [detailBooking, setDetailBooking] = useState<Booking | null>(null);
  const [editingBooking, setEditingBooking] = useState<Booking | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    api.get('/rooms', { params: { includeInactive: 'true' } }).then((res) => setRooms(res.data.rooms || [])).catch(() => {});
  }, []);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get('/bookings', {
        params: {
          status: statusFilter,
          roomId: roomFilter || undefined,
          date: dateFilter || undefined,
        },
      });
      setBookings(data.bookings || []);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load company bookings.'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, roomFilter, dateFilter]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    setError(null);
    try {
      const { data } = await api.patch(`/bookings/${cancelTarget.id}/cancel`);
      setSuccessMsg(data.message || 'Booking cancelled.');
      setCancelTarget(null);
      await loadBookings();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to cancel booking.'));
    } finally {
      setCancelling(false);
    }
  };

  return (
    <DashboardLayout onBookingCreated={loadBookings}>
      <div className="page-header">
        <div>
          <h1 className="page-heading">All Company Bookings</h1>
          <p className="page-subheading">
            Review, filter, modify, or cancel meeting reservations across all departments.
          </p>
        </div>
      </div>

      {successMsg && (
        <div className="alert alert-success">
          <CheckCircle2 size={18} />
          <span>{successMsg}</span>
        </div>
      )}
      {error && <div className="alert alert-error">{error}</div>}

      <section className="card">
        <div className="card-body">
          <div className="filter-row">
            <select className="form-select" style={{ width: 'auto', minWidth: '150px' }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="ALL">All Statuses</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
            </select>

            <select className="form-select" style={{ width: 'auto', minWidth: '185px' }} value={roomFilter} onChange={(e) => setRoomFilter(e.target.value)}>
              <option value="">All Rooms</option>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>{r.roomName}</option>
              ))}
            </select>

            <input type="date" className="form-input" style={{ width: 'auto' }} value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} />

            {(statusFilter !== 'ALL' || roomFilter || dateFilter) && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setStatusFilter('ALL');
                  setRoomFilter('');
                  setDateFilter('');
                }}
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </section>

      <section className="card">
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Reference</th>
                <th>Meeting</th>
                <th>Room</th>
                <th>Organizer</th>
                <th>Date</th>
                <th>Time</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} style={{ padding: '24px', textAlign: 'center' }}>Loading bookings...</td>
                </tr>
              ) : bookings.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ padding: '24px', textAlign: 'center', color: 'var(--color-text-secondary)' }}>
                    No bookings found matching the selected filters.
                  </td>
                </tr>
              ) : (
                bookings.map((b) => {
                  const canEdit =
                    (b.status === 'CONFIRMED' || b.status === 'PENDING') &&
                    new Date(b.endAt).getTime() > Date.now();
                  return (
                    <tr key={b.id}>
                      <td className="mono">{b.bookingReference}</td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{b.meetingTitle}</div>
                        <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>{b.department}</div>
                      </td>
                      <td>{b.roomName}</td>
                      <td>{b.organizerName}</td>
                      <td className="tabular-nums">{formatDisplayDate(b.meetingDate)}</td>
                      <td className="mono">{b.startTime}–{b.endTime}</td>
                      <td><StatusBadge status={b.status} /></td>
                      <td>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setDetailBooking(b)}>
                            <Eye size={14} />
                            View
                          </button>
                          {canEdit && (
                            <>
                              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditingBooking(b)}>
                                <Edit3 size={14} />
                                Edit
                              </button>
                              <button type="button" className="btn btn-danger btn-sm" onClick={() => setCancelTarget(b)}>
                                <XCircle size={14} />
                                Cancel
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <BookingDetailModal booking={detailBooking} onClose={() => setDetailBooking(null)} />

      <BookingModal
        open={Boolean(editingBooking)}
        editingBooking={editingBooking}
        onClose={() => setEditingBooking(null)}
        onSuccess={(_b, msg) => {
          setEditingBooking(null);
          setSuccessMsg(msg);
          loadBookings();
        }}
      />

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel Employee Reservation"
        message={
          cancelTarget
            ? `Cancel "${cancelTarget.meetingTitle}" (${cancelTarget.bookingReference}) organized by ${cancelTarget.organizerName}?`
            : ''
        }
        confirmLabel="Cancel Booking"
        cancelLabel="Keep"
        danger
        loading={cancelling}
        onCancel={() => setCancelTarget(null)}
        onConfirm={handleConfirmCancel}
      />
    </DashboardLayout>
  );
}
