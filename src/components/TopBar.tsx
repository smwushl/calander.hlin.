import { CalendarDays, Plus } from 'lucide-react';
import { ActiveWorkspaceView } from '../types/schedule';

interface TopBarProps {
  activeView: ActiveWorkspaceView;
  onNavigate: (view: ActiveWorkspaceView, scrollTargetId?: string) => void;
  onOpenAlertSettings: () => void;
  onOpenPhoneSync: () => void;
}

export function TopBar({
  activeView,
  onNavigate,
  onOpenAlertSettings,
  onOpenPhoneSync,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-8 px-6 py-3.5">
        {/* Zone 1: Single-element Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('input')}
          className="text-left text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
        >
          오늘일정
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          <button
            type="button"
            onClick={() => onNavigate('input')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
              activeView === 'input'
                ? 'text-slate-900 underline decoration-blue-600 decoration-2 underline-offset-8'
                : ''
            }`}
          >
            일정·과제 입력
          </button>
          <button
            type="button"
            onClick={() => onNavigate('calendar')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
              activeView === 'calendar'
                ? 'text-slate-900 underline decoration-blue-600 decoration-2 underline-offset-8'
                : ''
            }`}
          >
            캘린더 보기
          </button>
          <button
            type="button"
            onClick={onOpenAlertSettings}
            className="py-1 transition-colors whitespace-nowrap shrink-0 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            알림 설정
          </button>
          <button
            type="button"
            onClick={onOpenPhoneSync}
            className="py-1 transition-colors whitespace-nowrap shrink-0 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            핸드폰 연동
          </button>
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center shrink-0">
          {activeView === 'input' ? (
            <button
              type="button"
              onClick={() => onNavigate('calendar')}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              <CalendarDays className="h-4 w-4 shrink-0" />
              <span>캘린더 보기</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('input')}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span>일정·과제 입력</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
