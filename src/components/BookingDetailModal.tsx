import { Calendar, Clock, MapPin, Users, X } from 'lucide-react';
import { Booking } from '../types/meetcom.ts';
import { formatDisplayDate } from '../utils/dateFormat.ts';
import { StatusBadge } from './StatusBadge.tsx';

interface BookingDetailModalProps {
  booking: Booking | null;
  onClose: () => void;
}

export function BookingDetailModal({ booking, onClose }: BookingDetailModalProps) {
  if (!booking) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="booking-detail-title">
      <div className="modal-panel">
        <div className="modal-header">
          <div>
            <div className="meta-line" style={{ marginBottom: '4px' }}>
              <span className="mono">{booking.bookingReference}</span>
              <span aria-hidden="true">·</span>
              <span>{booking.department}</span>
            </div>
            <h2 id="booking-detail-title" className="card-title" style={{ fontSize: '18px' }}>
              {booking.meetingTitle}
            </h2>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '13.5px', color: 'var(--color-text-secondary)' }}>
              Organized by <strong style={{ color: 'var(--color-text)' }}>{booking.organizerName}</strong>
            </span>
            <StatusBadge status={booking.status} />
          </div>

          <div className="form-grid" style={{ padding: '14px', backgroundColor: 'var(--color-surface-muted)', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13.5px' }}>
              <MapPin size={16} color="var(--color-blue)" />
              <div>
                <div style={{ fontWeight: 600 }}>{booking.roomName}</div>
                <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>{booking.roomLocation}</div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13.5px' }}>
              <Calendar size={16} color="var(--color-blue)" />
              <div>
                <div style={{ fontWeight: 600 }}>{formatDisplayDate(booking.meetingDate)}</div>
                <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>Africa/Kigali</div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13.5px' }}>
              <Clock size={16} color="var(--color-blue)" />
              <span className="mono">{booking.startTime} – {booking.endTime}</span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13.5px' }}>
              <Users size={16} color="var(--color-blue)" />
              <span className="tabular-nums">{booking.participantsCount} participants</span>
            </div>
          </div>

          {booking.meetingDescription && (
            <div>
              <div className="form-label" style={{ marginBottom: '4px' }}>Description</div>
              <p style={{ fontSize: '14px', color: 'var(--color-text-secondary)', lineHeight: 1.6 }}>
                {booking.meetingDescription}
              </p>
            </div>
          )}

          {booking.additionalNotes && (
            <div>
              <div className="form-label" style={{ marginBottom: '4px' }}>Additional Notes</div>
              <p style={{ fontSize: '14px', color: 'var(--color-text-secondary)' }}>
                {booking.additionalNotes}
              </p>
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
