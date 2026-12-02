import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { BookingDetailModal } from '../components/BookingDetailModal.tsx';
import { BookingModal } from '../components/BookingModal.tsx';
import { StatusBadge } from '../components/StatusBadge.tsx';
import { DashboardLayout } from '../layouts/DashboardLayout.tsx';
import { api, extractErrorMessage } from '../services/api.ts';
import { Booking, MeetingRoom } from '../types/meetcom.ts';
import {
  addDays,
  formatDisplayDate,
  getMonthGridDates,
  getTodayKigaliDate,
  getWeekDates,
} from '../utils/dateFormat.ts';

type CalendarMode = 'month' | 'week' | 'day';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const HOURS = Array.from({ length: 14 }, (_, idx) => `${String(idx + 7).padStart(2, '0')}:00`);

export function CalendarPage() {
  const [mode, setMode] = useState<CalendarMode>('month');
  const [selectedDate, setSelectedDate] = useState(getTodayKigaliDate());
  const [roomFilter, setRoomFilter] = useState('');
  const [rooms, setRooms] = useState<MeetingRoom[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [detailBooking, setDetailBooking] = useState<Booking | null>(null);
  const [bookModalOpen, setBookModalOpen] = useState(false);

  const [yearNum, monthNum] = selectedDate.split('-').map(Number);

  const getRange = useCallback(() => {
    if (mode === 'day') {
      return { startDate: selectedDate, endDate: selectedDate };
    }
    if (mode === 'week') {
      const week = getWeekDates(selectedDate);
      return { startDate: week[0], endDate: week[6] };
    }
    const grid = getMonthGridDates(yearNum, monthNum - 1);
    return { startDate: grid[0].dateStr, endDate: grid[grid.length - 1].dateStr };
  }, [mode, selectedDate, yearNum, monthNum]);

  const loadCalendarData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const range = getRange();
      const [roomsRes, bookingsRes] = await Promise.all([
        api.get('/rooms'),
        api.get('/bookings', {
          params: {
            startDate: range.startDate,
            endDate: range.endDate,
            roomId: roomFilter || undefined,
          },
        }),
      ]);
      setRooms(roomsRes.data.rooms || []);
      const all: Booking[] = bookingsRes.data.bookings || [];
      setBookings(all.filter((b) => b.status !== 'CANCELLED'));
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load calendar schedule.'));
    } finally {
      setLoading(false);
    }
  }, [getRange, roomFilter]);

  useEffect(() => {
    loadCalendarData();
  }, [loadCalendarData]);

  const navigateStep = (direction: -1 | 1) => {
    if (mode === 'day') {
      setSelectedDate(addDays(selectedDate, direction));
    } else if (mode === 'week') {
      setSelectedDate(addDays(selectedDate, direction * 7));
    } else {
      const dt = new Date(Date.UTC(yearNum, monthNum - 1 + direction, 1));
      setSelectedDate(dt.toISOString().slice(0, 10));
    }
  };

  const today = getTodayKigaliDate();
  const monthLabel = new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    month: 'long',
    year: 'numeric',
  }).format(new Date(Date.UTC(yearNum, monthNum - 1, 1)));

  const weekDates = getWeekDates(selectedDate);
  const monthCells = getMonthGridDates(yearNum, monthNum - 1);
  const dayBookings = bookings.filter((b) => b.meetingDate === selectedDate);

  return (
    <DashboardLayout onBookingCreated={loadCalendarData}>
      <div className="page-header">
        <div>
          <h1 className="page-heading">Scheduling Calendar</h1>
          <p className="page-subheading">
            Inspect occupied rooms, open time slots, and department meetings (Africa/Kigali).
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setBookModalOpen(true)}>
          <Plus size={16} />
          Book Selected Date
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <section className="card">
        <div className="card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => navigateStep(-1)}
              aria-label="Previous period"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setSelectedDate(today)}
            >
              Today
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => navigateStep(1)}
              aria-label="Next period"
            >
              <ChevronRight size={16} />
            </button>
            <h2 className="card-title" style={{ marginLeft: '6px' }}>
              {mode === 'day'
                ? formatDisplayDate(selectedDate)
                : mode === 'week'
                  ? `${formatDisplayDate(weekDates[0])} – ${formatDisplayDate(weekDates[6])}`
                  : monthLabel}
            </h2>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <select
              className="form-select"
              style={{ width: 'auto', minWidth: '185px', minHeight: '36px' }}
              value={roomFilter}
              onChange={(e) => setRoomFilter(e.target.value)}
              aria-label="Filter calendar by room"
            >
              <option value="">All Meeting Rooms</option>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.roomName}
                </option>
              ))}
            </select>

            <div className="segmented-control" role="tablist" aria-label="Calendar view mode">
              <button
                type="button"
                className={`segmented-btn ${mode === 'day' ? 'active' : ''}`}
                onClick={() => setMode('day')}
              >
                Daily
              </button>
              <button
                type="button"
                className={`segmented-btn ${mode === 'week' ? 'active' : ''}`}
                onClick={() => setMode('week')}
              >
                Weekly
              </button>
              <button
                type="button"
                className={`segmented-btn ${mode === 'month' ? 'active' : ''}`}
                onClick={() => setMode('month')}
              >
                Monthly
              </button>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="card-body">Loading calendar events...</div>
        ) : mode === 'month' ? (
          <div className="calendar-month-grid">
            {WEEKDAYS.map((day) => (
              <div key={day} className="calendar-weekday-head">
                {day}
              </div>
            ))}
            {monthCells.map((cell) => {
              const cellBookings = bookings.filter((b) => b.meetingDate === cell.dateStr);
              const isToday = cell.dateStr === today;
              const isSelected = cell.dateStr === selectedDate;
              return (
                <div
                  key={cell.dateStr}
                  className={`calendar-day-cell ${cell.inCurrentMonth ? '' : 'muted'} ${isSelected ? 'selected' : ''}`}
                  onClick={() => setSelectedDate(cell.dateStr)}
                >
                  <div className={`calendar-day-num ${isToday ? 'today' : ''}`}>
                    <span>{Number(cell.dateStr.slice(8))}</span>
                    {cellBookings.length > 0 && (
                      <span style={{ fontSize: '11px', color: 'var(--color-text-secondary)' }}>
                        {cellBookings.length}
                      </span>
                    )}
                  </div>
                  {cellBookings.slice(0, 3).map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      className={`calendar-event-item ${b.status === 'COMPLETED' ? 'completed' : ''}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setDetailBooking(b);
                      }}
                      title={`${b.startTime} ${b.meetingTitle} (${b.roomName})`}
                    >
                      <span className="mono">{b.startTime}</span> {b.meetingTitle}
                    </button>
                  ))}
                  {cellBookings.length > 3 && (
                    <span style={{ fontSize: '11px', color: 'var(--color-blue)', fontWeight: 600 }}>
                      +{cellBookings.length - 3} more
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        ) : mode === 'week' ? (
          <div className="calendar-week-grid">
            {weekDates.map((d) => {
              const list = bookings
                .filter((b) => b.meetingDate === d)
                .sort((a, b) => a.startTime.localeCompare(b.startTime));
              return (
                <div key={d} className="calendar-week-col">
                  <div
                    onClick={() => setSelectedDate(d)}
                    style={{
                      paddingBottom: '8px',
                      borderBottom: '1px solid var(--color-border)',
                      cursor: 'pointer',
                      fontWeight: 700,
                      fontSize: '13px',
                      color: d === today ? 'var(--color-blue)' : 'var(--color-navy)',
                    }}
                  >
                    {formatDisplayDate(d)}
                  </div>
                  {list.length === 0 ? (
                    <span style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>
                      Available all day
                    </span>
                  ) : (
                    list.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        className={`calendar-event-item ${b.status === 'COMPLETED' ? 'completed' : ''}`}
                        style={{ whiteSpace: 'normal', padding: '7px 8px' }}
                        onClick={() => setDetailBooking(b)}
                      >
                        <div className="mono" style={{ fontWeight: 600 }}>
                          {b.startTime}–{b.endTime}
                        </div>
                        <div style={{ fontWeight: 600 }}>{b.meetingTitle}</div>
                        <div style={{ fontSize: '11px', opacity: 0.85 }}>{b.roomName}</div>
                      </button>
                    ))
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="calendar-day-timeline">
            {HOURS.map((hour) => {
              const hourPrefix = hour.slice(0, 2);
              const matching = dayBookings.filter((b) => b.startTime.slice(0, 2) === hourPrefix);
              return (
                <div key={hour} className="timeline-row">
                  <div className="timeline-hour">{hour}</div>
                  <div className="timeline-slot">
                    {matching.length === 0 ? (
                      <span style={{ fontSize: '12.5px', color: 'var(--color-text-secondary)' }}>
                        Open
                      </span>
                    ) : (
                      matching.map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          className="btn btn-secondary btn-sm"
                          style={{ height: 'auto', padding: '6px 12px', textAlign: 'left' }}
                          onClick={() => setDetailBooking(b)}
                        >
                          <span className="mono">{b.startTime}–{b.endTime}</span>
                          <span>·</span>
                          <strong>{b.meetingTitle}</strong>
                          <span>·</span>
                          <span>{b.roomName}</span>
                          <StatusBadge status={b.status} />
                        </button>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <BookingDetailModal booking={detailBooking} onClose={() => setDetailBooking(null)} />

      <BookingModal
        open={bookModalOpen}
        initialRoomId={roomFilter || undefined}
        initialDate={selectedDate}
        onClose={() => setBookModalOpen(false)}
        onSuccess={() => {
          setBookModalOpen(false);
          loadCalendarData();
        }}
      />
    </DashboardLayout>
  );
}
