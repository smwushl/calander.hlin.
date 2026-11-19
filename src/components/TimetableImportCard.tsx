import { AlertTriangle, Check, ImagePlus, Loader2, Plus, Trash2, Upload } from 'lucide-react';
import { ChangeEvent, ClipboardEvent, DragEvent, useMemo, useRef, useState } from 'react';
import { ImportanceLevel, ScheduleCategory, ScheduleItem, TimetableExtractedClass } from '../types/schedule';
import { addDaysToKey, getTodayKey, getWeekdayNameKo } from '../utils/dateUtils';
import { previewConflictsForCandidate } from '../utils/conflictUtils';

interface TimetableImportCardProps {
  existingItems: ScheduleItem[];
  onImportClasses: (newClasses: ScheduleItem[]) => void;
}

const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

export function TimetableImportCard({ existingItems, onImportClasses }: TimetableImportCardProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const todayKey = getTodayKey();

  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [imageMimeType, setImageMimeType] = useState<string>('image/png');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [extractedClasses, setExtractedClasses] = useState<TimetableExtractedClass[]>([]);
  const [semesterStart, setSemesterStart] = useState(todayKey);
  const [semesterEnd, setSemesterEnd] = useState(addDaysToKey(todayKey, 90));
  const [isDragging, setIsDragging] = useState(false);
  const [successNote, setSuccessNote] = useState<string | null>(null);

  const loadImageFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setErrorMessage('PNG, JPG, WEBP 등 이미지 파일만 업로드할 수 있습니다.');
      return;
    }
    setErrorMessage(null);
    setSuccessNote(null);
    setImageMimeType(file.type || 'image/png');

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPreviewDataUrl(reader.result);
        setExtractedClasses([]);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) loadImageFile(file);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) loadImageFile(file);
  };

  const handlePaste = (e: ClipboardEvent<HTMLDivElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          loadImageFile(file);
          break;
        }
      }
    }
  };

  const handleAnalyzeImage = async () => {
    if (!previewDataUrl) return;
    setIsAnalyzing(true);
    setErrorMessage(null);
    setSuccessNote(null);

    try {
      const base64 = previewDataUrl.split(',')[1];
      if (!base64) {
        throw new Error('이미지 인코딩을 읽을 수 없습니다.');
      }

      const res = await fetch('/api/parse-timetable', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType: imageMimeType,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || '시간표 분석 요청에 실패했습니다.');
      }

      const classes: TimetableExtractedClass[] = Array.isArray(data.classes) ? data.classes : [];
      if (classes.length === 0) {
        setErrorMessage('이미지에서 수업을 찾지 못했습니다. 시간표 격자가 선명한 캡쳐 이미지를 올려주세요.');
      }
      setExtractedClasses(classes);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : '시간표 분석 중 오류가 발생했습니다.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Group extracted classes by title+time+room if needed, or detect conflicts per extracted item
  const detectedConflicts = useMemo(() => {
    if (extractedClasses.length === 0) return [];
    const warnings: string[] = [];
    for (const cls of extractedClasses) {
      const conflicts = previewConflictsForCandidate(existingItems, {
        title: cls.title,
        category: ScheduleCategory.Class,
        date: semesterStart,
        time: cls.time,
        endTime: cls.endTime,
        importance: ImportanceLevel.Medium,
        locationOrCourse: cls.locationOrCourse,
        classMode: 'weekly',
        repeatDays: [cls.weekday],
        repeatUntil: semesterEnd || undefined,
      });
      for (const c of conflicts) {
        const other = c.classItem.title === cls.title ? c.otherItem : c.classItem;
        warnings.push(`${cls.title} (${getWeekdayNameKo(cls.weekday)} ${cls.time}) ↔ ${other.title} (${c.date})`);
      }
    }
    return Array.from(new Set(warnings));
  }, [extractedClasses, existingItems, semesterStart, semesterEnd]);

  const handleUpdateClass = (idx: number, patch: Partial<TimetableExtractedClass>) => {
    setExtractedClasses((prev) => prev.map((c, i) => (i === idx ? { ...c, ...patch } : c)));
  };

  const handleRemoveClass = (idx: number) => {
    setExtractedClasses((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleApplyToCalendar = () => {
    if (extractedClasses.length === 0) return;

    // Merge identical course + time + location across multiple weekdays into clean recurring items
    const grouped = new Map<string, { base: TimetableExtractedClass; days: Set<number> }>();
    for (const cls of extractedClasses) {
      const key = `${cls.title.trim()}__${cls.time}__${cls.endTime}__${cls.locationOrCourse ?? ''}`;
      const existing = grouped.get(key);
      if (existing) {
        existing.days.add(cls.weekday);
      } else {
        grouped.set(key, { base: cls, days: new Set([cls.weekday]) });
      }
    }

    const created: ScheduleItem[] = Array.from(grouped.values()).map(({ base, days }) => ({
      id: `sch_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      title: base.title.trim(),
      category: ScheduleCategory.Class,
      date: semesterStart,
      time: base.time,
      endTime: base.endTime,
      importance: ImportanceLevel.Medium,
      locationOrCourse: base.locationOrCourse?.trim() || undefined,
      memo: '시간표 이미지 자동 등록',
      completed: false,
      classMode: 'weekly',
      repeatDays: Array.from(days).sort((a, b) => a - b),
      repeatUntil: semesterEnd || undefined,
      createdAt: new Date().toISOString(),
    }));

    onImportClasses(created);
    setSuccessNote(`${created.length}개 과목 시간표가 캘린더에 반영되었습니다.`);
    setExtractedClasses([]);
    setPreviewDataUrl(null);
  };

  return (
    <section
      onPaste={handlePaste}
      className="rounded-xl border border-slate-200 bg-white p-6"
    >
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-slate-900">03. 시간표 사진 캡쳐로 자동 등록</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            에브리타임·학교 포털 시간표 캡쳐 이미지를 올리거나 붙여넣으면(Ctrl+V) 과목·요일·시간·강의실을 자동으로 읽어 캘린더에 반영합니다.
          </p>
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />

      {!previewDataUrl ? (
        <div
          role="button"
          tabIndex={0}
          onClick={() => fileInputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-6 py-8 text-center transition-colors ${
            isDragging
              ? 'border-blue-600 bg-blue-50/70'
              : 'border-slate-300 bg-slate-50/60 hover:border-blue-500 hover:bg-blue-50/30'
          }`}
        >
          <ImagePlus className="h-8 w-8 text-slate-400" />
          <p className="mt-2.5 text-sm font-semibold text-slate-800">
            시간표 캡쳐 이미지를 선택하거나 여기에 끌어다 놓으세요
          </p>
          <p className="mt-1 text-xs text-slate-500">
            PNG · JPG · WEBP 지원 · 화면 캡쳐 후 바로 Ctrl+V 붙여넣기도 가능합니다
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center">
            <img
              src={previewDataUrl}
              alt="업로드된 대학교 시간표 캡쳐"
              referrerPolicy="no-referrer"
              className="h-36 w-full rounded-lg border border-slate-200 bg-white object-contain sm:w-48"
            />
            <div className="flex-1 space-y-3">
              <p className="text-sm font-semibold text-slate-900">시간표 이미지가 준비되었습니다.</p>
              <p className="text-xs text-slate-600">
                아래 분석 버튼을 누르면 시간표 격자 속 수업명, 요일, 시작·종료 시간, 강의실을 추출합니다.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isAnalyzing}
                  onClick={handleAnalyzeImage}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 disabled:bg-blue-300 whitespace-nowrap"
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>시간표 분석 중...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="h-4 w-4" />
                      <span>시간표 자동 분석하기</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  disabled={isAnalyzing}
                  onClick={() => {
                    setPreviewDataUrl(null);
                    setExtractedClasses([]);
                    setErrorMessage(null);
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  다른 사진 선택
                </button>
              </div>
            </div>
          </div>

          {extractedClasses.length > 0 && (
            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    인식된 수업 목록 (<span className="font-mono-num">{extractedClasses.length}</span>건)
                  </h3>
                  <p className="text-xs text-slate-500">잘못 인식된 시간이나 요일이 있으면 바로 수정 후 적용하세요.</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <label className="flex items-center gap-1.5 text-slate-600">
                    <span>시작일</span>
                    <input
                      type="date"
                      value={semesterStart}
                      onChange={(e) => setSemesterStart(e.target.value)}
                      className="font-mono-num rounded border border-slate-300 px-2 py-1 text-xs text-slate-900"
                    />
                  </label>
                  <label className="flex items-center gap-1.5 text-slate-600">
                    <span>종강일</span>
                    <input
                      type="date"
                      value={semesterEnd}
                      onChange={(e) => setSemesterEnd(e.target.value)}
                      className="font-mono-num rounded border border-slate-300 px-2 py-1 text-xs text-slate-900"
                    />
                  </label>
                </div>
              </div>

              {detectedConflicts.length > 0 && (
                <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                  <div className="flex items-center gap-1.5 font-bold">
                    <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0" />
                    <span>기존 일정·수업과 겹치는 시간이 감지되었습니다</span>
                  </div>
                  <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-amber-900">
                    {detectedConflicts.slice(0, 4).map((w) => (
                      <li key={w}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="divide-y divide-slate-200">
                {extractedClasses.map((cls, idx) => (
                  <div key={`${cls.title}_${idx}`} className="grid grid-cols-1 gap-2 py-2.5 sm:grid-cols-12 sm:items-center">
                    <input
                      type="text"
                      value={cls.title}
                      onChange={(e) => handleUpdateClass(idx, { title: e.target.value })}
                      aria-label="수업명"
                      className="rounded border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-900 sm:col-span-4"
                    />
                    <select
                      value={cls.weekday}
                      onChange={(e) => handleUpdateClass(idx, { weekday: Number(e.target.value) })}
                      aria-label="요일"
                      className="rounded border border-slate-300 bg-white px-2 py-1.5 text-xs font-medium text-slate-800 sm:col-span-2"
                    >
                      {WEEKDAY_ORDER.map((d) => (
                        <option key={d} value={d}>
                          {getWeekdayNameKo(d)}요일
                        </option>
                      ))}
                    </select>
                    <div className="flex items-center gap-1 sm:col-span-3">
                      <input
                        type="time"
                        value={cls.time}
                        onChange={(e) => handleUpdateClass(idx, { time: e.target.value })}
                        aria-label="시작 시간"
                        className="font-mono-num w-full rounded border border-slate-300 px-1.5 py-1 text-xs text-slate-900"
                      />
                      <span className="text-xs text-slate-400">~</span>
                      <input
                        type="time"
                        value={cls.endTime}
                        onChange={(e) => handleUpdateClass(idx, { endTime: e.target.value })}
                        aria-label="종료 시간"
                        className="font-mono-num w-full rounded border border-slate-300 px-1.5 py-1 text-xs text-slate-900"
                      />
                    </div>
                    <input
                      type="text"
                      value={cls.locationOrCourse ?? ''}
                      onChange={(e) => handleUpdateClass(idx, { locationOrCourse: e.target.value })}
                      placeholder="강의실"
                      aria-label="강의실"
                      className="rounded border border-slate-300 px-2 py-1.5 text-xs text-slate-700 sm:col-span-2"
                    />
                    <div className="flex justify-end sm:col-span-1">
                      <button
                        type="button"
                        onClick={() => handleRemoveClass(idx)}
                        aria-label="삭제"
                        className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={handleApplyToCalendar}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap"
                >
                  <Plus className="h-4 w-4" />
                  <span>시간표 캘린더에 일괄 적용</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {errorMessage && (
        <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
          {errorMessage}
        </div>
      )}

      {successNote && (
        <div className="mt-3 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-900">
          <Check className="h-4 w-4 text-emerald-700 shrink-0" />
          <span>{successNote}</span>
        </div>
      )}
    </section>
  );
}
