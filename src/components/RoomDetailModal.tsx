import { useEffect, useState } from 'react';
import { Building2, Calendar, MapPin, Users, X } from 'lucide-react';
import { api } from '../services/api.ts';
import { MeetingRoom } from '../types/meetcom.ts';
import { formatDisplayDate } from '../utils/dateFormat.ts';
import { StatusBadge } from './StatusBadge.tsx';

interface RoomDetailModalProps {
  room: MeetingRoom | null;
  onClose: () => void;
  onBook: (room: MeetingRoom) => void;
}

interface UpcomingRoomBooking {
  id: string;
  bookingReference: string;
  meetingTitle: string;
  meetingDate: string;
  startTime: string;
  endTime: string;
  organizerName: string;
  department: string;
  participantsCount: number;
  status: string;
}

export function RoomDetailModal({ room, onClose, onBook }: RoomDetailModalProps) {
  const [upcoming, setUpcoming] = useState<UpcomingRoomBooking[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!room) return;
    setLoading(true);
    api
      .get(`/rooms/${room.id}`)
      .then((res) => setUpcoming(res.data.upcomingBookings || []))
      .catch(() => setUpcoming([]))
      .finally(() => setLoading(false));
  }, [room]);

  if (!room) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="room-detail-title">
      <div className="modal-panel">
        <div className="modal-header">
          <div>
            <h2 id="room-detail-title" className="card-title" style={{ fontSize: '18px' }}>
              {room.roomName}
            </h2>
            <div className="meta-line" style={{ marginTop: '4px' }}>
              <MapPin size={13} />
              <span>{room.location}</span>
              <span aria-hidden="true">·</span>
              <Users size={13} />
              <span>{room.capacity} seats</span>
            </div>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div className="room-card-media" style={{ borderRadius: 'var(--radius-md)', maxHeight: '220px' }}>
            {room.imageUrl ? (
              <img src={room.imageUrl} alt={room.roomName} referrerPolicy="no-referrer" />
            ) : (
              <div style={{ height: '180px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#DBEAFE' }}>
                <Building2 size={36} />
              </div>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
            <div className="meta-line" style={{ color: 'var(--color-text)' }}>
              {room.facilities.join(' · ') || 'Standard meeting setup'}
            </div>
            <StatusBadge status={!room.isActive ? 'INACTIVE' : room.isOccupied ? 'OCCUPIED' : 'AVAILABLE'} />
          </div>

          {room.description && (
            <p style={{ fontSize: '14px', color: 'var(--color-text-secondary)', lineHeight: 1.6 }}>
              {room.description}
            </p>
          )}

          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '10px' }}>
              <Calendar size={16} color="var(--color-blue)" />
              <h3 className="card-title">Upcoming Reservations</h3>
            </div>

            {loading ? (
              <p style={{ fontSize: '13px', color: 'var(--color-text-secondary)' }}>Loading room schedule...</p>
            ) : upcoming.length === 0 ? (
              <p style={{ fontSize: '13.5px', color: 'var(--color-text-secondary)' }}>
                No upcoming reservations scheduled for this room.
              </p>
            ) : (
              <div style={{ border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', overflow: 'hidden' }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Time</th>
                      <th>Meeting</th>
                      <th>Organizer</th>
                    </tr>
                  </thead>
                  <tbody>
                    {upcoming.map((b) => (
                      <tr key={b.id}>
                        <td className="tabular-nums">{formatDisplayDate(b.meetingDate)}</td>
                        <td className="mono">{b.startTime}–{b.endTime}</td>
                        <td>{b.meetingTitle}</td>
                        <td>{b.organizerName}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Close
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!room.isActive}
            onClick={() => {
              onClose();
              onBook(room);
            }}
          >
            Book This Room
          </button>
        </div>
      </div>
    </div>
  );
}
