import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Clock, Users, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { api, extractErrorMessage } from '../services/api.ts';
import { Booking, Department, MeetingRoom } from '../types/meetcom.ts';
import { getTodayKigaliDate } from '../utils/dateFormat.ts';

interface BookingModalProps {
  open: boolean;
  initialRoomId?: string;
  initialDate?: string;
  editingBooking?: Booking | null;
  onClose: () => void;
  onSuccess: (booking: Booking, message: string) => void;
}

export function BookingModal({
  open,
  initialRoomId,
  initialDate,
  editingBooking,
  onClose,
  onSuccess,
}: BookingModalProps) {
  const { user } = useAuth();
  const [rooms, setRooms] = useState<MeetingRoom[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);

  const [meetingTitle, setMeetingTitle] = useState('');
  const [meetingDescription, setMeetingDescription] = useState('');
  const [roomId, setRoomId] = useState('');
  const [department, setDepartment] = useState(user?.department || 'General');
  const [meetingDate, setMeetingDate] = useState(getTodayKigaliDate());
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [participantsCount, setParticipantsCount] = useState(4);
  const [additionalNotes, setAdditionalNotes] = useState('');

  const [availabilityStatus, setAvailabilityStatus] = useState<{
    checking: boolean;
    available: boolean | null;
    message: string;
  }>({ checking: false, available: null, message: '' });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);

    Promise.all([api.get('/rooms'), api.get('/departments')])
      .then(([roomsRes, deptRes]) => {
        const loadedRooms: MeetingRoom[] = roomsRes.data.rooms || [];
        setRooms(loadedRooms);
        setDepartments(deptRes.data.departments || []);

        if (editingBooking) {
          setMeetingTitle(editingBooking.meetingTitle);
          setMeetingDescription(editingBooking.meetingDescription || '');
          setRoomId(editingBooking.roomId);
          setDepartment(editingBooking.department);
          setMeetingDate(editingBooking.meetingDate);
          setStartTime(editingBooking.startTime);
          setEndTime(editingBooking.endTime);
          setParticipantsCount(editingBooking.participantsCount);
          setAdditionalNotes(editingBooking.additionalNotes || '');
        } else {
          setMeetingTitle('');
          setMeetingDescription('');
          setRoomId(initialRoomId || loadedRooms[0]?.id || '');
          setDepartment(user?.department || 'General');
          setMeetingDate(initialDate || getTodayKigaliDate());
          setStartTime('09:00');
          setEndTime('10:00');
          setParticipantsCount(4);
          setAdditionalNotes('');
        }
      })
      .catch((err) => {
        setError(extractErrorMessage(err, 'Failed to load rooms and departments.'));
      });
  }, [open, initialRoomId, initialDate, editingBooking, user?.department]);

  // Live availability verification whenever room, date, or time changes
  useEffect(() => {
    if (!open || !roomId || !meetingDate || !startTime || !endTime) return;
    if (endTime <= startTime) {
      setAvailabilityStatus({
        checking: false,
        available: false,
        message: 'End time must be later than start time.',
      });
      return;
    }

    let cancelled = false;
    setAvailabilityStatus({ checking: true, available: null, message: 'Checking room availability...' });

    const timer = setTimeout(async () => {
      try {
        const { data } = await api.get('/bookings/availability', {
          params: {
            roomId,
            date: meetingDate,
            startTime,
            endTime,
            excludeBookingId: editingBooking?.id,
          },
        });
        if (!cancelled) {
          setAvailabilityStatus({
            checking: false,
            available: Boolean(data.available),
            message: data.message,
          });
        }
      } catch (err) {
        if (!cancelled) {
          setAvailabilityStatus({
            checking: false,
            available: false,
            message: extractErrorMessage(err, 'Could not verify availability.'),
          });
        }
      }
    }, 220);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, roomId, meetingDate, startTime, endTime, editingBooking?.id]);

  if (!open) return null;

  const selectedRoom = rooms.find((r) => r.id === roomId);
  const exceedsCapacity = selectedRoom ? participantsCount > selectedRoom.capacity : false;
  const invalidParticipants = participantsCount <= 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!meetingTitle.trim()) {
      setError('Please enter a meeting title.');
      return;
    }
    if (endTime <= startTime) {
      setError('End time must be later than start time.');
      return;
    }
    if (invalidParticipants) {
      setError('Number of participants must be at least 1.');
      return;
    }
    if (exceedsCapacity && selectedRoom) {
      setError(`Participants cannot exceed ${selectedRoom.roomName} capacity of ${selectedRoom.capacity} seats.`);
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        meetingTitle: meetingTitle.trim(),
        meetingDescription: meetingDescription.trim(),
        roomId,
        department,
        meetingDate,
        startTime,
        endTime,
        participantsCount: Number(participantsCount),
        additionalNotes: additionalNotes.trim(),
      };

      const res = editingBooking
        ? await api.put(`/bookings/${editingBooking.id}`, payload)
        : await api.post('/bookings', payload);

      onSuccess(res.data.booking, res.data.message);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to save booking.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="booking-modal-title">
      <div className="modal-panel">
        <div className="modal-header">
          <div>
            <h2 id="booking-modal-title" className="card-title" style={{ fontSize: '18px' }}>
              {editingBooking ? `Edit Booking · ${editingBooking.bookingReference}` : 'Book a Meeting Room'}
            </h2>
            <p className="card-subtitle">All schedules use Africa/Kigali (CAT) time</p>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onClose}
            aria-label="Close booking form"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {error && (
              <div className="alert alert-error" role="alert">
                <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '1px' }} />
                <span>{error}</span>
              </div>
            )}

            <div className="form-grid">
              <div className="form-field full">
                <label className="form-label" htmlFor="bk-title">Meeting Title *</label>
                <input
                  id="bk-title"
                  className="form-input"
                  value={meetingTitle}
                  onChange={(e) => setMeetingTitle(e.target.value)}
                  placeholder="e.g., Q1 Product Architecture Review"
                  required
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="bk-date">Meeting Date *</label>
                <input
                  id="bk-date"
                  type="date"
                  className="form-input"
                  min={getTodayKigaliDate()}
                  value={meetingDate}
                  onChange={(e) => setMeetingDate(e.target.value)}
                  required
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="bk-room">Meeting Room *</label>
                <select
                  id="bk-room"
                  className="form-select"
                  value={roomId}
                  onChange={(e) => setRoomId(e.target.value)}
                  required
                >
                  {rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.roomName} ({r.capacity} seats · {r.location})
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="bk-start">Start Time *</label>
                <input
                  id="bk-start"
                  type="time"
                  className="form-input mono"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  required
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="bk-end">End Time *</label>
                <input
                  id="bk-end"
                  type="time"
                  className="form-input mono"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  required
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="bk-participants">
                  Participants {selectedRoom ? `(Max ${selectedRoom.capacity})` : ''} *
                </label>
                <input
                  id="bk-participants"
                  type="number"
                  min={1}
                  max={selectedRoom?.capacity || 100}
                  className="form-input tabular-nums"
                  value={participantsCount}
                  onChange={(e) => setParticipantsCount(Number(e.target.value))}
                  required
                />
                {exceedsCapacity && selectedRoom && (
                  <span style={{ fontSize: '12px', color: 'var(--color-danger)' }}>
                    Exceeds room capacity of {selectedRoom.capacity} seats.
                  </span>
                )}
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="bk-dept">Department *</label>
                <select
                  id="bk-dept"
                  className="form-select"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  required
                >
                  {departments.length === 0 && <option value={department}>{department}</option>}
                  {departments.map((d) => (
                    <option key={d.id} value={d.departmentName}>
                      {d.departmentName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field full">
                <label className="form-label" htmlFor="bk-desc">Meeting Description</label>
                <textarea
                  id="bk-desc"
                  className="form-textarea"
                  value={meetingDescription}
                  onChange={(e) => setMeetingDescription(e.target.value)}
                  placeholder="Agenda items or objectives..."
                />
              </div>

              <div className="form-field full">
                <label className="form-label" htmlFor="bk-notes">Additional Notes</label>
                <input
                  id="bk-notes"
                  className="form-input"
                  value={additionalNotes}
                  onChange={(e) => setAdditionalNotes(e.target.value)}
                  placeholder="AV setup, remote dial-in, or seating notes"
                />
              </div>
            </div>

            {/* Live Availability Indicator */}
            {availabilityStatus.message && (
              <div
                className={`alert ${
                  availabilityStatus.checking
                    ? 'alert-info'
                    : availabilityStatus.available
                      ? 'alert-success'
                      : 'alert-error'
                }`}
              >
                {availabilityStatus.checking ? (
                  <Clock size={18} style={{ flexShrink: 0 }} />
                ) : availabilityStatus.available ? (
                  <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
                ) : (
                  <AlertCircle size={18} style={{ flexShrink: 0 }} />
                )}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                  <strong>
                    {availabilityStatus.checking
                      ? 'Checking slot...'
                      : availabilityStatus.available
                        ? 'Slot Available'
                        : 'Conflict / Unavailable'}
                  </strong>
                  <span>{availabilityStatus.message}</span>
                </div>
              </div>
            )}

            {selectedRoom && (
              <div className="meta-line">
                <Users size={14} />
                <span>{selectedRoom.roomName}</span>
                <span aria-hidden="true">·</span>
                <span>{selectedRoom.location}</span>
                <span aria-hidden="true">·</span>
                <span>{selectedRoom.facilities.join(', ')}</span>
              </div>
            )}
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={
                submitting ||
                availabilityStatus.checking ||
                availabilityStatus.available === false ||
                exceedsCapacity ||
                invalidParticipants
              }
            >
              {submitting
                ? 'Saving...'
                : editingBooking
                  ? 'Save Changes'
                  : 'Confirm Booking'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
