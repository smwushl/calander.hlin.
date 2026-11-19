import { ScheduleCategory, ScheduleItem, SmartAlertSettings } from '../types/schedule';
import { getCategoryLabel, getImportanceLabel } from './dateUtils';

const ICS_WEEKDAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function formatIcsLocalDateTime(dateKey: string, timeStr: string = '09:00'): string {
  const cleanDate = dateKey.replace(/-/g, '');
  const [hh = '09', mm = '00'] = timeStr.split(':');
  return `${cleanDate}T${hh.padStart(2, '0')}${mm.padStart(2, '0')}00`;
}

function addMinutesToTimeStr(timeStr: string, minutes: number): string {
  const [h, m] = timeStr.split(':').map(Number);
  const total = (h || 9) * 60 + (m || 0) + minutes;
  const clamped = Math.min(23 * 60 + 59, Math.max(0, total));
  const nh = Math.floor(clamped / 60);
  const nm = clamped % 60;
  return `${String(nh).padStart(2, '0')}:${String(nm).padStart(2, '0')}`;
}

function buildAlarms(settings?: SmartAlertSettings): string[] {
  if (!settings || !settings.enabled) {
    return [
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'DESCRIPTION:일정 알림',
      'TRIGGER:-PT1H',
      'END:VALARM',
    ];
  }

  const lines: string[] = [];
  const triggers = new Set<string>();

  for (const d of settings.daysBefore) {
    if (d === 0) triggers.add('-PT0M');
    else triggers.add(`-P${d}D`);
  }
  for (const h of settings.hoursBefore) {
    if (h > 0) triggers.add(`-PT${h}H`);
  }

  if (triggers.size === 0) triggers.add('-PT1H');

  for (const trig of triggers) {
    lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:오늘일정 미리알림', `TRIGGER:${trig}`, 'END:VALARM');
  }

  return lines;
}

export function generateIcsContent(items: ScheduleItem[], alertSettings?: SmartAlertSettings): string {
  const nowStamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//OneulSchedule//CampusPlanner//KO',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:오늘일정 캠퍼스 플래너',
    'X-WR-TIMEZONE:Asia/Seoul',
  ];

  for (const item of items) {
    const startTime = item.time || (item.category === ScheduleCategory.Assignment ? '23:00' : '09:00');
    const endTime =
      item.endTime ||
      (item.category === ScheduleCategory.Assignment
        ? addMinutesToTimeStr(startTime, 30)
        : addMinutesToTimeStr(startTime, 60));

    const dtStart = formatIcsLocalDateTime(item.date, startTime);
    const dtEnd = formatIcsLocalDateTime(item.date, endTime);

    const summary = `[${getCategoryLabel(item.category)}] ${item.title}`;
    const descParts = [
      `분류: ${getCategoryLabel(item.category)}`,
      `중요도: ${getImportanceLabel(item.importance)}`,
      item.memo ? `메모: ${item.memo}` : '',
    ].filter(Boolean);

    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${item.id}@oneul-schedule`);
    lines.push(`DTSTAMP:${nowStamp}`);
    lines.push(`DTSTART;TZID=Asia/Seoul:${dtStart}`);
    lines.push(`DTEND;TZID=Asia/Seoul:${dtEnd}`);
    lines.push(`SUMMARY:${escapeIcsText(summary)}`);

    if (item.locationOrCourse) {
      lines.push(`LOCATION:${escapeIcsText(item.locationOrCourse)}`);
    }
    if (descParts.length > 0) {
      lines.push(`DESCRIPTION:${escapeIcsText(descParts.join(' / '))}`);
    }

    if (item.category === ScheduleCategory.Class && item.classMode === 'weekly' && item.repeatDays?.length) {
      const byDays = item.repeatDays.map((d) => ICS_WEEKDAYS[d]).filter(Boolean).join(',');
      if (byDays) {
        let rrule = `RRULE:FREQ=WEEKLY;BYDAY=${byDays}`;
        if (item.repeatUntil) {
          rrule += `;UNTIL=${item.repeatUntil.replace(/-/g, '')}T235959`;
        }
        lines.push(rrule);
      }
      if (item.excludedDates?.length) {
        const exdates = item.excludedDates.map((d) => formatIcsLocalDateTime(d, startTime)).join(',');
        lines.push(`EXDATE;TZID=Asia/Seoul:${exdates}`);
      }
    }

    lines.push(...buildAlarms(alertSettings));
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export function downloadIcsFile(
  items: ScheduleItem[],
  filename: string = 'campus-schedule.ics',
  alertSettings?: SmartAlertSettings
): void {
  const content = generateIcsContent(items, alertSettings);
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function buildGoogleCalendarUrl(item: ScheduleItem, dateKey: string = item.date): string {
  const startTime = item.time || (item.category === ScheduleCategory.Assignment ? '23:00' : '09:00');
  const endTime =
    item.endTime ||
    (item.category === ScheduleCategory.Assignment
      ? addMinutesToTimeStr(startTime, 30)
      : addMinutesToTimeStr(startTime, 60));

  const startStr = formatIcsLocalDateTime(dateKey, startTime);
  const endStr = formatIcsLocalDateTime(dateKey, endTime);

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `[${getCategoryLabel(item.category)}] ${item.title}`,
    dates: `${startStr}/${endStr}`,
    ctz: 'Asia/Seoul',
    details: `중요도: ${getImportanceLabel(item.importance)}${item.memo ? `\n${item.memo}` : ''}`,
  });

  if (item.locationOrCourse) {
    params.set('location', item.locationOrCourse);
  }

  if (item.category === ScheduleCategory.Class && item.classMode === 'weekly' && item.repeatDays?.length) {
    const byDays = item.repeatDays.map((d) => ICS_WEEKDAYS[d]).filter(Boolean).join(',');
    if (byDays) {
      let rrule = `RRULE:FREQ=WEEKLY;BYDAY=${byDays}`;
      if (item.repeatUntil) {
        rrule += `;UNTIL=${item.repeatUntil.replace(/-/g, '')}T235959`;
      }
      params.set('recur', rrule);
    }
  }

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
