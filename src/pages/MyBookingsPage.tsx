import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Edit3, Eye, Plus, XCircle } from 'lucide-react';
import { BookingDetailModal } from '../components/BookingDetailModal.tsx';
import { BookingModal } from '../components/BookingModal.tsx';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import { StatusBadge } from '../components/StatusBadge.tsx';
import { DashboardLayout } from '../layouts/DashboardLayout.tsx';
import { api, extractErrorMessage } from '../services/api.ts';
import { Booking } from '../types/meetcom.ts';
import { formatDisplayDate } from '../utils/dateFormat.ts';

type BookingTab = 'UPCOMING' | 'COMPLETED' | 'CANCELLED';

export function MyBookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<BookingTab>('UPCOMING');
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [detailBooking, setDetailBooking] = useState<Booking | null>(null);
  const [editingBooking, setEditingBooking] = useState<Booking | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const loadMyBookings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get('/bookings', { params: { mine: 'true' } });
      setBookings(data.bookings || []);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load your bookings.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMyBookings();
  }, [loadMyBookings]);

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    setError(null);
    try {
      const { data } = await api.patch(`/bookings/${cancelTarget.id}/cancel`);
      setSuccessMsg(data.message || 'Booking cancelled.');
      setCancelTarget(null);
      await loadMyBookings();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to cancel booking.'));
    } finally {
      setCancelling(false);
    }
  };

  const filtered = bookings.filter((b) => {
    if (tab === 'UPCOMING') return b.status === 'CONFIRMED' || b.status === 'PENDING';
    if (tab === 'COMPLETED') return b.status === 'COMPLETED';
    return b.status === 'CANCELLED';
  });

  return (
    <DashboardLayout onBookingCreated={loadMyBookings}>
      <div className="page-header">
        <div>
          <h1 className="page-heading">My Bookings</h1>
          <p className="page-subheading">
            Review upcoming reservations, modify eligible schedules, or cancel unneeded rooms.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setCreateOpen(true)}>
          <Plus size={16} />
          New Booking
        </button>
      </div>

      {successMsg && (
        <div className="alert alert-success">
          <CheckCircle2 size={18} />
          <span>{successMsg}</span>
        </div>
      )}
      {error && <div className="alert alert-error">{error}</div>}

      <section className="card">
        <div className="card-header">
          <div className="segmented-control" role="tablist" aria-label="Booking categories">
            <button
              type="button"
              className={`segmented-btn ${tab === 'UPCOMING' ? 'active' : ''}`}
              onClick={() => setTab('UPCOMING')}
            >
              Upcoming ({bookings.filter((b) => b.status === 'CONFIRMED' || b.status === 'PENDING').length})
            </button>
            <button
              type="button"
              className={`segmented-btn ${tab === 'COMPLETED' ? 'active' : ''}`}
              onClick={() => setTab('COMPLETED')}
            >
              Completed ({bookings.filter((b) => b.status === 'COMPLETED').length})
            </button>
            <button
              type="button"
              className={`segmented-btn ${tab === 'CANCELLED' ? 'active' : ''}`}
              onClick={() => setTab('CANCELLED')}
            >
              Cancelled ({bookings.filter((b) => b.status === 'CANCELLED').length})
            </button>
          </div>
        </div>

        {loading ? (
          <div className="card-body">Loading your reservations...</div>
        ) : filtered.length === 0 ? (
          <div className="empty-state">
            <p>No {tab.toLowerCase()} bookings found.</p>
            {tab === 'UPCOMING' && (
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setCreateOpen(true)}>
                Book a Meeting Room
              </button>
            )}
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Reference</th>
                  <th>Meeting Title</th>
                  <th>Room</th>
                  <th>Date</th>
                  <th>Time</th>
                  <th>Participants</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((b) => {
                  const isEligibleFuture =
                    (b.status === 'CONFIRMED' || b.status === 'PENDING') &&
                    new Date(b.endAt).getTime() > Date.now();
                  return (
                    <tr key={b.id}>
                      <td className="mono">{b.bookingReference}</td>
                      <td style={{ fontWeight: 600 }}>{b.meetingTitle}</td>
                      <td>{b.roomName}</td>
                      <td className="tabular-nums">{formatDisplayDate(b.meetingDate)}</td>
                      <td className="mono">{b.startTime} – {b.endTime}</td>
                      <td className="tabular-nums">{b.participantsCount}</td>
                      <td><StatusBadge status={b.status} /></td>
                      <td>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => setDetailBooking(b)}
                            title="View Details"
                          >
                            <Eye size={14} />
                            Details
                          </button>
                          {isEligibleFuture && (
                            <>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => setEditingBooking(b)}
                                title="Edit Booking"
                              >
                                <Edit3 size={14} />
                                Edit
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={() => setCancelTarget(b)}
                                title="Cancel Booking"
                              >
                                <XCircle size={14} />
                                Cancel
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <BookingDetailModal booking={detailBooking} onClose={() => setDetailBooking(null)} />

      <BookingModal
        open={createOpen || Boolean(editingBooking)}
        editingBooking={editingBooking}
        onClose={() => {
          setCreateOpen(false);
          setEditingBooking(null);
        }}
        onSuccess={(_b, msg) => {
          setCreateOpen(false);
          setEditingBooking(null);
          setSuccessMsg(msg);
          loadMyBookings();
        }}
      />

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel Meeting Reservation"
        message={
          cancelTarget
            ? `Are you sure you want to cancel "${cancelTarget.meetingTitle}" (${cancelTarget.bookingReference}) in ${cancelTarget.roomName} on ${formatDisplayDate(cancelTarget.meetingDate)}? This will immediately release the room for other colleagues.`
            : ''
        }
        confirmLabel="Cancel Booking"
        cancelLabel="Keep Reservation"
        danger
        loading={cancelling}
        onCancel={() => setCancelTarget(null)}
        onConfirm={handleConfirmCancel}
      />
    </DashboardLayout>
  );
}
