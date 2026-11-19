import { CalendarArrowUp, Check, Download, ExternalLink, Smartphone, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ScheduleCategory, ScheduleItem, SmartAlertSettings } from '../types/schedule';
import { buildGoogleCalendarUrl, downloadIcsFile } from '../utils/calendarExport';
import { formatKoreanDateShort, getCategoryLabel } from '../utils/dateUtils';

interface PhoneCalendarSyncModalProps {
  open: boolean;
  items: ScheduleItem[];
  alertSettings: SmartAlertSettings;
  onClose: () => void;
}

export function PhoneCalendarSyncModal({
  open,
  items,
  alertSettings,
  onClose,
}: PhoneCalendarSyncModalProps) {
  const [downloadedMessage, setDownloadedMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const classItems = items.filter((i) => i.category === ScheduleCategory.Class);
  const taskItems = items.filter((i) => i.category !== ScheduleCategory.Class);

  const handleDownload = (subset: ScheduleItem[], filename: string, label: string) => {
    if (subset.length === 0) return;
    downloadIcsFile(subset, filename, alertSettings);
    setDownloadedMessage(`${label} (${subset.length}건) .ics 파일을 저장했습니다. 스마트폰에서 열면 기본 캘린더 앱에 바로 등록됩니다.`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="phone-sync-title"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2">
            <Smartphone className="h-5 w-5 text-blue-600" />
            <h2 id="phone-sync-title" className="text-lg font-bold text-slate-900">
              핸드폰 캘린더 앱 연동 (.ics · Google 캘린더)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5">
          <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-4 text-xs leading-relaxed text-slate-700">
            <p className="font-bold text-slate-900">핸드폰 기본 캘린더 앱에 바로 적용하는 방법</p>
            <ul className="mt-1.5 space-y-1 text-slate-700">
              <li>
                <span className="font-semibold text-slate-900">1. 아이폰(Apple 캘린더) · 갤럭시(삼성 캘린더):</span>{' '}
                아래 <span className="font-semibold">.ics 내보내기</span> 버튼을 누른 뒤 다운로드된 파일을 열면
                휴대폰 기본 캘린더 앱이 자동으로 열리며 반복 수업과 미리알림(N일 전·N시간 전)까지 한꺼번에 추가됩니다.
              </li>
              <li>
                <span className="font-semibold text-slate-900">2. Google 캘린더 앱:</span>{' '}
                아래 개별 일정 옆의 <span className="font-semibold">Google 캘린더에 추가</span>를 누르거나,
                Google 캘린더 설정에서 .ics 파일을 가져올 수 있습니다.
              </li>
            </ul>
          </div>

          {/* Bulk .ics export buttons */}
          <div>
            <p className="mb-2.5 text-xs font-bold text-slate-800">한 번에 캘린더 파일(.ics)로 내보내기</p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <button
                type="button"
                disabled={items.length === 0}
                onClick={() => handleDownload(items, 'oneul-all-schedules.ics', '전체 일정')}
                className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-3.5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400"
              >
                <Download className="h-4 w-4 shrink-0" />
                <span>전체 일괄 (.ics · {items.length})</span>
              </button>
              <button
                type="button"
                disabled={classItems.length === 0}
                onClick={() => handleDownload(classItems, 'oneul-timetable.ics', '수업 시간표')}
                className="flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:text-slate-400"
              >
                <CalendarArrowUp className="h-4 w-4 shrink-0 text-blue-600" />
                <span>수업 시간표만 ({classItems.length})</span>
              </button>
              <button
                type="button"
                disabled={taskItems.length === 0}
                onClick={() => handleDownload(taskItems, 'oneul-tasks-plans.ics', '과제·약속')}
                className="flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:text-slate-400"
              >
                <Download className="h-4 w-4 shrink-0 text-rose-600" />
                <span>과제·약속만 ({taskItems.length})</span>
              </button>
            </div>
          </div>

          {downloadedMessage && (
            <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
              <span>{downloadedMessage}</span>
            </div>
          )}

          {/* Direct Google Calendar 1-tap links */}
          <div>
            <p className="mb-2 text-xs font-bold text-slate-800">Google 캘린더 앱에 개별 일정 바로 등록</p>
            {items.length === 0 ? (
              <p className="text-xs text-slate-500">등록된 일정이 없습니다.</p>
            ) : (
              <div className="max-h-64 divide-y divide-slate-200 overflow-y-auto rounded-lg border border-slate-200">
                {items.slice(0, 20).map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900">{item.title}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {getCategoryLabel(item.category)} ·{' '}
                        <span className="font-mono-num">
                          {formatKoreanDateShort(item.date)}
                          {item.time ? ` ${item.time}` : ''}
                        </span>
                      </p>
                    </div>
                    <a
                      href={buildGoogleCalendarUrl(item)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition-colors hover:border-blue-500 hover:text-blue-700 whitespace-nowrap shrink-0"
                    >
                      <span>Google 캘린더 추가</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="mt-6 flex justify-end border-t border-slate-200 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            닫기
          </button>
        </div>
      </div>
    </div>
  );
}
