import {
  AlertTriangle,
  ArrowRight,
  Bell,
  CalendarDays,
  Check,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import {
  ClassScheduleMode,
  ImportanceLevel,
  ScheduleCategory,
  ScheduleItem,
  SmartAlertSettings,
} from '../types/schedule';
import { findAllUpcomingConflicts, previewConflictsForCandidate } from '../utils/conflictUtils';
import {
  formatDDayLabel,
  formatKoreanDateShort,
  getCategoryLabel,
  getImportanceLabel,
  getTodayKey,
  getWeekdayNameKo,
} from '../utils/dateUtils';
import {
  draftToScheduleItem,
  ParsedScheduleDraft,
  parseKoreanMultiLine,
} from '../utils/koreanParser';
import { evaluateItemPriority } from '../utils/priorityUtils';
import { evaluateTriggeredAlerts } from '../utils/smartAlertUtils';
import { TimetableImportCard } from './TimetableImportCard';

interface InputWorkspaceProps {
  items: ScheduleItem[];
  alertSettings: SmartAlertSettings;
  onAddItems: (newItems: ScheduleItem[]) => void;
  onToggleComplete: (id: string) => void;
  onEditItem: (item: ScheduleItem) => void;
  onDeleteItem: (id: string) => void;
  onResetSample: () => void;
  onClearAll: () => void;
  onOpenCalendar: () => void;
  onOpenAlertSettings: () => void;
  onOpenPhoneSync: () => void;
}

const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

const QUICK_EXAMPLES = [
  '내일 23:59 운영체제 레포트 마감 중요',
  '이번주 금요일 14시 비정규 특강 401호',
  '모레 오후 7시 동아리 저녁 약속',
];

export function InputWorkspace({
  items,
  alertSettings,
  onAddItems,
  onToggleComplete,
  onEditItem,
  onDeleteItem,
  onResetSample,
  onClearAll,
  onOpenCalendar,
  onOpenAlertSettings,
  onOpenPhoneSync,
}: InputWorkspaceProps) {
  const todayKey = getTodayKey();

  // Free-form quick parser state
  const [freeformText, setFreeformText] = useState('');
  const [draftOverrides, setDraftOverrides] = useState<Record<number, Partial<ParsedScheduleDraft>>>({});

  // Structured input state
  const [activeCategory, setActiveCategory] = useState<ScheduleCategory>(ScheduleCategory.Assignment);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(todayKey);
  const [time, setTime] = useState('23:59');
  const [endTime, setEndTime] = useState('12:00');
  const [importance, setImportance] = useState<ImportanceLevel>(ImportanceLevel.High);
  const [locationOrCourse, setLocationOrCourse] = useState('');
  const [memo, setMemo] = useState('');
  const [classMode, setClassMode] = useState<ClassScheduleMode>('single');
  const [repeatDays, setRepeatDays] = useState<number[]>([1, 3]);
  const [repeatUntil, setRepeatUntil] = useState('');

  // Feedback & list filtering state
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [listFilter, setListFilter] = useState<'all' | ScheduleCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const parsedDrafts = useMemo(() => {
    const base = parseKoreanMultiLine(freeformText);
    return base.map((draft, idx) => ({
      ...draft,
      ...(draftOverrides[idx] ?? {}),
    }));
  }, [freeformText, draftOverrides]);

  // Live conflict preview for structured input
  const liveFormConflicts = useMemo(() => {
    if (!date || !time) return [];
    return previewConflictsForCandidate(items, {
      title: title.trim() || '새 일정',
      category: activeCategory,
      date,
      time,
      endTime: activeCategory === ScheduleCategory.Class ? endTime : undefined,
      importance,
      locationOrCourse: locationOrCourse.trim() || undefined,
      classMode: activeCategory === ScheduleCategory.Class ? classMode : undefined,
      repeatDays: activeCategory === ScheduleCategory.Class && classMode === 'weekly' ? repeatDays : undefined,
      repeatUntil:
        activeCategory === ScheduleCategory.Class && classMode === 'weekly' && repeatUntil
          ? repeatUntil
          : undefined,
    });
  }, [items, title, activeCategory, date, time, endTime, importance, locationOrCourse, classMode, repeatDays, repeatUntil]);

  const triggeredAlerts = useMemo(
    () => evaluateTriggeredAlerts(items, alertSettings),
    [items, alertSettings]
  );

  const upcomingConflicts = useMemo(
    () => findAllUpcomingConflicts(items, todayKey, 14),
    [items, todayKey]
  );

  const sortedByPriorityItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...items]
      .filter((item) => {
        if (listFilter !== 'all' && item.category !== listFilter) return false;
        if (!q) return true;
        return (
          item.title.toLowerCase().includes(q) ||
          (item.locationOrCourse ?? '').toLowerCase().includes(q) ||
          (item.memo ?? '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        const pa = evaluateItemPriority(a, a.date, todayKey);
        const pb = evaluateItemPriority(b, b.date, todayKey);
        if (pa.rank !== pb.rank) return pa.rank - pb.rank;
        if (a.date !== b.date) return a.date.localeCompare(b.date);
        return (a.time ?? '23:59').localeCompare(b.time ?? '23:59');
      });
  }, [items, listFilter, searchQuery, todayKey]);

  const showToast = (msg: string) => {
    setStatusBanner(msg);
    window.setTimeout(() => {
      setStatusBanner((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const handleAddFreeform = () => {
    if (parsedDrafts.length === 0) return;
    const created = parsedDrafts.map(draftToScheduleItem);
    onAddItems(created);
    setFreeformText('');
    setDraftOverrides({});
    showToast(`${created.length}건의 일정이 우선순위에 맞춰 등록되었습니다.`);
  };

  const handleCategorySwitch = (cat: ScheduleCategory) => {
    setActiveCategory(cat);
    if (cat === ScheduleCategory.Assignment) {
      setTime('23:59');
      setImportance(ImportanceLevel.High);
    } else if (cat === ScheduleCategory.Class) {
      setTime('10:00');
      setEndTime('11:30');
      setImportance(ImportanceLevel.Medium);
    } else {
      setTime('18:30');
      setImportance(ImportanceLevel.Medium);
    }
  };

  const toggleRepeatDay = (day: number) => {
    setRepeatDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort((a, b) => a - b)
    );
  };

  const handleStructuredSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !date) return;

    if (activeCategory === ScheduleCategory.Class && classMode === 'weekly' && repeatDays.length === 0) {
      showToast('매주 반복 수업은 최소 1개 이상의 요일을 선택해주세요.');
      return;
    }

    const newItem: ScheduleItem = {
      id: `sch_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      title: title.trim(),
      category: activeCategory,
      date,
      time: time || undefined,
      endTime: activeCategory === ScheduleCategory.Class && endTime ? endTime : undefined,
      importance,
      locationOrCourse: locationOrCourse.trim() || undefined,
      memo: memo.trim() || undefined,
      completed: false,
      classMode: activeCategory === ScheduleCategory.Class ? classMode : undefined,
      repeatDays: activeCategory === ScheduleCategory.Class && classMode === 'weekly' ? repeatDays : undefined,
      repeatUntil:
        activeCategory === ScheduleCategory.Class && classMode === 'weekly' && repeatUntil
          ? repeatUntil
          : undefined,
      createdAt: new Date().toISOString(),
    };

    onAddItems([newItem]);
    setTitle('');
    setLocationOrCourse('');
    setMemo('');
    showToast(`"${newItem.title}" 항목이 등록되었습니다.`);
  };

  return (
    <main className="mx-auto max-w-[1400px] px-6 py-8">
      {/* Page Header & Quick Tools */}
      <div className="mb-8 flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-semibold text-blue-600">대학생 시간표·과제 우선순위 플래너</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            일정·과제 입력
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
            자유 입력, 항목별 입력, 또는 시간표 캡쳐 사진으로 일정을 넣으면 중요도·마감일을 분석해 캘린더에 정리하고 수업 시간 겹침과 임박 알림을 알려줍니다.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenAlertSettings}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
            <span>알림 시점 설정</span>
          </button>
          <button
            type="button"
            onClick={onOpenPhoneSync}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Smartphone className="h-3.5 w-3.5 shrink-0" />
            <span>핸드폰 캘린더 연동</span>
          </button>
          <button
            type="button"
            onClick={onOpenCalendar}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
          >
            <CalendarDays className="h-4 w-4 shrink-0" />
            <span>캘린더 보기</span>
            <ArrowRight className="h-4 w-4 shrink-0" />
          </button>
        </div>
      </div>

      {statusBanner && (
        <div
          role="status"
          className="mb-6 flex items-center justify-between rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-medium text-blue-900"
        >
          <span>{statusBanner}</span>
          <button
            type="button"
            onClick={onOpenCalendar}
            className="text-xs font-semibold text-blue-700 underline underline-offset-4 hover:text-blue-900 whitespace-nowrap shrink-0"
          >
            캘린더에서 확인하기
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left Column: Free-form + Structured + Timetable Screenshot */}
        <div className="space-y-8 lg:col-span-7">
          {/* Section 1: 마음대로 빠른 입력 */}
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="mb-4">
              <h2 className="text-lg font-bold text-slate-900">01. 마음대로 빠른 입력</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                날짜, 시간, 중요도, 수업·과제·약속을 자유롭게 적으면 분류와 우선순위를 자동 분석합니다.
              </p>
            </div>

            <textarea
              rows={3}
              value={freeformText}
              onChange={(e) => {
                setFreeformText(e.target.value);
                setDraftOverrides({});
              }}
              placeholder={
                '예시:\n내일 오후 3시 데이터구조 과제 마감 중요\n이번주 금요일 10시 운영체제 보강 302호\n모레 19시 강남역 저녁 약속'
              }
              aria-label="일정 및 과제 자유 입력"
              className="w-full rounded-lg border border-slate-300 bg-slate-50/60 px-4 py-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
            />

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-slate-500">예시:</span>
                {QUICK_EXAMPLES.map((example) => (
                  <button
                    key={example}
                    type="button"
                    onClick={() =>
                      setFreeformText((prev) => (prev.trim() ? `${prev.trim()}\n${example}` : example))
                    }
                    className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100 whitespace-nowrap"
                  >
                    + {example}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={parsedDrafts.length === 0}
                onClick={handleAddFreeform}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4 shrink-0" />
                <span>
                  {parsedDrafts.length > 0 ? `${parsedDrafts.length}건 자동 분석하여 추가` : '자동 분석하여 추가'}
                </span>
              </button>
            </div>

            {parsedDrafts.length > 0 && (
              <div className="mt-5 border-t border-slate-200 pt-4">
                <p className="mb-2.5 text-xs font-semibold text-slate-700">자동 분류 미리보기</p>
                <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-slate-50/70">
                  {parsedDrafts.map((draft, idx) => (
                    <div
                      key={`${draft.rawText}_${idx}`}
                      className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 text-sm"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-slate-900">{draft.title}</p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                          <span className="font-mono-num text-slate-700">
                            {formatKoreanDateShort(draft.date)}
                            {draft.time ? ` ${draft.time}` : ''}
                          </span>
                          {draft.locationOrCourse && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{draft.locationOrCourse}</span>
                            </>
                          )}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <select
                          aria-label="분류 변경"
                          value={draft.category}
                          onChange={(e) =>
                            setDraftOverrides((prev) => ({
                              ...prev,
                              [idx]: {
                                ...prev[idx],
                                category: e.target.value as ScheduleCategory,
                              },
                            }))
                          }
                          className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700"
                        >
                          <option value={ScheduleCategory.Assignment}>과제</option>
                          <option value={ScheduleCategory.Class}>수업</option>
                          <option value={ScheduleCategory.Appointment}>약속</option>
                        </select>

                        <select
                          aria-label="중요도 변경"
                          value={draft.importance}
                          onChange={(e) =>
                            setDraftOverrides((prev) => ({
                              ...prev,
                              [idx]: {
                                ...prev[idx],
                                importance: e.target.value as ImportanceLevel,
                              },
                            }))
                          }
                          className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700"
                        >
                          <option value={ImportanceLevel.High}>중요도 높음</option>
                          <option value={ImportanceLevel.Medium}>중요도 보통</option>
                          <option value={ImportanceLevel.Low}>중요도 낮음</option>
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Section 2: 항목별 상세 입력 */}
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">02. 항목별 상세 입력</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  수업 시간과 겹치는 약속이나 과제 마감이 있으면 입력 중 즉시 알려줍니다.
                </p>
              </div>

              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                {[
                  { value: ScheduleCategory.Assignment, label: '과제' },
                  { value: ScheduleCategory.Class, label: '수업 일정' },
                  { value: ScheduleCategory.Appointment, label: '이외 약속' },
                ].map((tab) => (
                  <button
                    key={tab.value}
                    type="button"
                    onClick={() => handleCategorySwitch(tab.value)}
                    className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      activeCategory === tab.value
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleStructuredSubmit} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="input-title" className="mb-1.5 block text-xs font-semibold text-slate-700">
                    {activeCategory === ScheduleCategory.Assignment
                      ? '과제명 *'
                      : activeCategory === ScheduleCategory.Class
                      ? '수업명 *'
                      : '약속명 *'}
                  </label>
                  <input
                    id="input-title"
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={
                      activeCategory === ScheduleCategory.Assignment
                        ? '예: 컴퓨터구조 중간 레포트'
                        : activeCategory === ScheduleCategory.Class
                        ? '예: 운영체제 보강 / 전공 세미나'
                        : '예: 동아리 정기 모임'
                    }
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="input-location" className="mb-1.5 block text-xs font-semibold text-slate-700">
                    {activeCategory === ScheduleCategory.Assignment
                      ? '과목명'
                      : activeCategory === ScheduleCategory.Class
                      ? '강의실 / 호수'
                      : '장소'}
                  </label>
                  <input
                    id="input-location"
                    type="text"
                    value={locationOrCourse}
                    onChange={(e) => setLocationOrCourse(e.target.value)}
                    placeholder={
                      activeCategory === ScheduleCategory.Assignment
                        ? '예: 컴퓨터구조론'
                        : activeCategory === ScheduleCategory.Class
                        ? '예: 공학관 302호'
                        : '예: 학교 정문 카페'
                    }
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              {activeCategory === ScheduleCategory.Class && (
                <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs font-semibold text-slate-700">수업 일정 형태</span>
                    <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1">
                      <button
                        type="button"
                        onClick={() => setClassMode('single')}
                        className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                          classMode === 'single' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                        }`}
                      >
                        특정 날짜 (비정기·보강)
                      </button>
                      <button
                        type="button"
                        onClick={() => setClassMode('weekly')}
                        className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                          classMode === 'weekly' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                        }`}
                      >
                        매주 요일 반복
                      </button>
                    </div>
                  </div>

                  {classMode === 'weekly' && (
                    <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
                      <div>
                        <span className="mb-1.5 block text-xs font-medium text-slate-600">
                          수업 요일 선택 (복수 선택 가능)
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {WEEKDAY_ORDER.map((dayIdx) => (
                            <button
                              key={dayIdx}
                              type="button"
                              onClick={() => toggleRepeatDay(dayIdx)}
                              className={`h-8 w-9 rounded-md text-xs font-semibold transition-colors ${
                                repeatDays.includes(dayIdx)
                                  ? 'bg-blue-600 text-white'
                                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              {getWeekdayNameKo(dayIdx)}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label htmlFor="input-repeat-until" className="mb-1.5 block text-xs font-medium text-slate-600">
                          종강일 / 반복 종료일 (선택)
                        </label>
                        <input
                          id="input-repeat-until"
                          type="date"
                          value={repeatUntil}
                          onChange={(e) => setRepeatUntil(e.target.value)}
                          className="font-mono-num w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="input-date" className="mb-1.5 block text-xs font-semibold text-slate-700">
                    {activeCategory === ScheduleCategory.Assignment
                      ? '마감일 *'
                      : activeCategory === ScheduleCategory.Class && classMode === 'weekly'
                      ? '시작일 *'
                      : '날짜 *'}
                  </label>
                  <input
                    id="input-date"
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="font-mono-num w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="input-time" className="mb-1.5 block text-xs font-semibold text-slate-700">
                    {activeCategory === ScheduleCategory.Assignment ? '마감 시간' : '시작 시간'}
                  </label>
                  <input
                    id="input-time"
                    type="time"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className="font-mono-num w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                {activeCategory === ScheduleCategory.Class ? (
                  <div>
                    <label htmlFor="input-end-time" className="mb-1.5 block text-xs font-semibold text-slate-700">
                      종료 시간
                    </label>
                    <input
                      id="input-end-time"
                      type="time"
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      className="font-mono-num w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                ) : (
                  <div>
                    <span className="mb-1.5 block text-xs font-semibold text-slate-700">중요도</span>
                    <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
                      {[
                        { value: ImportanceLevel.High, label: '높음' },
                        { value: ImportanceLevel.Medium, label: '보통' },
                        { value: ImportanceLevel.Low, label: '낮음' },
                      ].map((lvl) => (
                        <button
                          key={lvl.value}
                          type="button"
                          onClick={() => setImportance(lvl.value)}
                          className={`rounded-md py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                            importance === lvl.value
                              ? lvl.value === ImportanceLevel.High
                                ? 'bg-red-600 text-white'
                                : 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {lvl.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {activeCategory === ScheduleCategory.Class && (
                <div>
                  <span className="mb-1.5 block text-xs font-semibold text-slate-700">중요도</span>
                  <div className="grid max-w-xs grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
                    {[
                      { value: ImportanceLevel.High, label: '높음' },
                      { value: ImportanceLevel.Medium, label: '보통' },
                      { value: ImportanceLevel.Low, label: '낮음' },
                    ].map((lvl) => (
                      <button
                        key={lvl.value}
                        type="button"
                        onClick={() => setImportance(lvl.value)}
                        className={`rounded-md py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                          importance === lvl.value
                            ? lvl.value === ImportanceLevel.High
                              ? 'bg-red-600 text-white'
                              : 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {lvl.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="input-memo" className="mb-1.5 block text-xs font-semibold text-slate-700">
                  메모 (선택)
                </label>
                <input
                  id="input-memo"
                  type="text"
                  value={memo}
                  onChange={(e) => setMemo(e.target.value)}
                  placeholder="제출 형식, 준비물 등 참고 사항"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                />
              </div>

              {/* Live Time Conflict Warning */}
              {liveFormConflicts.length > 0 && (
                <div className="rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950">
                  <div className="flex items-center gap-1.5 font-bold">
                    <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0" />
                    <span>수업 시간 겹침 미리알림 ({liveFormConflicts.length}건)</span>
                  </div>
                  <ul className="mt-1.5 space-y-1">
                    {liveFormConflicts.slice(0, 3).map((c) => {
                      const conflictWith =
                        c.classItem.id === '__candidate_preview__' ? c.otherItem : c.classItem;
                      return (
                        <li key={c.id}>
                          <span className="font-mono-num">{formatKoreanDateShort(c.date)}</span> ·{' '}
                          <span className="font-semibold">{conflictWith.title}</span> — {c.reason}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              <div className="flex items-center justify-end pt-2">
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-4 w-4 shrink-0" />
                  <span>일정·과제 등록하기</span>
                </button>
              </div>
            </form>
          </section>

          {/* Section 3: 대학교 시간표 사진 캡쳐로 자동 등록 */}
          <TimetableImportCard
            existingItems={items}
            onImportClasses={(newClasses) => {
              onAddItems(newClasses);
              showToast(`시간표 이미지에서 ${newClasses.length}개 과목을 캘린더에 자동 반영했습니다.`);
            }}
          />
        </div>

        {/* Right Column: Smart Alerts + Conflict Monitor + Priority-Sorted List */}
        <div className="space-y-6 lg:col-span-5">
          {/* Smart Alerts Summary */}
          <section id="imminent-alerts" className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-amber-600 shrink-0" />
                <h2 className="text-base font-bold text-slate-900">스마트 미리알림</h2>
              </div>
              <button
                type="button"
                onClick={onOpenAlertSettings}
                className="text-xs font-semibold text-blue-600 hover:text-blue-800 whitespace-nowrap"
              >
                {alertSettings.daysBefore.length > 0 || alertSettings.hoursBefore.length > 0
                  ? `${alertSettings.daysBefore.map((d) => (d === 0 ? '당일' : `${d}일전`)).join('/')} · ${alertSettings.hoursBefore.map((h) => `${h}시간전`).join('/')}`
                  : '알림 설정'}
              </button>
            </div>

            {!alertSettings.enabled ? (
              <p className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
                스마트 알림이 꺼져 있습니다. 상단 &apos;알림 설정&apos;에서 다시 켤 수 있습니다.
              </p>
            ) : triggeredAlerts.length === 0 ? (
              <p className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-4 text-sm text-slate-600">
                설정한 알림 시점(N일 전·N시간 전)에 해당하는 임박 일정이 없습니다.
              </p>
            ) : (
              <div className="divide-y divide-slate-200 border-t border-slate-200">
                {triggeredAlerts.slice(0, 5).map((alert) => {
                  const priority = evaluateItemPriority(alert.item, alert.date, todayKey);
                  return (
                    <div key={alert.alertKey} className="flex items-start justify-between gap-3 py-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <button
                          type="button"
                          onClick={() => onToggleComplete(alert.item.id)}
                          aria-label={`${alert.item.title} 완료 표시`}
                          className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border border-slate-300 bg-white text-transparent transition-colors hover:border-blue-600"
                        >
                          <Check className="h-3 w-3" />
                        </button>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">{alert.item.title}</p>
                          <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                            <span className={`font-semibold ${priority.textClass}`}>{priority.label}</span>
                            <span aria-hidden="true">·</span>
                            <span>{alert.ruleLabel}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-num">
                              {formatKoreanDateShort(alert.date)}
                              {alert.item.time ? ` ${alert.item.time}` : ''}
                            </span>
                          </p>
                        </div>
                      </div>
                      <span
                        className={`font-mono-num text-xs font-bold whitespace-nowrap shrink-0 ${
                          alert.isOverdue ? 'text-red-600' : 'text-amber-700'
                        }`}
                      >
                        {formatDDayLabel(alert.date, todayKey)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Schedule Conflicts Summary */}
            {upcomingConflicts.length > 0 && (
              <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50/70 p-3.5">
                <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-amber-950">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-700 shrink-0" />
                  <span>수업 시간 겹침 감지 ({upcomingConflicts.length}건)</span>
                </div>
                <ul className="space-y-1 text-xs text-amber-900">
                  {upcomingConflicts.slice(0, 3).map((c) => (
                    <li key={c.id}>
                      <span className="font-mono-num font-semibold">{formatKoreanDateShort(c.date)}</span> ·{' '}
                      {c.classItem.title} ↔ {c.otherItem.title}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* Priority-Sorted Registered Items List */}
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900">
                우선순위별 일정·과제 <span className="font-mono-num text-slate-500">({items.length})</span>
              </h2>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onResetSample}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>샘플 채우기</span>
                </button>
                {items.length > 0 &&
                  (confirmClearAll ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          onClearAll();
                          setConfirmClearAll(false);
                        }}
                        className="rounded-md bg-red-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-700 whitespace-nowrap"
                      >
                        전체 삭제 확인
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClearAll(false)}
                        className="rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-600 hover:bg-slate-50 whitespace-nowrap"
                      >
                        취소
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmClearAll(true)}
                      className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700 whitespace-nowrap"
                    >
                      전체 비우기
                    </button>
                  ))}
              </div>
            </div>

            <div className="mb-4 space-y-2.5">
              <div className="grid grid-cols-4 gap-1 rounded-lg bg-slate-100 p-1">
                {[
                  { value: 'all' as const, label: '전체' },
                  { value: ScheduleCategory.Assignment, label: '과제' },
                  { value: ScheduleCategory.Class, label: '수업' },
                  { value: ScheduleCategory.Appointment, label: '약속' },
                ].map((tab) => (
                  <button
                    key={tab.value}
                    type="button"
                    onClick={() => setListFilter(tab.value)}
                    className={`rounded-md py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      listFilter === tab.value
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="과제명, 수업명, 장소 검색..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {sortedByPriorityItems.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 px-4 py-8 text-center">
                <p className="text-sm font-medium text-slate-600">표시할 일정이나 과제가 없습니다.</p>
                <p className="mt-1 text-xs text-slate-500">
                  왼쪽 입력창이나 시간표 캡쳐 업로드를 통해 일정을 추가해보세요.
                </p>
              </div>
            ) : (
              <div className="max-h-[460px] divide-y divide-slate-200 overflow-y-auto pr-1">
                {sortedByPriorityItems.map((item) => {
                  const priority = evaluateItemPriority(item, item.date, todayKey);
                  return (
                    <div key={item.id} className="flex items-start justify-between gap-3 py-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <button
                          type="button"
                          onClick={() => onToggleComplete(item.id)}
                          aria-label={`${item.title} 완료 토글`}
                          className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                            item.completed
                              ? 'border-blue-600 bg-blue-600 text-white'
                              : 'border-slate-300 bg-white text-transparent hover:border-blue-600'
                          }`}
                        >
                          <Check className="h-3 w-3" />
                        </button>

                        <div className="min-w-0">
                          <p
                            className={`truncate text-sm font-semibold ${
                              item.completed ? 'text-slate-400 line-through' : 'text-slate-900'
                            }`}
                          >
                            {item.title}
                          </p>
                          <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                            <span className={`font-semibold ${priority.textClass}`}>{priority.label}</span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={`font-semibold ${
                                item.category === ScheduleCategory.Assignment
                                  ? 'text-rose-600'
                                  : item.category === ScheduleCategory.Class
                                  ? 'text-blue-600'
                                  : 'text-emerald-700'
                              }`}
                            >
                              {getCategoryLabel(item.category)}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-num">
                              {item.classMode === 'weekly' && item.repeatDays?.length
                                ? `매주 ${item.repeatDays.map(getWeekdayNameKo).join(',')}`
                                : formatKoreanDateShort(item.date)}
                              {item.time ? ` ${item.time}` : ''}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>중요도 {getImportanceLabel(item.importance)}</span>
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onEditItem(item)}
                          aria-label={`${item.title} 수정`}
                          className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteItem(item.id)}
                          aria-label={`${item.title} 삭제`}
                          className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="mt-5 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={onOpenCalendar}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-blue-600 bg-blue-50 px-4 py-2.5 text-sm font-semibold text-blue-700 transition-colors hover:bg-blue-100"
              >
                <CalendarDays className="h-4 w-4 shrink-0" />
                <span>캘린더 보기로 이동하여 오늘 일정 안내 확인</span>
              </button>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
