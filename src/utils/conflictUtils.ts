import { ScheduleCategory, ScheduleConflict, ScheduleItem } from '../types/schedule';
import { addDaysToKey, getOccurrencesForDate, getTodayKey } from './dateUtils';

function toMinutes(timeStr?: string): number | null {
  if (!timeStr) return null;
  const parts = timeStr.split(':').map(Number);
  if (parts.length < 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) return null;
  return parts[0] * 60 + parts[1];
}

function getTimeWindow(item: ScheduleItem): { start: number; end: number } | null {
  const start = toMinutes(item.time);
  if (start === null) return null;

  if (item.category === ScheduleCategory.Assignment) {
    // Assignment deadline conflicts with a class if it falls inside the class or within 15 min of it
    return { start: Math.max(0, start - 15), end: start };
  }

  const explicitEnd = toMinutes(item.endTime);
  if (explicitEnd !== null && explicitEnd > start) {
    return { start, end: explicitEnd };
  }

  const defaultDuration = item.category === ScheduleCategory.Class ? 90 : 60;
  return { start, end: start + defaultDuration };
}

function windowsOverlap(a: { start: number; end: number }, b: { start: number; end: number }): boolean {
  return a.start < b.end && b.start < a.end;
}

export function findConflictsForDate(items: ScheduleItem[], dateKey: string): ScheduleConflict[] {
  const occurrences = getOccurrencesForDate(items, dateKey).filter((o) => !o.item.completed);
  const classes = occurrences.filter((o) => o.item.category === ScheduleCategory.Class);
  if (classes.length === 0) return [];

  const conflicts: ScheduleConflict[] = [];
  const seenPairs = new Set<string>();

  for (const clsOcc of classes) {
    const clsWindow = getTimeWindow(clsOcc.item);
    if (!clsWindow) continue;

    for (const otherOcc of occurrences) {
      if (clsOcc.item.id === otherOcc.item.id) continue;

      const pairKey = [clsOcc.item.id, otherOcc.item.id].sort().join('::');
      if (seenPairs.has(pairKey)) continue;

      const otherWindow = getTimeWindow(otherOcc.item);
      if (!otherWindow) continue;

      if (windowsOverlap(clsWindow, otherWindow)) {
        seenPairs.add(pairKey);
        const reason =
          otherOcc.item.category === ScheduleCategory.Assignment
            ? `수업(${clsOcc.item.time ?? ''}${clsOcc.item.endTime ? '~' + clsOcc.item.endTime : ''}) 중 과제 마감(${otherOcc.item.time})`
            : otherOcc.item.category === ScheduleCategory.Class
            ? `동일 시간대 수업 겹침 (${clsOcc.item.time} / ${otherOcc.item.time})`
            : `수업(${clsOcc.item.time ?? ''}${clsOcc.item.endTime ? '~' + clsOcc.item.endTime : ''})과 약속 시간(${otherOcc.item.time}) 겹침`;

        conflicts.push({
          id: `${dateKey}__${pairKey}`,
          date: dateKey,
          classItem: clsOcc.item,
          otherItem: otherOcc.item,
          reason,
        });
      }
    }
  }

  return conflicts;
}

export function findAllUpcomingConflicts(
  items: ScheduleItem[],
  todayKey: string = getTodayKey(),
  daysAhead: number = 21
): ScheduleConflict[] {
  const all: ScheduleConflict[] = [];
  for (let offset = 0; offset <= daysAhead; offset++) {
    const dateKey = addDaysToKey(todayKey, offset);
    all.push(...findConflictsForDate(items, dateKey));
  }
  return all;
}

export function previewConflictsForCandidate(
  existingItems: ScheduleItem[],
  candidate: Omit<ScheduleItem, 'id' | 'createdAt' | 'completed'>
): ScheduleConflict[] {
  const tempItem: ScheduleItem = {
    ...candidate,
    id: '__candidate_preview__',
    completed: false,
    createdAt: new Date().toISOString(),
  };

  const combined = [...existingItems, tempItem];
  const todayKey = getTodayKey();
  const checkDays = candidate.classMode === 'weekly' ? 14 : 0;

  if (checkDays === 0) {
    return findConflictsForDate(combined, candidate.date).filter(
      (c) => c.classItem.id === tempItem.id || c.otherItem.id === tempItem.id
    );
  }

  const results: ScheduleConflict[] = [];
  const seen = new Set<string>();
  for (let offset = 0; offset <= 14; offset++) {
    const key = addDaysToKey(todayKey, offset);
    const dayConflicts = findConflictsForDate(combined, key).filter(
      (c) => c.classItem.id === tempItem.id || c.otherItem.id === tempItem.id
    );
    for (const c of dayConflicts) {
      const uniqueKey = `${c.classItem.title}_${c.otherItem.title}_${c.date}`;
      if (!seen.has(uniqueKey)) {
        seen.add(uniqueKey);
        results.push(c);
      }
    }
  }
  return results;
}
