import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Search } from 'lucide-react';
import { BookingModal } from '../components/BookingModal.tsx';
import { RoomCard } from '../components/RoomCard.tsx';
import { RoomDetailModal } from '../components/RoomDetailModal.tsx';
import { DashboardLayout } from '../layouts/DashboardLayout.tsx';
import { api, extractErrorMessage } from '../services/api.ts';
import { MeetingRoom } from '../types/meetcom.ts';

export function RoomsPage() {
  const [rooms, setRooms] = useState<MeetingRoom[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [minCapacity, setMinCapacity] = useState('');
  const [facility, setFacility] = useState('');
  const [availability, setAvailability] = useState<'all' | 'available' | 'occupied'>('all');

  const [selectedRoomForBooking, setSelectedRoomForBooking] = useState<MeetingRoom | null>(null);
  const [selectedRoomForDetails, setSelectedRoomForDetails] = useState<MeetingRoom | null>(null);

  const loadRooms = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get('/rooms', {
        params: {
          search: search || undefined,
          minCapacity: minCapacity || undefined,
          facility: facility || undefined,
          availability,
        },
      });
      setRooms(data.rooms || []);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load meeting rooms.'));
    } finally {
      setLoading(false);
    }
  }, [search, minCapacity, facility, availability]);

  useEffect(() => {
    const timer = setTimeout(loadRooms, 150);
    return () => clearTimeout(timer);
  }, [loadRooms]);

  return (
    <DashboardLayout onBookingCreated={loadRooms}>
      <div className="page-header">
        <div>
          <h1 className="page-heading">Meeting Rooms</h1>
          <p className="page-subheading">
            Browse rooms across floors, check real-time occupancy, and reserve your workspace.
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
          <div className="toolbar">
            <div className="filter-row">
              <div className="search-box">
                <Search size={16} />
                <input
                  type="text"
                  className="form-input"
                  placeholder="Search room name or floor..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <select
                className="form-select"
                style={{ width: 'auto', minWidth: '150px' }}
                value={minCapacity}
                onChange={(e) => setMinCapacity(e.target.value)}
                aria-label="Filter by minimum capacity"
              >
                <option value="">Any capacity</option>
                <option value="6">6+ seats</option>
                <option value="10">10+ seats</option>
                <option value="14">14+ seats</option>
                <option value="20">20+ seats</option>
              </select>

              <select
                className="form-select"
                style={{ width: 'auto', minWidth: '175px' }}
                value={facility}
                onChange={(e) => setFacility(e.target.value)}
                aria-label="Filter by facility"
              >
                <option value="">All facilities</option>
                <option value="Video Conferencing">Video Conferencing</option>
                <option value="4K Display">4K Display</option>
                <option value="Whiteboard">Whiteboard</option>
                <option value="Projector">Projector</option>
                <option value="Catering">Catering Ready</option>
              </select>
            </div>

            <div className="segmented-control" role="tablist" aria-label="Availability filter">
              <button
                type="button"
                className={`segmented-btn ${availability === 'all' ? 'active' : ''}`}
                onClick={() => setAvailability('all')}
              >
                All Rooms
              </button>
              <button
                type="button"
                className={`segmented-btn ${availability === 'available' ? 'active' : ''}`}
                onClick={() => setAvailability('available')}
              >
                Available
              </button>
              <button
                type="button"
                className={`segmented-btn ${availability === 'occupied' ? 'active' : ''}`}
                onClick={() => setAvailability('occupied')}
              >
                Occupied
              </button>
            </div>
          </div>
        </div>
      </section>

      {loading ? (
        <div className="rooms-grid">
          {[1, 2, 3].map((idx) => (
            <div key={idx} className="card" style={{ height: '340px', padding: '20px' }}>
              <div className="skeleton-line" style={{ height: '160px', marginBottom: '16px' }} />
              <div className="skeleton-line" style={{ width: '60%', marginBottom: '10px' }} />
              <div className="skeleton-line" style={{ width: '85%' }} />
            </div>
          ))}
        </div>
      ) : rooms.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <p>No meeting rooms match your current search or filter criteria.</p>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setSearch('');
                setMinCapacity('');
                setFacility('');
                setAvailability('all');
              }}
            >
              Reset Filters
            </button>
          </div>
        </div>
      ) : (
        <div className="rooms-grid">
          {rooms.map((room) => (
            <RoomCard
              key={room.id}
              room={room}
              onBook={(r) => setSelectedRoomForBooking(r)}
              onViewDetails={(r) => setSelectedRoomForDetails(r)}
            />
          ))}
        </div>
      )}

      <RoomDetailModal
        room={selectedRoomForDetails}
        onClose={() => setSelectedRoomForDetails(null)}
        onBook={(r) => setSelectedRoomForBooking(r)}
      />

      <BookingModal
        open={Boolean(selectedRoomForBooking)}
        initialRoomId={selectedRoomForBooking?.id}
        onClose={() => setSelectedRoomForBooking(null)}
        onSuccess={(_booking, message) => {
          setSelectedRoomForBooking(null);
          setSuccessMsg(message);
          loadRooms();
        }}
      />
    </DashboardLayout>
  );
}
