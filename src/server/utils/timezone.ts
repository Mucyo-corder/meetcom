import crypto from 'crypto';

export const COMPANY_TIMEZONE = 'Africa/Kigali';
const KIGALI_UTC_OFFSET = '+02:00'; // Africa/Kigali is permanently UTC+2 (CAT)

export function getKigaliDateParts(date: Date = new Date()): {
  dateStr: string;
  timeStr: string;
  year: number;
  month: number;
  day: number;
} {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: COMPANY_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const parts = formatter.formatToParts(date);
  const lookup = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const hour = lookup.hour === '24' ? '00' : lookup.hour;
  const dateStr = `${lookup.year}-${lookup.month}-${lookup.day}`;
  const timeStr = `${hour}:${lookup.minute}`;
  return {
    dateStr,
    timeStr,
    year: Number(lookup.year),
    month: Number(lookup.month),
    day: Number(lookup.day),
  };
}

export function getKigaliTodayDate(): string {
  return getKigaliDateParts().dateStr;
}

export function addDaysToDateString(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function kigaliDateTimeToDate(dateStr: string, timeStr: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    throw new Error('Invalid date format. Expected YYYY-MM-DD.');
  }
  if (!/^\d{2}:\d{2}$/.test(timeStr)) {
    throw new Error('Invalid time format. Expected HH:MM.');
  }
  const iso = `${dateStr}T${timeStr}:00${KIGALI_UTC_OFFSET}`;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error('Invalid date/time value.');
  }
  return parsed;
}

export function isPastKigaliDateTime(dateStr: string, timeStr: string): boolean {
  const target = kigaliDateTimeToDate(dateStr, timeStr);
  // Allow a 60-second grace buffer for immediate current-minute bookings
  return target.getTime() < Date.now() - 60_000;
}

export function generateBookingReference(dateStr: string, suffixOverride?: string): string {
  const compactDate = dateStr.replace(/-/g, '');
  const suffix = suffixOverride || crypto.randomBytes(3).toString('hex').toUpperCase();
  return `MTC-${compactDate}-${suffix}`;
}
