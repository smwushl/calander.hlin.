import { ImportanceLevel, PriorityTier, ScheduleCategory, ScheduleItem } from '../types/schedule';
import { getDayDiffFromToday, getTodayKey } from './dateUtils';

export interface PriorityEvaluation {
  tier: PriorityTier;
  /** Lower number = higher priority (1 is highest) */
  rank: number;
  label: string;
  reason: string;
  textClass: string;
  surfaceClass: string;
  calendarCellClass: string;
}

export function evaluateItemPriority(
  item: ScheduleItem,
  targetDate: string = item.date,
  todayKey: string = getTodayKey()
): PriorityEvaluation {
  if (item.completed) {
    return {
      tier: PriorityTier.Low,
      rank: 99,
      label: '완료',
      reason: '완료된 항목',
      textClass: 'text-slate-400',
      surfaceClass: 'border-slate-200 bg-slate-100 text-slate-400',
      calendarCellClass: 'border-slate-200 bg-slate-100 text-slate-400 line-through',
    };
  }

  const diff = getDayDiffFromToday(targetDate, todayKey);
  const isAssignment = item.category === ScheduleCategory.Assignment;

  // Score combines importance + deadline proximity
  let score = 0;
  if (item.importance === ImportanceLevel.High) score += 3;
  else if (item.importance === ImportanceLevel.Medium) score += 2;
  else score += 1;

  if (diff < 0 && isAssignment) score += 4;
  else if (diff === 0) score += 3;
  else if (diff === 1) score += 2;
  else if (diff <= 3) score += 1;

  if (score >= 5 || (diff <= 0 && item.importance === ImportanceLevel.High)) {
    return {
      tier: PriorityTier.Urgent,
      rank: 1,
      label: '긴급 우선',
      reason: diff < 0 ? '기한 경과' : diff === 0 ? '오늘 마감·일정' : '임박 + 중요도 높음',
      textClass: 'text-red-700',
      surfaceClass: 'border-red-300 bg-red-50 text-red-950',
      calendarCellClass:
        item.category === ScheduleCategory.Class
          ? 'border-red-300 bg-blue-50 text-blue-950 font-semibold'
          : 'border-red-300 bg-red-50 text-red-950 font-semibold',
    };
  }

  if (score >= 4) {
    return {
      tier: PriorityTier.High,
      rank: 2,
      label: '높은 우선',
      reason: diff <= 1 ? '내일까지 임박' : '중요도 높음',
      textClass: 'text-amber-700',
      surfaceClass: 'border-amber-300 bg-amber-50 text-amber-950',
      calendarCellClass:
        item.category === ScheduleCategory.Assignment
          ? 'border-rose-300 bg-rose-50 text-rose-900'
          : item.category === ScheduleCategory.Class
          ? 'border-blue-300 bg-blue-50 text-blue-900'
          : 'border-amber-300 bg-amber-50 text-amber-950',
    };
  }

  if (score >= 3) {
    return {
      tier: PriorityTier.Medium,
      rank: 3,
      label: '보통',
      reason: '일반 우선순위',
      textClass: 'text-slate-700',
      surfaceClass: 'border-slate-200 bg-white text-slate-900',
      calendarCellClass:
        item.category === ScheduleCategory.Assignment
          ? 'border-rose-200 bg-rose-50/70 text-rose-900'
          : item.category === ScheduleCategory.Class
          ? 'border-blue-200 bg-blue-50/80 text-blue-900'
          : 'border-emerald-200 bg-emerald-50/80 text-emerald-900',
    };
  }

  return {
    tier: PriorityTier.Low,
    rank: 4,
    label: '여유',
    reason: '기한 여유',
    textClass: 'text-slate-500',
    surfaceClass: 'border-slate-200 bg-slate-50/80 text-slate-700',
    calendarCellClass:
      item.category === ScheduleCategory.Assignment
        ? 'border-rose-100 bg-rose-50/40 text-rose-800'
        : item.category === ScheduleCategory.Class
        ? 'border-blue-100 bg-blue-50/40 text-blue-800'
        : 'border-emerald-100 bg-emerald-50/40 text-emerald-800',
  };
}
