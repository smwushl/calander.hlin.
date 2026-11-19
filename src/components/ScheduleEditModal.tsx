import { X } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { ClassScheduleMode, ImportanceLevel, ScheduleCategory, ScheduleItem } from '../types/schedule';
import { getWeekdayNameKo } from '../utils/dateUtils';

interface ScheduleEditModalProps {
  item: ScheduleItem | null;
  onClose: () => void;
  onSave: (updated: ScheduleItem) => void;
}

const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

export function ScheduleEditModal({ item, onClose, onSave }: ScheduleEditModalProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ScheduleCategory>(ScheduleCategory.Assignment);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [importance, setImportance] = useState<ImportanceLevel>(ImportanceLevel.Medium);
  const [locationOrCourse, setLocationOrCourse] = useState('');
  const [memo, setMemo] = useState('');
  const [classMode, setClassMode] = useState<ClassScheduleMode>('single');
  const [repeatDays, setRepeatDays] = useState<number[]>([]);
  const [repeatUntil, setRepeatUntil] = useState('');

  useEffect(() => {
    if (!item) return;
    setTitle(item.title);
    setCategory(item.category);
    setDate(item.date);
    setTime(item.time ?? '');
    setEndTime(item.endTime ?? '');
    setImportance(item.importance);
    setLocationOrCourse(item.locationOrCourse ?? '');
    setMemo(item.memo ?? '');
    setClassMode(item.classMode ?? 'single');
    setRepeatDays(item.repeatDays ?? []);
    setRepeatUntil(item.repeatUntil ?? '');
  }, [item]);

  useEffect(() => {
    if (!item) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [item, onClose]);

  if (!item) return null;

  const toggleRepeatDay = (day: number) => {
    setRepeatDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort((a, b) => a - b)
    );
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !date) return;

    onSave({
      ...item,
      title: title.trim(),
      category,
      date,
      time: time || undefined,
      endTime: category === ScheduleCategory.Class && endTime ? endTime : undefined,
      importance,
      locationOrCourse: locationOrCourse.trim() || undefined,
      memo: memo.trim() || undefined,
      classMode: category === ScheduleCategory.Class ? classMode : undefined,
      repeatDays: category === ScheduleCategory.Class && classMode === 'weekly' ? repeatDays : undefined,
      repeatUntil:
        category === ScheduleCategory.Class && classMode === 'weekly' && repeatUntil
          ? repeatUntil
          : undefined,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-schedule-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between border-b border-slate-200 pb-3">
          <h2 id="edit-schedule-title" className="text-lg font-bold text-slate-900">
            일정 수정
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">분류</label>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
              {[
                { value: ScheduleCategory.Assignment, label: '과제' },
                { value: ScheduleCategory.Class, label: '수업 일정' },
                { value: ScheduleCategory.Appointment, label: '이외 약속' },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setCategory(opt.value)}
                  className={`rounded-md py-1.5 text-sm font-medium transition-colors whitespace-nowrap ${
                    category === opt.value
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="edit-title" className="mb-1.5 block text-xs font-semibold text-slate-700">
              {category === ScheduleCategory.Assignment
                ? '과제명'
                : category === ScheduleCategory.Class
                ? '수업명'
                : '약속명'}
            </label>
            <input
              id="edit-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="edit-date" className="mb-1.5 block text-xs font-semibold text-slate-700">
                {category === ScheduleCategory.Assignment ? '마감일' : '날짜 (또는 시작일)'}
              </label>
              <input
                id="edit-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="font-mono-num w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="edit-time" className="mb-1.5 block text-xs font-semibold text-slate-700">
                {category === ScheduleCategory.Assignment ? '마감 시간' : '시작 시간'}
              </label>
              <input
                id="edit-time"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="font-mono-num w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          {category === ScheduleCategory.Class && (
            <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">수업 방식</label>
                  <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-200/70 p-1">
                    <button
                      type="button"
                      onClick={() => setClassMode('single')}
                      className={`rounded-md py-1 text-xs font-medium whitespace-nowrap ${
                        classMode === 'single' ? 'bg-white text-slate-900' : 'text-slate-600'
                      }`}
                    >
                      특정 날짜
                    </button>
                    <button
                      type="button"
                      onClick={() => setClassMode('weekly')}
                      className={`rounded-md py-1 text-xs font-medium whitespace-nowrap ${
                        classMode === 'weekly' ? 'bg-white text-slate-900' : 'text-slate-600'
                      }`}
                    >
                      매주 반복
                    </button>
                  </div>
                </div>
                <div>
                  <label htmlFor="edit-end-time" className="mb-1.5 block text-xs font-semibold text-slate-700">
                    종료 시간
                  </label>
                  <input
                    id="edit-end-time"
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="font-mono-num w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              {classMode === 'weekly' && (
                <div className="space-y-2.5">
                  <div>
                    <span className="mb-1.5 block text-xs font-semibold text-slate-700">반복 요일</span>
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
                    <label htmlFor="edit-repeat-until" className="mb-1 block text-xs font-semibold text-slate-700">
                      반복 종료일 (선택)
                    </label>
                    <input
                      id="edit-repeat-until"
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

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">중요도</label>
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

            <div>
              <label htmlFor="edit-location" className="mb-1.5 block text-xs font-semibold text-slate-700">
                {category === ScheduleCategory.Assignment
                  ? '과목명'
                  : category === ScheduleCategory.Class
                  ? '강의실'
                  : '장소'}
              </label>
              <input
                id="edit-location"
                type="text"
                value={locationOrCourse}
                onChange={(e) => setLocationOrCourse(e.target.value)}
                placeholder="선택 입력"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="edit-memo" className="mb-1.5 block text-xs font-semibold text-slate-700">
              메모
            </label>
            <textarea
              id="edit-memo"
              rows={2}
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
            >
              취소
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap"
            >
              저장하기
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
