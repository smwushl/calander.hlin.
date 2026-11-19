import { ImportanceLevel, ScheduleCategory, ScheduleItem } from '../types/schedule';
import { addDaysToKey, getTodayKey, toDateKey } from './dateUtils';

export interface ParsedScheduleDraft {
  title: string;
  category: ScheduleCategory;
  date: string;
  time?: string;
  endTime?: string;
  importance: ImportanceLevel;
  locationOrCourse?: string;
  classMode?: 'single' | 'weekly';
  repeatDays?: number[];
  rawText: string;
}

const WEEKDAY_MAP: Record<string, number> = {
  일: 0,
  일요일: 0,
  월: 1,
  월요일: 1,
  화: 2,
  화요일: 2,
  수: 3,
  수요일: 3,
  목: 4,
  목요일: 4,
  금: 5,
  금요일: 5,
  토: 6,
  토요일: 6,
};

const ASSIGNMENT_KEYWORDS = [
  '과제',
  '레포트',
  '리포트',
  '제출',
  '마감',
  '보고서',
  '에세이',
  '발표자료',
  'ppt',
  '퀴즈',
  '시험',
  '중간고사',
  '기말고사',
  '프로젝트',
  '코딩',
  '숙제',
  '논문',
  '실험보고서',
];

const CLASS_KEYWORDS = [
  '수업',
  '강의',
  '보강',
  '특강',
  '세미나',
  '실습',
  '실험',
  '교시',
  '전공',
  '교양',
  '학점',
  '랩미팅',
  '튜토리얼',
];

const APPOINTMENT_KEYWORDS = [
  '약속',
  '모임',
  '식사',
  '저녁',
  '점심',
  '아침식사',
  '카페',
  '미팅',
  '회의',
  '팀플',
  '동아리',
  '알바',
  '아르바이트',
  '병원',
  '치과',
  '생일',
  '만남',
  '스터디',
  '영화',
  '술',
  '운동',
  '헬스',
];

function detectImportance(text: string): { importance: ImportanceLevel; cleaned: string } {
  let cleaned = text;
  let importance = ImportanceLevel.Medium;

  const highRegex = /(매우\s*중요|중요도\s*[:：]?\s*높음|중요함|중요|긴급|급함|필수|!!!|꼭)/g;
  const lowRegex = /(중요도\s*[:：]?\s*낮음|여유|가볍게|천천히|덜\s*중요)/g;
  const mediumRegex = /(중요도\s*[:：]?\s*보통)/g;

  if (highRegex.test(cleaned)) {
    importance = ImportanceLevel.High;
    cleaned = cleaned.replace(highRegex, ' ');
  } else if (lowRegex.test(cleaned)) {
    importance = ImportanceLevel.Low;
    cleaned = cleaned.replace(lowRegex, ' ');
  } else if (mediumRegex.test(cleaned)) {
    importance = ImportanceLevel.Medium;
    cleaned = cleaned.replace(mediumRegex, ' ');
  }

  return { importance, cleaned };
}

function detectCategory(text: string): ScheduleCategory {
  const lower = text.toLowerCase();

  for (const kw of ASSIGNMENT_KEYWORDS) {
    if (lower.includes(kw)) return ScheduleCategory.Assignment;
  }
  for (const kw of CLASS_KEYWORDS) {
    if (lower.includes(kw)) return ScheduleCategory.Class;
  }
  for (const kw of APPOINTMENT_KEYWORDS) {
    if (lower.includes(kw)) return ScheduleCategory.Appointment;
  }

  return ScheduleCategory.Assignment;
}

function extractTime(text: string): { time?: string; endTime?: string; cleaned: string } {
  let cleaned = text;
  let time: string | undefined;
  let endTime: string | undefined;

  // Range like "14:00~16:00" or "14시~16시"
  const rangeColon = cleaned.match(/(\d{1,2}):(\d{2})\s*[~\-]\s*(\d{1,2}):(\d{2})/);
  if (rangeColon) {
    const h1 = String(Math.min(23, Number(rangeColon[1]))).padStart(2, '0');
    const m1 = String(Math.min(59, Number(rangeColon[2]))).padStart(2, '0');
    const h2 = String(Math.min(23, Number(rangeColon[3]))).padStart(2, '0');
    const m2 = String(Math.min(59, Number(rangeColon[4]))).padStart(2, '0');
    time = `${h1}:${m1}`;
    endTime = `${h2}:${m2}`;
    cleaned = cleaned.replace(rangeColon[0], ' ');
    return { time, endTime, cleaned };
  }

  // Korean time like "오후 3시 30분", "오전 10시", "저녁 7시 반", "15시"
  const koTimeRegex = /(오전|오후|아침|점심|저녁|밤)?\s*(\d{1,2})\s*시(?:\s*(\d{1,2})\s*분|\s*반)?(?:\s*까지)?/;
  const koMatch = cleaned.match(koTimeRegex);
  if (koMatch) {
    const meridiem = koMatch[1];
    let hour = Number(koMatch[2]);
    let minute = 0;

    if (koMatch[3]) {
      minute = Number(koMatch[3]);
    } else if (koMatch[0].includes('반')) {
      minute = 30;
    }

    if (meridiem === '오후' || meridiem === '저녁' || meridiem === '밤') {
      if (hour < 12) hour += 12;
    } else if (meridiem === '오전' || meridiem === '아침') {
      if (hour === 12) hour = 0;
    } else if (meridiem === '점심') {
      if (hour < 11) hour += 12;
    }

    if (hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59) {
      time = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
      cleaned = cleaned.replace(koMatch[0], ' ');
      return { time, cleaned };
    }
  }

  // HH:MM format
  const colonMatch = cleaned.match(/\b(\d{1,2}):(\d{2})\b/);
  if (colonMatch) {
    const hour = Number(colonMatch[1]);
    const minute = Number(colonMatch[2]);
    if (hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59) {
      time = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
      cleaned = cleaned.replace(colonMatch[0], ' ');
    }
  }

  return { time, endTime, cleaned };
}

function extractDateAndRecurrence(
  text: string,
  baseDate: Date
): { date: string; repeatDays?: number[]; classMode?: 'single' | 'weekly'; cleaned: string } {
  let cleaned = text;
  const todayKey = toDateKey(baseDate);

  // Check weekly repeat pattern: "매주 월,수" or "매주 화요일"
  const weeklyMatch = cleaned.match(/매주\s*([월화수목금토일](?:요일)?(?:\s*[,·/]\s*[월화수목금토일](?:요일)?)*)/);
  if (weeklyMatch) {
    const dayTokens = weeklyMatch[1]
      .split(/[,·/\s]+/)
      .map((t) => t.trim())
      .filter(Boolean);
    const repeatDays = Array.from(
      new Set(
        dayTokens
          .map((token) => WEEKDAY_MAP[token] ?? WEEKDAY_MAP[token.charAt(0)])
          .filter((d): d is number => d !== undefined)
      )
    ).sort((a, b) => a - b);

    cleaned = cleaned.replace(weeklyMatch[0], ' ');
    if (repeatDays.length > 0) {
      return {
        date: todayKey,
        classMode: 'weekly',
        repeatDays,
        cleaned,
      };
    }
  }

  // Explicit YYYY-MM-DD or YYYY.MM.DD
  const fullIsoMatch = cleaned.match(/(\d{4})[-./](\d{1,2})[-./](\d{1,2})/);
  if (fullIsoMatch) {
    const y = Number(fullIsoMatch[1]);
    const m = Number(fullIsoMatch[2]);
    const d = Number(fullIsoMatch[3]);
    const dt = new Date(y, m - 1, d);
    if (!Number.isNaN(dt.getTime())) {
      cleaned = cleaned.replace(fullIsoMatch[0], ' ');
      return { date: toDateKey(dt), cleaned };
    }
  }

  // Korean "M월 D일"
  const koDateMatch = cleaned.match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일(?:\s*까지)?/);
  if (koDateMatch) {
    const m = Number(koDateMatch[1]);
    const d = Number(koDateMatch[2]);
    let y = baseDate.getFullYear();
    const candidate = new Date(y, m - 1, d);
    // If more than 60 days in the past, assume next year
    if (candidate.getTime() < baseDate.getTime() - 60 * 86400000) {
      y += 1;
    }
    const finalDt = new Date(y, m - 1, d);
    cleaned = cleaned.replace(koDateMatch[0], ' ');
    return { date: toDateKey(finalDt), cleaned };
  }

  // Slash or dot MM/DD
  const slashMatch = cleaned.match(/\b(\d{1,2})[/.](\d{1,2})\b/);
  if (slashMatch) {
    const m = Number(slashMatch[1]);
    const d = Number(slashMatch[2]);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      let y = baseDate.getFullYear();
      const candidate = new Date(y, m - 1, d);
      if (candidate.getTime() < baseDate.getTime() - 60 * 86400000) {
        y += 1;
      }
      cleaned = cleaned.replace(slashMatch[0], ' ');
      return { date: toDateKey(new Date(y, m - 1, d)), cleaned };
    }
  }

  // Relative days
  if (/글피/.test(cleaned)) {
    cleaned = cleaned.replace(/글피(?:까지)?/g, ' ');
    return { date: addDaysToKey(todayKey, 3), cleaned };
  }
  if (/모레/.test(cleaned)) {
    cleaned = cleaned.replace(/모레(?:까지)?/g, ' ');
    return { date: addDaysToKey(todayKey, 2), cleaned };
  }
  if (/내일/.test(cleaned)) {
    cleaned = cleaned.replace(/내일(?:까지)?/g, ' ');
    return { date: addDaysToKey(todayKey, 1), cleaned };
  }
  if (/오늘/.test(cleaned)) {
    cleaned = cleaned.replace(/오늘(?:까지)?/g, ' ');
    return { date: todayKey, cleaned };
  }

  // Next week / this week weekday: "다음주 금요일", "이번주 수요일", "금요일"
  const weekdayRegex = /(이번\s*주|다음\s*주)?\s*(월요일|화요일|수요일|목요일|금요일|토요일|일요일|[월화수목금토일]요일)/;
  const weekdayMatch = cleaned.match(weekdayRegex);
  if (weekdayMatch) {
    const weekPrefix = weekdayMatch[1]?.replace(/\s+/g, '');
    const targetDay = WEEKDAY_MAP[weekdayMatch[2]];
    const currentDay = baseDate.getDay();

    let offset = targetDay - currentDay;
    if (weekPrefix === '다음주') {
      offset = 7 - currentDay + targetDay;
    } else if (weekPrefix === '이번주') {
      offset = targetDay - currentDay;
    } else {
      if (offset < 0) offset += 7;
    }

    cleaned = cleaned.replace(weekdayMatch[0], ' ');
    return { date: addDaysToKey(todayKey, offset), cleaned };
  }

  // Bare day like "25일" or "25일까지"
  const bareDayMatch = cleaned.match(/(\d{1,2})\s*일(?:\s*까지)?/);
  if (bareDayMatch) {
    const d = Number(bareDayMatch[1]);
    if (d >= 1 && d <= 31) {
      let dt = new Date(baseDate.getFullYear(), baseDate.getMonth(), d);
      if (dt.getDate() === d) {
        if (toDateKey(dt) < todayKey) {
          dt = new Date(baseDate.getFullYear(), baseDate.getMonth() + 1, d);
        }
        cleaned = cleaned.replace(bareDayMatch[0], ' ');
        return { date: toDateKey(dt), cleaned };
      }
    }
  }

  return { date: todayKey, cleaned };
}

function extractLocationOrCourse(text: string): { locationOrCourse?: string; cleaned: string } {
  let cleaned = text;
  // Detect room numbers like "302호", "공학관 401호", "N1동 201호"
  const roomMatch = cleaned.match(/([가-힣A-Za-z0-9]*관\s*\d{2,4}호|\d{3,4}호)/);
  if (roomMatch) {
    cleaned = cleaned.replace(roomMatch[0], ' ');
    return { locationOrCourse: roomMatch[0].trim(), cleaned };
  }
  return { cleaned };
}

export function parseKoreanFreeformLine(rawInput: string, baseDate: Date = new Date()): ParsedScheduleDraft | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  const category = detectCategory(trimmed);
  const { importance, cleaned: step1 } = detectImportance(trimmed);
  const { date, repeatDays, classMode, cleaned: step2 } = extractDateAndRecurrence(step1, baseDate);
  const { time, endTime, cleaned: step3 } = extractTime(step2);
  const { locationOrCourse, cleaned: step4 } = extractLocationOrCourse(step3);

  const cleanedTitle = step4
    .replace(/\b(까지|마감|예정|있음)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[,.\-:/\s]+|[,.\-:/\s]+$/g, '')
    .trim();

  const title = cleanedTitle || trimmed;

  return {
    title,
    category,
    date,
    time,
    endTime,
    importance,
    locationOrCourse,
    classMode: category === ScheduleCategory.Class ? classMode ?? 'single' : undefined,
    repeatDays,
    rawText: trimmed,
  };
}

export function parseKoreanMultiLine(rawText: string, baseDate: Date = new Date()): ParsedScheduleDraft[] {
  return rawText
    .split(/\n+/)
    .map((line) => line.replace(/^[-*•\d.)\s]+/, '').trim())
    .filter(Boolean)
    .map((line) => parseKoreanFreeformLine(line, baseDate))
    .filter((item): item is ParsedScheduleDraft => item !== null);
}

export function draftToScheduleItem(draft: ParsedScheduleDraft): ScheduleItem {
  return {
    id: `sch_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    title: draft.title,
    category: draft.category,
    date: draft.date,
    time: draft.time,
    endTime: draft.endTime,
    importance: draft.importance,
    locationOrCourse: draft.locationOrCourse,
    completed: false,
    classMode: draft.classMode,
    repeatDays: draft.repeatDays,
    repeatUntil:
      draft.classMode === 'weekly' ? addDaysToKey(getTodayKey(), 60) : undefined,
    createdAt: new Date().toISOString(),
  };
}
