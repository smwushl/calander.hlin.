import { CalendarOccurrence, ImportanceLevel, ScheduleCategory, ScheduleItem } from '../types/schedule';

const WEEKDAY_NAMES_KO = ['일', '월', '화', '수', '목', '금', '토'];

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDaysToKey(dateKey: string, days: number): string {
  const dt = parseDateKey(dateKey);
  dt.setDate(dt.getDate() + days);
  return toDateKey(dt);
}

export function getTodayKey(): string {
  return toDateKey(new Date());
}

export function formatKoreanDateFull(dateKey: string): string {
  const dt = parseDateKey(dateKey);
  const y = dt.getFullYear();
  const m = dt.getMonth() + 1;
  const d = dt.getDate();
  const w = WEEKDAY_NAMES_KO[dt.getDay()];
  return `${y}년 ${m}월 ${d}일 (${w})`;
}

export function formatKoreanDateShort(dateKey: string): string {
  const dt = parseDateKey(dateKey);
  const m = dt.getMonth() + 1;
  const d = dt.getDate();
  const w = WEEKDAY_NAMES_KO[dt.getDay()];
  return `${m}/${d} (${w})`;
}

export function getDayDiffFromToday(dateKey: string, todayKey: string = getTodayKey()): number {
  const target = parseDateKey(dateKey).getTime();
  const today = parseDateKey(todayKey).getTime();
  return Math.round((target - today) / (1000 * 60 * 60 * 24));
}

export function formatDDayLabel(dateKey: string, todayKey: string = getTodayKey()): string {
  const diff = getDayDiffFromToday(dateKey, todayKey);
  if (diff === 0) return 'D-Day';
  if (diff > 0) return `D-${diff}`;
  return `D+${Math.abs(diff)}`;
}

export function getWeekdayNameKo(dayIndex: number): string {
  return WEEKDAY_NAMES_KO[dayIndex] ?? '';
}

export function getCategoryLabel(category: ScheduleCategory): string {
  switch (category) {
    case ScheduleCategory.Assignment:
      return '과제';
    case ScheduleCategory.Class:
      return '수업';
    case ScheduleCategory.Appointment:
      return '약속';
  }
}

export function getImportanceLabel(importance: ImportanceLevel): string {
  switch (importance) {
    case ImportanceLevel.High:
      return '높음';
    case ImportanceLevel.Medium:
      return '보통';
    case ImportanceLevel.Low:
      return '낮음';
  }
}

export function matchesDate(item: ScheduleItem, dateKey: string): boolean {
  if (item.category === ScheduleCategory.Class && item.classMode === 'weekly' && item.repeatDays?.length) {
    if (dateKey < item.date) return false;
    if (item.repeatUntil && dateKey > item.repeatUntil) return false;
    if (item.excludedDates?.includes(dateKey)) return false;
    const dayOfWeek = parseDateKey(dateKey).getDay();
    return item.repeatDays.includes(dayOfWeek);
  }
  return item.date === dateKey;
}

export function getOccurrencesForDate(items: ScheduleItem[], dateKey: string): CalendarOccurrence[] {
  const result: CalendarOccurrence[] = [];

  for (const item of items) {
    if (matchesDate(item, dateKey)) {
      const isRecurring =
        item.category === ScheduleCategory.Class && item.classMode === 'weekly' && Boolean(item.repeatDays?.length);
      result.push({
        occurrenceId: `${item.id}_${dateKey}`,
        item,
        date: dateKey,
        isRecurringInstance: isRecurring,
      });
    }
  }

  return result.sort((a, b) => {
    const timeA = a.item.time || '23:59';
    const timeB = b.item.time || '23:59';
    if (timeA !== timeB) return timeA.localeCompare(timeB);
    const weight = { [ImportanceLevel.High]: 0, [ImportanceLevel.Medium]: 1, [ImportanceLevel.Low]: 2 };
    return weight[a.item.importance] - weight[b.item.importance];
  });
}

export function getImminentAlerts(
  items: ScheduleItem[],
  todayKey: string = getTodayKey(),
  daysAhead: number = 3
): CalendarOccurrence[] {
  const occurrences: CalendarOccurrence[] = [];

  // Check overdue incomplete assignments within past 3 days + upcoming daysAhead
  for (let offset = -2; offset <= daysAhead; offset++) {
    const checkKey = addDaysToKey(todayKey, offset);
    const dayItems = getOccurrencesForDate(items, checkKey);
    for (const occ of dayItems) {
      if (occ.item.completed) continue;
      // Past days: only show overdue assignments
      if (offset < 0 && occ.item.category !== ScheduleCategory.Assignment) continue;
      // Within daysAhead: include all assignments, high-importance items, and today/tomorrow items
      if (
        offset <= 1 ||
        occ.item.category === ScheduleCategory.Assignment ||
        occ.item.importance === ImportanceLevel.High
      ) {
        occurrences.push(occ);
      }
    }
  }

  return occurrences.sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    const timeA = a.item.time || '23:59';
    const timeB = b.item.time || '23:59';
    return timeA.localeCompare(timeB);
  });
}

export function getMonthCalendarDays(year: number, monthIndex: number): { dateKey: string; isCurrentMonth: boolean }[] {
  const firstDay = new Date(year, monthIndex, 1);
  const startWeekday = firstDay.getDay(); // 0 = Sun
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  const cells: { dateKey: string; isCurrentMonth: boolean }[] = [];

  for (let i = startWeekday - 1; i >= 0; i--) {
    const dt = new Date(year, monthIndex, -i);
    cells.push({ dateKey: toDateKey(dt), isCurrentMonth: false });
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const dt = new Date(year, monthIndex, day);
    cells.push({ dateKey: toDateKey(dt), isCurrentMonth: true });
  }

  const remaining = 42 - cells.length;
  for (let i = 1; i <= remaining; i++) {
    const dt = new Date(year, monthIndex + 1, i);
    cells.push({ dateKey: toDateKey(dt), isCurrentMonth: false });
  }

  return cells;
}

export function getWeekDays(anchorDateKey: string): string[] {
  const anchor = parseDateKey(anchorDateKey);
  const day = anchor.getDay();
  const sunday = new Date(anchor);
  sunday.setDate(anchor.getDate() - day);

  const days: string[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(sunday);
    d.setDate(sunday.getDate() + i);
    days.push(toDateKey(d));
  }
  return days;
}
