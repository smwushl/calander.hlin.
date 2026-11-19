import { Bell, Plus, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { SmartAlertSettings } from '../types/schedule';

interface SmartAlertSettingsModalProps {
  open: boolean;
  settings: SmartAlertSettings;
  onClose: () => void;
  onSave: (updated: SmartAlertSettings) => void;
}

const DAY_PRESETS = [
  { value: 0, label: '당일' },
  { value: 1, label: '1일 전' },
  { value: 2, label: '2일 전' },
  { value: 3, label: '3일 전' },
  { value: 7, label: '7일 전' },
];

const HOUR_PRESETS = [
  { value: 1, label: '1시간 전' },
  { value: 3, label: '3시간 전' },
  { value: 6, label: '6시간 전' },
  { value: 12, label: '12시간 전' },
  { value: 24, label: '24시간 전' },
];

export function SmartAlertSettingsModal({
  open,
  settings,
  onClose,
  onSave,
}: SmartAlertSettingsModalProps) {
  const [draft, setDraft] = useState<SmartAlertSettings>(settings);
  const [customDays, setCustomDays] = useState('');
  const [customHours, setCustomHours] = useState('');
  const [permissionState, setPermissionState] = useState<NotificationPermission | 'unsupported'>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });

  useEffect(() => {
    if (open) setDraft(settings);
  }, [open, settings]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const toggleDay = (d: number) => {
    setDraft((prev) => ({
      ...prev,
      daysBefore: prev.daysBefore.includes(d)
        ? prev.daysBefore.filter((x) => x !== d)
        : [...prev.daysBefore, d].sort((a, b) => a - b),
    }));
  };

  const toggleHour = (h: number) => {
    setDraft((prev) => ({
      ...prev,
      hoursBefore: prev.hoursBefore.includes(h)
        ? prev.hoursBefore.filter((x) => x !== h)
        : [...prev.hoursBefore, h].sort((a, b) => a - b),
    }));
  };

  const addCustomDay = () => {
    const val = Number(customDays);
    if (!Number.isInteger(val) || val < 0 || val > 30) return;
    if (!draft.daysBefore.includes(val)) {
      setDraft((prev) => ({
        ...prev,
        daysBefore: [...prev.daysBefore, val].sort((a, b) => a - b),
      }));
    }
    setCustomDays('');
  };

  const addCustomHour = () => {
    const val = Number(customHours);
    if (!Number.isInteger(val) || val < 1 || val > 72) return;
    if (!draft.hoursBefore.includes(val)) {
      setDraft((prev) => ({
        ...prev,
        hoursBefore: [...prev.hoursBefore, val].sort((a, b) => a - b),
      }));
    }
    setCustomHours('');
  };

  const handleEnablePush = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    const res = await Notification.requestPermission();
    setPermissionState(res);
    if (res === 'granted') {
      setDraft((prev) => ({ ...prev, browserPushEnabled: true }));
      new Notification('스마트 미리알림 활성화', {
        body: '설정한 N일 전 · N시간 전 기준에 맞춰 자동으로 알림을 보내드립니다.',
      });
    }
  };

  const handleApply = () => {
    onSave(draft);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="smart-alert-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-blue-600" />
            <h2 id="smart-alert-title" className="text-lg font-bold text-slate-900">
              스마트 알림 시점 설정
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
          {/* Master Enable Toggle */}
          <label className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-slate-900">자동 임박 알림 사용</p>
              <p className="text-xs text-slate-500">마감일·중요 일정이 설정한 시점에 도달하면 알려줍니다.</p>
            </div>
            <input
              type="checkbox"
              checked={draft.enabled}
              onChange={(e) => setDraft((prev) => ({ ...prev, enabled: e.target.checked }))}
              className="h-4 w-4 accent-blue-600"
            />
          </label>

          {/* N일 전 설정 */}
          <div>
            <p className="mb-2 text-xs font-bold text-slate-800">일 단위 미리알림 (N일 전)</p>
            <div className="flex flex-wrap gap-1.5">
              {DAY_PRESETS.map((p) => (
                <button
                  key={p.value}
                  type="button"
                  onClick={() => toggleDay(p.value)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    draft.daysBefore.includes(p.value)
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {p.label}
                </button>
              ))}
              {draft.daysBefore
                .filter((d) => !DAY_PRESETS.some((p) => p.value === d))
                .map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => toggleDay(d)}
                    className="rounded-lg border border-blue-600 bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    {d}일 전 ×
                  </button>
                ))}
            </div>

            <div className="mt-2.5 flex items-center gap-2">
              <input
                type="number"
                min={0}
                max={30}
                value={customDays}
                onChange={(e) => setCustomDays(e.target.value)}
                placeholder="직접 입력 (예: 5)"
                className="font-mono-num w-36 rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
              />
              <button
                type="button"
                onClick={addCustomDay}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>일 전 추가</span>
              </button>
            </div>
          </div>

          {/* N시간 전 설정 */}
          <div>
            <p className="mb-2 text-xs font-bold text-slate-800">시간 단위 미리알림 (N시간 전)</p>
            <div className="flex flex-wrap gap-1.5">
              {HOUR_PRESETS.map((p) => (
                <button
                  key={p.value}
                  type="button"
                  onClick={() => toggleHour(p.value)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    draft.hoursBefore.includes(p.value)
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {p.label}
                </button>
              ))}
              {draft.hoursBefore
                .filter((h) => !HOUR_PRESETS.some((p) => p.value === h))
                .map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => toggleHour(h)}
                    className="rounded-lg border border-blue-600 bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    {h}시간 전 ×
                  </button>
                ))}
            </div>

            <div className="mt-2.5 flex items-center gap-2">
              <input
                type="number"
                min={1}
                max={72}
                value={customHours}
                onChange={(e) => setCustomHours(e.target.value)}
                placeholder="직접 입력 (예: 2)"
                className="font-mono-num w-36 rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
              />
              <button
                type="button"
                onClick={addCustomHour}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>시간 전 추가</span>
              </button>
            </div>
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 px-4 py-3">
            <div>
              <p className="text-xs font-semibold text-slate-900">중요도 &apos;높음&apos; 항목만 시간 단위 알림</p>
              <p className="text-[11px] text-slate-500">끄면 모든 과제·수업·약속에 N시간 전 알림이 적용됩니다.</p>
            </div>
            <input
              type="checkbox"
              checked={draft.onlyHighForHourly}
              onChange={(e) => setDraft((prev) => ({ ...prev, onlyHighForHourly: e.target.checked }))}
              className="h-4 w-4 accent-blue-600"
            />
          </label>

          {permissionState !== 'unsupported' && (
            <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
              <div>
                <p className="text-xs font-semibold text-slate-900">브라우저 푸시 알림</p>
                <p className="text-[11px] text-slate-500">
                  {permissionState === 'granted'
                    ? '알림 권한이 허용되어 있습니다.'
                    : '브라우저·모바일 웹 푸시 알림을 받으려면 권한을 허용하세요.'}
                </p>
              </div>
              {permissionState === 'granted' ? (
                <input
                  type="checkbox"
                  checked={draft.browserPushEnabled}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, browserPushEnabled: e.target.checked }))
                  }
                  className="h-4 w-4 accent-blue-600"
                />
              ) : (
                <button
                  type="button"
                  onClick={handleEnablePush}
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
                >
                  권한 허용하기
                </button>
              )}
            </div>
          )}
        </div>

        <div className="mt-6 flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            취소
          </button>
          <button
            type="button"
            onClick={handleApply}
            className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            알림 설정 저장
          </button>
        </div>
      </div>
    </div>
  );
}
