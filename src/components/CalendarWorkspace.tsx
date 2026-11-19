import {
  AlertTriangle,
  Bell,
  BookOpen,
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Coffee,
  ExternalLink,
  Pencil,
  Plus,
  SlidersHorizontal,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import {
  CalendarDisplayMode,
  ImportanceLevel,
  PriorityTier,
  ScheduleCategory,
  ScheduleItem,
  SmartAlertSettings,
} from '../types/schedule';
import { buildGoogleCalendarUrl } from '../utils/calendarExport';
import { findAllUpcomingConflicts, findConflictsForDate } from '../utils/conflictUtils';
import {
  addDaysToKey,
  formatDDayLabel,
  formatKoreanDateFull,
  formatKoreanDateShort,
  getCategoryLabel,
  getImportanceLabel,
  getMonthCalendarDays,
  getOccurrencesForDate,
  getTodayKey,
  getWeekDays,
  getWeekdayNameKo,
  parseDateKey,
} from '../utils/dateUtils';
import { evaluateItemPriority } from '../utils/priorityUtils';
import { evaluateTriggeredAlerts } from '../utils/smartAlertUtils';

interface CalendarWorkspaceProps {
  items: ScheduleItem[];
  alertSettings: SmartAlertSettings;
  onAddItems: (newItems: ScheduleItem[]) => void;
  onToggleComplete: (id: string) => void;
  onEditItem: (item: ScheduleItem) => void;
  onDeleteItem: (id: string) => void;
  onExcludeRecurringDate: (itemId: string, dateKey: string) => void;
  onGoToInput: () => void;
  onOpenAlertSettings: () => void;
  onOpenPhoneSync: () => void;
}

const WEEKDAY_HEADERS = ['일', '월', '화', '수', '목', '금', '토'];

export function CalendarWorkspace({
  items,
  alertSettings,
  onAddItems,
  onToggleComplete,
  onEditItem,
  onDeleteItem,
  onExcludeRecurringDate,
  onGoToInput,
  onOpenAlertSettings,
  onOpenPhoneSync,
}: CalendarWorkspaceProps) {
  const todayKey = getTodayKey();
  const todayDateObj = parseDateKey(todayKey);

  const [viewYear, setViewYear] = useState(todayDateObj.getFullYear());
  const [viewMonth, setViewMonth] = useState(todayDateObj.getMonth());
  const [selectedDateKey, setSelectedDateKey] = useState(todayKey);
  const [displayMode, setDisplayMode] = useState<CalendarDisplayMode>('month');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ScheduleCategory>('all');

  // Quick inline add on selected date
  const [quickTitle, setQuickTitle] = useState('');
  const [quickCategory, setQuickCategory] = useState<ScheduleCategory>(ScheduleCategory.Assignment);
  const [quickTime, setQuickTime] = useState('18:00');
  const [quickImportance, setQuickImportance] = useState<ImportanceLevel>(ImportanceLevel.Medium);

  // Today's briefing data ("오늘 일정 안내")
  const todayOccurrences = useMemo(() => getOccurrencesForDate(items, todayKey), [items, todayKey]);
  const todayClasses = useMemo(
    () => todayOccurrences.filter((o) => o.item.category === ScheduleCategory.Class),
    [todayOccurrences]
  );
  const todayAssignments = useMemo(
    () => todayOccurrences.filter((o) => o.item.category === ScheduleCategory.Assignment),
    [todayOccurrences]
  );
  const todayAppointments = useMemo(
    () => todayOccurrences.filter((o) => o.item.category === ScheduleCategory.Appointment),
    [todayOccurrences]
  );

  const todayConflicts = useMemo(() => findConflictsForDate(items, todayKey), [items, todayKey]);
  const upcomingConflicts = useMemo(() => findAllUpcomingConflicts(items, todayKey, 21), [items, todayKey]);

  const triggeredAlerts = useMemo(
    () => evaluateTriggeredAlerts(items, alertSettings),
    [items, alertSettings]
  );

  const upcomingAssignments = useMemo(
    () =>
      triggeredAlerts.filter(
        (a) => a.item.category === ScheduleCategory.Assignment && a.date !== todayKey
      ),
    [triggeredAlerts, todayKey]
  );

  const filteredItems = useMemo(() => {
    if (categoryFilter === 'all') return items;
    return items.filter((item) => item.category === categoryFilter);
  }, [items, categoryFilter]);

  const monthCells = useMemo(
    () => getMonthCalendarDays(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const weekDays = useMemo(() => getWeekDays(selectedDateKey), [selectedDateKey]);

  const selectedDayOccurrences = useMemo(() => {
    const raw = getOccurrencesForDate(filteredItems, selectedDateKey);
    return [...raw].sort((a, b) => {
      if (a.item.completed !== b.item.completed) return a.item.completed ? 1 : -1;
      const pa = evaluateItemPriority(a.item, selectedDateKey, todayKey);
      const pb = evaluateItemPriority(b.item, selectedDateKey, todayKey);
      if (pa.rank !== pb.rank) return pa.rank - pb.rank;
      return (a.item.time ?? '23:59').localeCompare(b.item.time ?? '23:59');
    });
  }, [filteredItems, selectedDateKey, todayKey]);

  const selectedDayConflicts = useMemo(
    () => findConflictsForDate(items, selectedDateKey),
    [items, selectedDateKey]
  );

  const handlePrevPeriod = () => {
    if (displayMode === 'month') {
      if (viewMonth === 0) {
        setViewYear((y) => y - 1);
        setViewMonth(11);
      } else {
        setViewMonth((m) => m - 1);
      }
    } else {
      const prevWeekDate = addDaysToKey(selectedDateKey, -7);
      setSelectedDateKey(prevWeekDate);
      const dt = parseDateKey(prevWeekDate);
      setViewYear(dt.getFullYear());
      setViewMonth(dt.getMonth());
    }
  };

  const handleNextPeriod = () => {
    if (displayMode === 'month') {
      if (viewMonth === 11) {
        setViewYear((y) => y + 1);
        setViewMonth(0);
      } else {
        setViewMonth((m) => m + 1);
      }
    } else {
      const nextWeekDate = addDaysToKey(selectedDateKey, 7);
      setSelectedDateKey(nextWeekDate);
      const dt = parseDateKey(nextWeekDate);
      setViewYear(dt.getFullYear());
      setViewMonth(dt.getMonth());
    }
  };

  const handleJumpToday = () => {
    const dt = parseDateKey(todayKey);
    setViewYear(dt.getFullYear());
    setViewMonth(dt.getMonth());
    setSelectedDateKey(todayKey);
  };

  const handleQuickAddOnDate = (e: FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    const newItem: ScheduleItem = {
      id: `sch_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      title: quickTitle.trim(),
      category: quickCategory,
      date: selectedDateKey,
      time: quickTime || undefined,
      importance: quickImportance,
      classMode: quickCategory === ScheduleCategory.Class ? 'single' : undefined,
      completed: false,
      createdAt: new Date().toISOString(),
    };
    onAddItems([newItem]);
    setQuickTitle('');
  };

  return (
    <main className="mx-auto max-w-[1400px] space-y-6 px-6 py-8">
      {/* Top Briefing Above Calendar: 오늘 일정 안내 */}
      <section
        id="today-briefing"
        aria-labelledby="today-briefing-heading"
        className="rounded-xl border border-slate-200 bg-white"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div>
            <div className="flex flex-wrap items-baseline gap-3">
              <h1 id="today-briefing-heading" className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                오늘 일정 안내
              </h1>
              <span className="font-mono-num text-sm font-medium text-slate-500">
                {formatKoreanDateFull(todayKey)}
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              오늘 수업{' '}
              <span className="font-mono-num font-semibold text-blue-700">{todayClasses.length}건</span>
              <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
              오늘 마감 과제{' '}
              <span className="font-mono-num font-semibold text-rose-700">{todayAssignments.length}건</span>
              <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
              수업 외 약속{' '}
              <span className="font-mono-num font-semibold text-emerald-700">{todayAppointments.length}건</span>
              {todayConflicts.length > 0 && (
                <>
                  <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
                  <span className="font-semibold text-amber-700">시간 겹침 {todayConflicts.length}건</span>
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenAlertSettings}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
              <span>알림 설정 (N일/N시간 전)</span>
            </button>
            <button
              type="button"
              onClick={onOpenPhoneSync}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Smartphone className="h-3.5 w-3.5 shrink-0" />
              <span>핸드폰 연동 (.ics)</span>
            </button>
            <button
              type="button"
              onClick={onGoToInput}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" />
              <span>새 일정·시간표 추가</span>
            </button>
          </div>
        </div>

        {/* Today's Time Conflict Alert inside Briefing */}
        {todayConflicts.length > 0 && (
          <div className="border-b border-amber-200 bg-amber-50 px-6 py-3 text-xs text-amber-950">
            <div className="flex flex-wrap items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0" />
              <span className="font-bold">오늘 수업 시간과 겹치는 일정이 있습니다:</span>
              {todayConflicts.map((c) => (
                <span key={c.id} className="font-medium">
                  [{c.classItem.title} ↔ {c.otherItem.title}: {c.reason}]
                </span>
              ))}
            </div>
          </div>
        )}

        {/* 3-Column Briefing */}
        <div className="grid grid-cols-1 divide-y divide-slate-200 lg:grid-cols-3 lg:divide-x lg:divide-y-0">
          {/* 1. 오늘의 수업 */}
          <div className="p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-blue-600 shrink-0" />
                <h2 className="text-sm font-bold text-slate-900">오늘의 수업</h2>
              </div>
              <span className="font-mono-num text-xs font-semibold text-blue-700">{todayClasses.length}건</span>
            </div>

            {todayClasses.length === 0 ? (
              <p className="text-sm text-slate-500">오늘 예정된 수업이 없습니다.</p>
            ) : (
              <ul className="space-y-2.5">
                {todayClasses.map((occ) => (
                  <li key={occ.occurrenceId} className="flex items-start justify-between gap-2 text-sm">
                    <div className="min-w-0">
                      <p className={`font-semibold ${occ.item.completed ? 'text-slate-400 line-through' : 'text-slate-900'}`}>
                        {occ.item.title}
                      </p>
                      <p className="text-xs text-slate-500">
                        <span className="font-mono-num">
                          {occ.item.time ?? '시간 미정'}
                          {occ.item.endTime ? ` ~ ${occ.item.endTime}` : ''}
                        </span>
                        {occ.item.locationOrCourse && (
                          <>
                            <span className="mx-1" aria-hidden="true">·</span>
                            <span>{occ.item.locationOrCourse}</span>
                          </>
                        )}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleComplete(occ.item.id)}
                      aria-label={`${occ.item.title} 출석/완료 표시`}
                      className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                        occ.item.completed
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-slate-300 text-transparent hover:border-blue-600'
                      }`}
                    >
                      <Check className="h-3 w-3" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* 2. 오늘 과제 제출 */}
          <div className="p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ClipboardCheck className="h-4 w-4 text-rose-600 shrink-0" />
                <h2 className="text-sm font-bold text-slate-900">오늘 과제 제출</h2>
              </div>
              <span className="font-mono-num text-xs font-semibold text-rose-700">{todayAssignments.length}건</span>
            </div>

            {todayAssignments.length === 0 ? (
              <p className="text-sm text-slate-500">오늘 마감인 과제가 없습니다.</p>
            ) : (
              <ul className="space-y-2.5">
                {todayAssignments.map((occ) => {
                  const priority = evaluateItemPriority(occ.item, todayKey, todayKey);
                  return (
                    <li key={occ.occurrenceId} className="flex items-start justify-between gap-2 text-sm">
                      <div className="min-w-0">
                        <p className={`font-semibold ${occ.item.completed ? 'text-slate-400 line-through' : 'text-slate-900'}`}>
                          {occ.item.title}
                        </p>
                        <p className="text-xs text-slate-500">
                          <span className={`font-semibold ${priority.textClass}`}>{priority.label}</span>
                          <span className="mx-1" aria-hidden="true">·</span>
                          <span className="font-mono-num text-rose-600">
                            {occ.item.time ? `${occ.item.time} 마감` : '오늘 마감'}
                          </span>
                          {occ.item.locationOrCourse && (
                            <>
                              <span className="mx-1" aria-hidden="true">·</span>
                              <span>{occ.item.locationOrCourse}</span>
                            </>
                          )}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleComplete(occ.item.id)}
                        aria-label={`${occ.item.title} 제출 완료 표시`}
                        className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                          occ.item.completed
                            ? 'border-rose-600 bg-rose-600 text-white'
                            : 'border-slate-300 text-transparent hover:border-rose-600'
                        }`}
                      >
                        <Check className="h-3 w-3" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            {upcomingAssignments.length > 0 && (
              <div className="mt-3 border-t border-slate-100 pt-2.5">
                <p className="text-xs font-semibold text-amber-700">
                  임박 과제: {upcomingAssignments[0].item.title} (
                  <span className="font-mono-num">{formatDDayLabel(upcomingAssignments[0].date, todayKey)}</span> ·{' '}
                  {upcomingAssignments[0].ruleLabel})
                </p>
              </div>
            )}
          </div>

          {/* 3. 수업 이외의 약속 */}
          <div className="p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Coffee className="h-4 w-4 text-emerald-700 shrink-0" />
                <h2 className="text-sm font-bold text-slate-900">수업 이외의 약속</h2>
              </div>
              <span className="font-mono-num text-xs font-semibold text-emerald-700">
                {todayAppointments.length}건
              </span>
            </div>

            {todayAppointments.length === 0 ? (
              <p className="text-sm text-slate-500">오늘 수업 이외의 약속은 없습니다.</p>
            ) : (
              <ul className="space-y-2.5">
                {todayAppointments.map((occ) => (
                  <li key={occ.occurrenceId} className="flex items-start justify-between gap-2 text-sm">
                    <div className="min-w-0">
                      <p className={`font-semibold ${occ.item.completed ? 'text-slate-400 line-through' : 'text-slate-900'}`}>
                        {occ.item.title}
                      </p>
                      <p className="text-xs text-slate-500">
                        <span className="font-mono-num">{occ.item.time ?? '시간 미정'}</span>
                        {occ.item.locationOrCourse && (
                          <>
                            <span className="mx-1" aria-hidden="true">·</span>
                            <span>{occ.item.locationOrCourse}</span>
                          </>
                        )}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleComplete(occ.item.id)}
                      aria-label={`${occ.item.title} 완료 표시`}
                      className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                        occ.item.completed
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-slate-300 text-transparent hover:border-emerald-600'
                      }`}
                    >
                      <Check className="h-3 w-3" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* Smart Imminent Alerts + Schedule Conflicts Strip */}
      {(triggeredAlerts.length > 0 || upcomingConflicts.length > 0) && (
        <section
          id="imminent-alerts"
          className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/60 px-5 py-3.5"
        >
          {triggeredAlerts.length > 0 && (
            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Bell className="h-4 w-4 text-amber-700 shrink-0" />
                  <h2 className="text-sm font-bold text-amber-950">
                    스마트 미리알림 (<span className="font-mono-num">{triggeredAlerts.length}</span>건)
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={onOpenAlertSettings}
                  className="text-xs font-semibold text-amber-900 underline underline-offset-2 hover:text-amber-950"
                >
                  알림 시점 조정 ({alertSettings.daysBefore.map((d) => (d === 0 ? '당일' : `${d}일전`)).join(', ')} ·{' '}
                  {alertSettings.hoursBefore.map((h) => `${h}시간전`).join(', ')})
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {triggeredAlerts.map((alert) => {
                  const priority = evaluateItemPriority(alert.item, alert.date, todayKey);
                  return (
                    <button
                      key={alert.alertKey}
                      type="button"
                      onClick={() => {
                        setSelectedDateKey(alert.date);
                        const dt = parseDateKey(alert.date);
                        setViewYear(dt.getFullYear());
                        setViewMonth(dt.getMonth());
                      }}
                      className="inline-flex items-center gap-2 rounded-lg border border-amber-200 bg-white px-3 py-1.5 text-xs text-slate-800 transition-colors hover:border-amber-400"
                    >
                      <span
                        className={`font-mono-num font-bold ${
                          priority.tier === PriorityTier.Urgent ? 'text-red-600' : 'text-amber-700'
                        }`}
                      >
                        {formatDDayLabel(alert.date, todayKey)}
                      </span>
                      <span className={`font-semibold ${priority.textClass}`}>{priority.label}</span>
                      <span className="font-semibold text-slate-900">{alert.item.title}</span>
                      <span className="text-slate-500">{alert.ruleLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {upcomingConflicts.length > 0 && (
            <div className={triggeredAlerts.length > 0 ? 'border-t border-amber-200/80 pt-2.5' : ''}>
              <div className="mb-1.5 flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-red-600 shrink-0" />
                <h2 className="text-xs font-bold text-slate-900">
                  수업 시간 겹침 미리알림 ({upcomingConflicts.length}건)
                </h2>
              </div>
              <div className="flex flex-wrap gap-2">
                {upcomingConflicts.slice(0, 6).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setSelectedDateKey(c.date);
                      const dt = parseDateKey(c.date);
                      setViewYear(dt.getFullYear());
                      setViewMonth(dt.getMonth());
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1 text-xs text-slate-800 hover:border-red-400"
                  >
                    <span className="font-mono-num font-semibold text-red-600">
                      {formatKoreanDateShort(c.date)}
                    </span>
                    <span className="font-semibold">{c.classItem.title}</span>
                    <span className="text-slate-400">↔</span>
                    <span className="font-semibold">{c.otherItem.title}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Main Calendar + Selected Date Inspector */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white lg:col-span-8 xl:col-span-9">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-5 py-4">
            <div className="flex items-center gap-3">
              <h2 className="font-mono-num text-lg font-bold text-slate-900">
                {displayMode === 'month'
                  ? `${viewYear}년 ${viewMonth + 1}월`
                  : `${formatKoreanDateShort(weekDays[0])} ~ ${formatKoreanDateShort(weekDays[6])}`}
              </h2>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handlePrevPeriod}
                  aria-label="이전"
                  className="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleJumpToday}
                  className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
                >
                  오늘
                </button>
                <button
                  type="button"
                  onClick={handleNextPeriod}
                  aria-label="다음"
                  className="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                {[
                  { value: 'all' as const, label: '전체' },
                  { value: ScheduleCategory.Class, label: '수업' },
                  { value: ScheduleCategory.Assignment, label: '과제' },
                  { value: ScheduleCategory.Appointment, label: '약속' },
                ].map((tab) => (
                  <button
                    key={tab.value}
                    type="button"
                    onClick={() => setCategoryFilter(tab.value)}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                      categoryFilter === tab.value
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setDisplayMode('month')}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                    displayMode === 'month' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  월간
                </button>
                <button
                  type="button"
                  onClick={() => setDisplayMode('week')}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                    displayMode === 'week' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  주간 시간표
                </button>
              </div>
            </div>
          </div>

          {displayMode === 'month' ? (
            <div>
              <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50/70">
                {WEEKDAY_HEADERS.map((dayName, idx) => (
                  <div
                    key={dayName}
                    className={`py-2.5 text-center text-xs font-semibold ${
                      idx === 0 ? 'text-rose-600' : idx === 6 ? 'text-blue-600' : 'text-slate-600'
                    }`}
                  >
                    {dayName}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 divide-x divide-y divide-slate-200 border-b border-slate-200">
                {monthCells.map(({ dateKey, isCurrentMonth }) => {
                  const occs = getOccurrencesForDate(filteredItems, dateKey).sort((a, b) => {
                    const pa = evaluateItemPriority(a.item, dateKey, todayKey);
                    const pb = evaluateItemPriority(b.item, dateKey, todayKey);
                    return pa.rank - pb.rank;
                  });
                  const dayConflicts = findConflictsForDate(items, dateKey);
                  const isToday = dateKey === todayKey;
                  const isSelected = dateKey === selectedDateKey;
                  const dt = parseDateKey(dateKey);
                  const dayNum = dt.getDate();
                  const weekday = dt.getDay();

                  return (
                    <div
                      key={dateKey}
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedDateKey(dateKey)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedDateKey(dateKey);
                        }
                      }}
                      className={`min-h-[116px] cursor-pointer p-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-blue-600 ${
                        isSelected
                          ? 'bg-blue-50/60 ring-1 ring-inset ring-blue-500'
                          : isCurrentMonth
                          ? 'bg-white hover:bg-slate-50/80'
                          : 'bg-slate-50/50 text-slate-400 hover:bg-slate-100/60'
                      }`}
                    >
                      <div className="mb-1.5 flex items-center justify-between gap-1">
                        <span
                          className={`font-mono-num inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                            isToday
                              ? 'bg-blue-600 text-white'
                              : !isCurrentMonth
                              ? 'text-slate-400'
                              : weekday === 0
                              ? 'text-rose-600'
                              : weekday === 6
                              ? 'text-blue-600'
                              : 'text-slate-800'
                          }`}
                        >
                          {dayNum}
                        </span>
                        <div className="flex items-center gap-1">
                          {dayConflicts.length > 0 && (
                            <span className="text-[10px] font-bold text-amber-700" title="수업 시간 겹침">
                              겹침
                            </span>
                          )}
                          {occs.length > 0 && (
                            <span className="font-mono-num text-[11px] font-medium text-slate-400">
                              {occs.length}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="space-y-1">
                        {occs.slice(0, 3).map((occ) => {
                          const priority = evaluateItemPriority(occ.item, dateKey, todayKey);
                          return (
                            <div
                              key={occ.occurrenceId}
                              className={`truncate rounded border px-1.5 py-0.5 text-[11px] font-medium ${priority.calendarCellClass}`}
                              title={`${priority.label} · ${occ.item.time ? occ.item.time + ' ' : ''}${occ.item.title}`}
                            >
                              {priority.tier === PriorityTier.Urgent && !occ.item.completed && (
                                <span className="mr-1 font-bold text-red-600">[긴급]</span>
                              )}
                              {priority.tier === PriorityTier.High && !occ.item.completed && (
                                <span className="mr-1 font-bold text-amber-700">!</span>
                              )}
                              {occ.item.time && (
                                <span className="font-mono-num mr-1 opacity-75">{occ.item.time}</span>
                              )}
                              <span>{occ.item.title}</span>
                            </div>
                          );
                        })}
                        {occs.length > 3 && (
                          <p className="font-mono-num px-1 text-[11px] font-semibold text-slate-500">
                            +{occs.length - 3}건 더보기
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 divide-y divide-slate-200 md:grid-cols-7 md:divide-x md:divide-y-0">
              {weekDays.map((dateKey) => {
                const occs = getOccurrencesForDate(filteredItems, dateKey).sort((a, b) => {
                  const pa = evaluateItemPriority(a.item, dateKey, todayKey);
                  const pb = evaluateItemPriority(b.item, dateKey, todayKey);
                  return pa.rank - pb.rank;
                });
                const dayConflicts = findConflictsForDate(items, dateKey);
                const dt = parseDateKey(dateKey);
                const isToday = dateKey === todayKey;
                const isSelected = dateKey === selectedDateKey;

                return (
                  <div
                    key={dateKey}
                    onClick={() => setSelectedDateKey(dateKey)}
                    className={`min-h-[340px] cursor-pointer p-3 transition-colors ${
                      isSelected ? 'bg-blue-50/40' : 'bg-white hover:bg-slate-50/60'
                    }`}
                  >
                    <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-semibold text-slate-500">
                          {getWeekdayNameKo(dt.getDay())}
                        </span>
                        {dayConflicts.length > 0 && (
                          <span className="text-[10px] font-bold text-amber-700">겹침</span>
                        )}
                      </div>
                      <span
                        className={`font-mono-num inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                          isToday ? 'bg-blue-600 text-white' : 'text-slate-900'
                        }`}
                      >
                        {dt.getDate()}
                      </span>
                    </div>

                    {occs.length === 0 ? (
                      <p className="py-6 text-center text-xs text-slate-400">일정 없음</p>
                    ) : (
                      <div className="space-y-2">
                        {occs.map((occ) => {
                          const priority = evaluateItemPriority(occ.item, dateKey, todayKey);
                          return (
                            <div
                              key={occ.occurrenceId}
                              className={`rounded-lg border p-2 text-xs ${priority.calendarCellClass}`}
                            >
                              <p className="font-mono-num text-[11px] opacity-85">
                                {priority.label} · {occ.item.time ?? '종일'}
                                {occ.item.endTime ? `~${occ.item.endTime}` : ''}
                              </p>
                              <p className="mt-0.5 font-semibold leading-snug">{occ.item.title}</p>
                              {occ.item.locationOrCourse && (
                                <p className="mt-0.5 truncate text-[11px] opacity-75">
                                  {occ.item.locationOrCourse}
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Legend Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-xs text-slate-500">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs border border-red-300 bg-red-100" />
                긴급 우선 (오늘/기한경과)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs border border-blue-300 bg-blue-100" />
                수업
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs border border-rose-300 bg-rose-100" />
                과제 마감
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs border border-emerald-300 bg-emerald-100" />
                이외 약속
              </span>
            </div>
            <span>우선순위(중요도+마감일) 순으로 자동 정렬됩니다.</span>
          </div>
        </section>

        {/* Right Panel: Selected Date Detail & Quick Inline Add */}
        <aside className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4 xl:col-span-3">
          <div>
            <div className="mb-4 border-b border-slate-200 pb-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CalendarIcon className="h-4 w-4 text-blue-600 shrink-0" />
                  <h2 className="text-base font-bold text-slate-900">선택한 날짜 일정</h2>
                </div>
                <span className="font-mono-num text-xs font-semibold text-blue-700">
                  {formatDDayLabel(selectedDateKey, todayKey)}
                </span>
              </div>
              <p className="mt-1 font-mono-num text-sm font-medium text-slate-600">
                {formatKoreanDateFull(selectedDateKey)}
              </p>
            </div>

            {selectedDayConflicts.length > 0 && (
              <div className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                <p className="font-bold">이 날의 수업 시간 겹침 ({selectedDayConflicts.length}건)</p>
                <ul className="mt-1 space-y-1">
                  {selectedDayConflicts.map((c) => (
                    <li key={c.id}>
                      {c.classItem.title} ↔ {c.otherItem.title} ({c.reason})
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {selectedDayOccurrences.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 px-4 py-8 text-center">
                <p className="text-sm font-medium text-slate-600">이 날짜에 등록된 일정이 없습니다.</p>
                <p className="mt-1 text-xs text-slate-500">아래 입력창에서 이 날짜로 바로 추가할 수 있습니다.</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {selectedDayOccurrences.map((occ) => {
                  const priority = evaluateItemPriority(occ.item, selectedDateKey, todayKey);
                  return (
                    <div key={occ.occurrenceId} className="py-3 first:pt-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <button
                            type="button"
                            onClick={() => onToggleComplete(occ.item.id)}
                            aria-label={`${occ.item.title} 완료 토글`}
                            className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                              occ.item.completed
                                ? 'border-blue-600 bg-blue-600 text-white'
                                : 'border-slate-300 bg-white text-transparent hover:border-blue-600'
                            }`}
                          >
                            <Check className="h-3 w-3" />
                          </button>
                          <div className="min-w-0">
                            <p
                              className={`text-sm font-semibold ${
                                occ.item.completed ? 'text-slate-400 line-through' : 'text-slate-900'
                              }`}
                            >
                              {occ.item.title}
                            </p>
                            <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                              <span className={`font-semibold ${priority.textClass}`}>{priority.label}</span>
                              <span aria-hidden="true">·</span>
                              <span
                                className={`font-semibold ${
                                  occ.item.category === ScheduleCategory.Assignment
                                    ? 'text-rose-600'
                                    : occ.item.category === ScheduleCategory.Class
                                    ? 'text-blue-600'
                                    : 'text-emerald-700'
                                }`}
                              >
                                {getCategoryLabel(occ.item.category)}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-num">
                                {occ.item.time ?? '시간 미정'}
                                {occ.item.endTime ? `~${occ.item.endTime}` : ''}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>중요도 {getImportanceLabel(occ.item.importance)}</span>
                            </p>
                            {occ.item.locationOrCourse && (
                              <p className="mt-0.5 text-xs text-slate-600">{occ.item.locationOrCourse}</p>
                            )}
                            {occ.item.memo && <p className="mt-1 text-xs text-slate-500">{occ.item.memo}</p>}
                            <div className="mt-1.5 flex flex-wrap items-center gap-3">
                              <a
                                href={buildGoogleCalendarUrl(occ.item, selectedDateKey)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:text-blue-800"
                              >
                                <span>Google 캘린더 추가</span>
                                <ExternalLink className="h-3 w-3" />
                              </a>
                              {occ.isRecurringInstance && (
                                <button
                                  type="button"
                                  onClick={() => onExcludeRecurringDate(occ.item.id, selectedDateKey)}
                                  className="text-[11px] font-medium text-amber-700 underline underline-offset-2 hover:text-amber-900"
                                >
                                  이 날만 휴강 처리
                                </button>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => onEditItem(occ.item)}
                            aria-label={`${occ.item.title} 수정`}
                            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteItem(occ.item.id)}
                            aria-label={`${occ.item.title} 삭제`}
                            className="rounded-md p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <form onSubmit={handleQuickAddOnDate} className="mt-6 space-y-3 border-t border-slate-200 pt-4">
            <p className="text-xs font-bold text-slate-800">이 날짜에 바로 추가</p>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
              {[
                { value: ScheduleCategory.Assignment, label: '과제' },
                { value: ScheduleCategory.Class, label: '수업' },
                { value: ScheduleCategory.Appointment, label: '약속' },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setQuickCategory(opt.value)}
                  className={`rounded-md py-1 text-xs font-semibold whitespace-nowrap ${
                    quickCategory === opt.value ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <input
              type="text"
              required
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder="제목 입력 (예: 퀴즈 준비)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />

            <div className="grid grid-cols-2 gap-2">
              <input
                type="time"
                value={quickTime}
                onChange={(e) => setQuickTime(e.target.value)}
                aria-label="시간"
                className="font-mono-num rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
              />
              <select
                value={quickImportance}
                onChange={(e) => setQuickImportance(e.target.value as ImportanceLevel)}
                aria-label="중요도"
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
              >
                <option value={ImportanceLevel.High}>중요도 높음</option>
                <option value={ImportanceLevel.Medium}>중요도 보통</option>
                <option value={ImportanceLevel.Low}>중요도 낮음</option>
              </select>
            </div>

            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>선택한 날짜에 추가</span>
            </button>
          </form>
        </aside>
      </div>
    </main>
  );
}
