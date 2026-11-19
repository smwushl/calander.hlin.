export enum ScheduleCategory {
  Assignment = 'assignment',
  Class = 'class',
  Appointment = 'appointment',
}

export enum ImportanceLevel {
  High = 'high',
  Medium = 'medium',
  Low = 'low',
}

export type ClassScheduleMode = 'single' | 'weekly';

export enum PriorityTier {
  Urgent = 'urgent',
  High = 'high',
  Medium = 'medium',
  Low = 'low',
}

export interface ScheduleItem {
  id: string;
  title: string;
  category: ScheduleCategory;
  /** YYYY-MM-DD (마감일 또는 시작 날짜) */
  date: string;
  /** HH:mm (예: "14:00") */
  time?: string;
  /** 수업 종료 시간 HH:mm (선택) */
  endTime?: string;
  importance: ImportanceLevel;
  /** 과목명 또는 장소/강의실 */
  locationOrCourse?: string;
  memo?: string;
  completed: boolean;
  /** 수업 일정 전용: 단발성(비정기) 또는 요일 반복 */
  classMode?: ClassScheduleMode;
  /** 반복 요일 (0: 일 ~ 6: 토) */
  repeatDays?: number[];
  /** 반복 종료 날짜 YYYY-MM-DD */
  repeatUntil?: string;
  /** 반복 수업 중 휴강 등으로 제외된 특정 날짜 */
  excludedDates?: string[];
  createdAt: string;
}

export interface CalendarOccurrence {
  occurrenceId: string;
  item: ScheduleItem;
  date: string;
  isRecurringInstance: boolean;
}

export interface ScheduleConflict {
  id: string;
  date: string;
  classItem: ScheduleItem;
  otherItem: ScheduleItem;
  reason: string;
}

export interface SmartAlertSettings {
  enabled: boolean;
  /** N일 전 알림 (예: [0, 1, 3]) */
  daysBefore: number[];
  /** N시간 전 알림 (예: [1, 3, 12]) */
  hoursBefore: number[];
  /** 중요도 '높음' 일정만 시간 단위 알림 받을지 여부 */
  onlyHighForHourly: boolean;
  /** 브라우저 데스크톱/모바일 푸시 알림 사용 */
  browserPushEnabled: boolean;
}

export interface TriggeredSmartAlert {
  alertKey: string;
  item: ScheduleItem;
  date: string;
  ruleLabel: string;
  minutesRemaining: number;
  isOverdue: boolean;
}

export interface TimetableExtractedClass {
  title: string;
  weekday: number;
  time: string;
  endTime: string;
  locationOrCourse?: string;
}

export type ActiveWorkspaceView = 'input' | 'calendar';
export type CalendarDisplayMode = 'month' | 'week';
