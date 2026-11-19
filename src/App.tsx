/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Bell, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { CalendarWorkspace } from './components/CalendarWorkspace';
import { InputWorkspace } from './components/InputWorkspace';
import { PhoneCalendarSyncModal } from './components/PhoneCalendarSyncModal';
import { ScheduleEditModal } from './components/ScheduleEditModal';
import { SmartAlertSettingsModal } from './components/SmartAlertSettingsModal';
import { TopBar } from './components/TopBar';
import { createInitialSchedules } from './data/initialSchedules';
import {
  ActiveWorkspaceView,
  ScheduleItem,
  SmartAlertSettings,
  TriggeredSmartAlert,
} from './types/schedule';
import { DEFAULT_SMART_ALERT_SETTINGS, evaluateTriggeredAlerts } from './utils/smartAlertUtils';

const STORAGE_KEY = 'oneul_schedule_items_v1';
const ALERT_SETTINGS_KEY = 'oneul_smart_alert_settings_v1';

function loadInitialItems(): ScheduleItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch {
    // Fallback to initial sample data
  }
  return createInitialSchedules();
}

function loadAlertSettings(): SmartAlertSettings {
  try {
    const raw = localStorage.getItem(ALERT_SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return { ...DEFAULT_SMART_ALERT_SETTINGS, ...parsed };
      }
    }
  } catch {
    // Fallback to default alert settings
  }
  return DEFAULT_SMART_ALERT_SETTINGS;
}

export default function App() {
  const [activeView, setActiveView] = useState<ActiveWorkspaceView>('input');
  const [items, setItems] = useState<ScheduleItem[]>(loadInitialItems);
  const [alertSettings, setAlertSettings] = useState<SmartAlertSettings>(loadAlertSettings);
  const [editingItem, setEditingItem] = useState<ScheduleItem | null>(null);
  const [alertSettingsOpen, setAlertSettingsOpen] = useState(false);
  const [phoneSyncOpen, setPhoneSyncOpen] = useState(false);
  const [liveReminderToast, setLiveReminderToast] = useState<TriggeredSmartAlert | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors
    }
  }, [items]);

  useEffect(() => {
    try {
      localStorage.setItem(ALERT_SETTINGS_KEY, JSON.stringify(alertSettings));
    } catch {
      // Ignore storage quota errors
    }
  }, [alertSettings]);

  // Real-time Smart Alert Watcher based on user-configured N일 전 / N시간 전 rules
  useEffect(() => {
    if (!alertSettings.enabled) return;

    const checkAndNotify = () => {
      const triggered = evaluateTriggeredAlerts(items, alertSettings, new Date());
      if (triggered.length === 0) return;

      for (const alert of triggered) {
        const sentKey = `oneul_sent_${alert.alertKey}`;
        if (sessionStorage.getItem(sentKey)) continue;

        sessionStorage.setItem(sentKey, '1');
        setLiveReminderToast(alert);

        if (
          alertSettings.browserPushEnabled &&
          typeof window !== 'undefined' &&
          'Notification' in window &&
          Notification.permission === 'granted'
        ) {
          new Notification(`[${alert.ruleLabel}] ${alert.item.title}`, {
            body: `${alert.date}${alert.item.time ? ' ' + alert.item.time : ''} 예정`,
          });
        }
        break;
      }
    };

    checkAndNotify();
    const timer = window.setInterval(checkAndNotify, 30000);
    return () => window.clearInterval(timer);
  }, [items, alertSettings]);

  const handleNavigate = (view: ActiveWorkspaceView, scrollTargetId?: string) => {
    setActiveView(view);
    if (scrollTargetId) {
      window.setTimeout(() => {
        const el = document.getElementById(scrollTargetId);
        el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleAddItems = (newItems: ScheduleItem[]) => {
    setItems((prev) => [...newItems, ...prev]);
  };

  const handleToggleComplete = (id: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, completed: !item.completed } : item))
    );
  };

  const handleSaveEdit = (updated: ScheduleItem) => {
    setItems((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
  };

  const handleDeleteItem = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleExcludeRecurringDate = (itemId: string, dateKey: string) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== itemId) return item;
        const existing = item.excludedDates ?? [];
        if (existing.includes(dateKey)) return item;
        return { ...item, excludedDates: [...existing, dateKey] };
      })
    );
  };

  const handleResetSample = () => {
    setItems(createInitialSchedules());
  };

  const handleClearAll = () => {
    setItems([]);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <TopBar
        activeView={activeView}
        onNavigate={handleNavigate}
        onOpenAlertSettings={() => setAlertSettingsOpen(true)}
        onOpenPhoneSync={() => setPhoneSyncOpen(true)}
      />

      {liveReminderToast && (
        <div className="mx-auto mt-4 max-w-[1400px] px-6">
          <div className="flex items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-950">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-amber-700 shrink-0" />
              <span>
                <span className="font-bold">[{liveReminderToast.ruleLabel}]</span>{' '}
                <span className="font-semibold">{liveReminderToast.item.title}</span> (
                <span className="font-mono-num">
                  {liveReminderToast.date}
                  {liveReminderToast.item.time ? ` ${liveReminderToast.item.time}` : ''}
                </span>
                )
              </span>
            </div>
            <button
              type="button"
              onClick={() => setLiveReminderToast(null)}
              aria-label="알림 닫기"
              className="rounded p-1 text-amber-800 hover:bg-amber-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {activeView === 'input' ? (
        <InputWorkspace
          items={items}
          alertSettings={alertSettings}
          onAddItems={handleAddItems}
          onToggleComplete={handleToggleComplete}
          onEditItem={setEditingItem}
          onDeleteItem={handleDeleteItem}
          onResetSample={handleResetSample}
          onClearAll={handleClearAll}
          onOpenCalendar={() => handleNavigate('calendar', 'today-briefing')}
          onOpenAlertSettings={() => setAlertSettingsOpen(true)}
          onOpenPhoneSync={() => setPhoneSyncOpen(true)}
        />
      ) : (
        <CalendarWorkspace
          items={items}
          alertSettings={alertSettings}
          onAddItems={handleAddItems}
          onToggleComplete={handleToggleComplete}
          onEditItem={setEditingItem}
          onDeleteItem={handleDeleteItem}
          onExcludeRecurringDate={handleExcludeRecurringDate}
          onGoToInput={() => handleNavigate('input')}
          onOpenAlertSettings={() => setAlertSettingsOpen(true)}
          onOpenPhoneSync={() => setPhoneSyncOpen(true)}
        />
      )}

      <ScheduleEditModal
        item={editingItem}
        onClose={() => setEditingItem(null)}
        onSave={handleSaveEdit}
      />

      <SmartAlertSettingsModal
        open={alertSettingsOpen}
        settings={alertSettings}
        onClose={() => setAlertSettingsOpen(false)}
        onSave={setAlertSettings}
      />

      <PhoneCalendarSyncModal
        open={phoneSyncOpen}
        items={items}
        alertSettings={alertSettings}
        onClose={() => setPhoneSyncOpen(false)}
      />
    </div>
  );
}
