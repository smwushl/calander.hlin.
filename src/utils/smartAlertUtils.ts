import {
  ImportanceLevel,
  ScheduleCategory,
  ScheduleItem,
  SmartAlertSettings,
  TriggeredSmartAlert,
} from '../types/schedule';
import { addDaysToKey, getOccurrencesForDate, getTodayKey, parseDateKey } from './dateUtils';

export const DEFAULT_SMART_ALERT_SETTINGS: SmartAlertSettings = {
  enabled: true,
  daysBefore: [0, 1, 3],
  hoursBefore: [1, 3],
  onlyHighForHourly: false,
  browserPushEnabled: false,
};

function buildEventTimestamp(dateKey: string, timeStr?: string, category?: ScheduleCategory): number {
  const dt = parseDateKey(dateKey);
  if (timeStr) {
    const [h, m] = timeStr.split(':').map(Number);
    dt.setHours(h || 0, m || 0, 0, 0);
  } else if (category === ScheduleCategory.Assignment) {
    dt.setHours(23, 59, 0, 0);
  } else {
    dt.setHours(9, 0, 0, 0);
  }
  return dt.getTime();
}

export function evaluateTriggeredAlerts(
  items: ScheduleItem[],
  settings: SmartAlertSettings,
  now: Date = new Date()
): TriggeredSmartAlert[] {
  if (!settings.enabled) return [];

  const todayKey = getTodayKey();
  const maxDayWindow = Math.max(3, ...(settings.daysBefore.length ? settings.daysBefore : [0]));
  const triggered: TriggeredSmartAlert[] = [];
  const seen = new Set<string>();

  for (let offset = -1; offset <= maxDayWindow; offset++) {
    const dateKey = addDaysToKey(todayKey, offset);
    const occurrences = getOccurrencesForDate(items, dateKey);

    for (const occ of occurrences) {
      if (occ.item.completed) continue;
      if (offset < 0 && occ.item.category !== ScheduleCategory.Assignment) continue;

      const eventTs = buildEventTimestamp(dateKey, occ.item.time, occ.item.category);
      const diffMs = eventTs - now.getTime();
      const minutesRemaining = Math.round(diffMs / 60000);

      // Overdue incomplete assignments within 24h
      if (minutesRemaining < 0) {
        if (occ.item.category === ScheduleCategory.Assignment) {
          const alertKey = `${occ.occurrenceId}_overdue`;
          if (!seen.has(alertKey)) {
            seen.add(alertKey);
            triggered.push({
              alertKey,
              item: occ.item,
              date: dateKey,
              ruleLabel: '마감 기한 경과',
              minutesRemaining,
              isOverdue: true,
            });
          }
        }
        continue;
      }

      // Check hour-based rules (e.g., N시간 전)
      const allowHourly =
        !settings.onlyHighForHourly || occ.item.importance === ImportanceLevel.High;

      let matchedRule: string | null = null;

      if (allowHourly && settings.hoursBefore.length > 0) {
        const sortedHours = [...settings.hoursBefore].sort((a, b) => a - b);
        for (const h of sortedHours) {
          if (minutesRemaining <= h * 60) {
            matchedRule = `${h}시간 전 알림`;
            break;
          }
        }
      }

      // Check day-based rules (e.g., N일 전)
      if (!matchedRule && settings.daysBefore.length > 0) {
        const sortedDays = [...settings.daysBefore].sort((a, b) => a - b);
        for (const d of sortedDays) {
          if (offset <= d) {
            matchedRule = d === 0 ? '당일 알림' : `${d}일 전 알림`;
            break;
          }
        }
      }

      if (matchedRule) {
        const alertKey = `${occ.occurrenceId}_${matchedRule}`;
        if (!seen.has(alertKey)) {
          seen.add(alertKey);
          triggered.push({
            alertKey,
            item: occ.item,
            date: dateKey,
            ruleLabel: matchedRule,
            minutesRemaining,
            isOverdue: false,
          });
        }
      }
    }
  }

  return triggered.sort((a, b) => a.minutesRemaining - b.minutesRemaining);
}
