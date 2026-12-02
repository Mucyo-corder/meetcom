export const COMPANY_TIMEZONE = 'Africa/Kigali';

export function getTodayKigaliDate(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: COMPANY_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const lookup = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${lookup.year}-${lookup.month}-${lookup.day}`;
}

export function formatDisplayDate(dateStr: string): string {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(dt);
}

export function formatLongDate(dateStr: string): string {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(dt);
}

export function addDays(dateStr: string, offset: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + offset));
  return dt.toISOString().slice(0, 10);
}

export function getWeekDates(anchorDate: string): string[] {
  const [y, m, d] = anchorDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dayOfWeek = dt.getUTCDay(); // 0 = Sun, 1 = Mon
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(Date.UTC(y, m - 1, d + diffToMonday));
  const result: string[] = [];
  for (let i = 0; i < 7; i++) {
    const cur = new Date(monday.getTime() + i * 86400000);
    result.push(cur.toISOString().slice(0, 10));
  }
  return result;
}

export function getMonthGridDates(year: number, monthIndexZeroBased: number): {
  dateStr: string;
  inCurrentMonth: boolean;
}[] {
  const firstDay = new Date(Date.UTC(year, monthIndexZeroBased, 1));
  const firstWeekday = firstDay.getUTCDay(); // 0=Sun..6=Sat
  const offsetToMonday = firstWeekday === 0 ? -6 : 1 - firstWeekday;
  const gridStart = new Date(Date.UTC(year, monthIndexZeroBased, 1 + offsetToMonday));

  const cells: { dateStr: string; inCurrentMonth: boolean }[] = [];
  for (let i = 0; i < 42; i++) {
    const dt = new Date(gridStart.getTime() + i * 86400000);
    cells.push({
      dateStr: dt.toISOString().slice(0, 10),
      inCurrentMonth: dt.getUTCMonth() === monthIndexZeroBased,
    });
  }
  return cells;
}

export function formatKigaliTimestamp(iso: string): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: COMPANY_TIMEZONE,
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(iso));
}
