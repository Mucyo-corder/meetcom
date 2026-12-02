import { useState } from 'react';
import { Building2, Users } from 'lucide-react';
import { MeetingRoom } from '../types/meetcom.ts';
import { StatusBadge } from './StatusBadge.tsx';

interface RoomCardProps {
  room: MeetingRoom;
  onBook: (room: MeetingRoom) => void;
  onViewDetails: (room: MeetingRoom) => void;
}

export function RoomCard({ room, onBook, onViewDetails }: RoomCardProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const statusText = !room.isActive
    ? 'INACTIVE'
    : room.isOccupied
      ? 'OCCUPIED'
      : 'AVAILABLE';

  return (
    <article className="room-card">
      <div className="room-card-media">
        {room.imageUrl && !imgFailed ? (
          <img
            src={room.imageUrl}
            alt={room.roomName}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <div
            style={{
              width: '100%',
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#DBEAFE',
              gap: '8px',
            }}
          >
            <Building2 size={34} />
            <span style={{ fontSize: '13px', fontWeight: 600 }}>{room.roomName}</span>
          </div>
        )}
      </div>

      <div className="room-card-body">
        <div className="room-card-header">
          <div>
            <h3 className="room-card-title">{room.roomName}</h3>
            <div className="meta-line" style={{ marginTop: '4px' }}>
              <span>{room.location}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <Users size={13} />
                {room.capacity} seats
              </span>
            </div>
          </div>
          <StatusBadge status={statusText} />
        </div>

        {room.description && <p className="room-card-desc">{room.description}</p>}

        {room.facilities && room.facilities.length > 0 && (
          <div className="meta-line" style={{ color: 'var(--color-text)' }}>
            {room.facilities.join(' · ')}
          </div>
        )}

        {room.currentMeeting && (
          <div className="alert alert-warning" style={{ padding: '8px 10px', fontSize: '12.5px' }}>
            <span>
              In use until <strong className="mono">{room.currentMeeting.endTime}</strong> ({room.currentMeeting.meetingTitle})
            </span>
          </div>
        )}

        <div className="room-card-footer">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onViewDetails(room)}
          >
            Room Schedule
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={!room.isActive}
            onClick={() => onBook(room)}
          >
            Book Room
          </button>
        </div>
      </div>
    </article>
  );
}
