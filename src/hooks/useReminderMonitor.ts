import { useEffect, useRef } from 'react'
import { getLocationAdapter } from '../adapters/geofence'
import { showNotification } from '../adapters/notify'
import { createTracker, hasCoords, type FireEvent } from '../core/reminders'
import type { Reminder } from '../core/schema'
import i18n from '../i18n'
import { useAppStore } from '../store/useAppStore'
import { useReminderRuntime } from '../store/useReminderRuntime'

/** 同一條規則同一個方向的通知會互相取代 */
export const reminderTag = (r: Reminder, kind: FireEvent['kind']) => `reminder:${r.id}:${kind}`

/** 系統通知的文字 */
export function reminderMessage(r: Reminder, kind: FireEvent['kind']) {
  const t = i18n.t.bind(i18n)
  return { title: t('reminders.notify.title'), body: t(`reminders.notify.${kind}`, { place: r.place, items: r.items.join(t('reminders.itemSep')) }) }
}

/** 發出一次提醒：頁面內橫幅 + 系統通知。測試按鈕與真正的進出偵測共用 */
export function fireReminder({ reminder, kind }: FireEvent, notify = true) {
  useReminderRuntime.getState().push(reminder, kind)
  if (!notify) return
  const { title, body } = reminderMessage(reminder, kind)
  showNotification(title, body, reminderTag(reminder, kind))
}

/**
 * 在背景監看位置。有至少一個「已啟用且有座標」的提醒才會開始定位，
 * 沒有就不碰定位權限。進出判斷在 core/reminders 的 tracker，這裡只負責接線。
 */
export function useReminderMonitor() {
  const reminders = useAppStore((s) => s.reminders)
  const setStatus = useReminderRuntime((s) => s.setStatus)
  const tracker = useRef(createTracker())
  // 只有「會影響偵測」的欄位變了才重新開始監看，勾選提醒清單不會觸發
  const watchKey = JSON.stringify(reminders.filter((r) => r.enabled && hasCoords(r)).map((r) => [r.id, r.lat, r.lng, r.radius]))

  useEffect(() => {
    if (JSON.parse(watchKey).length === 0) {
      setStatus('idle')
      return
    }
    const adapter = getLocationAdapter()
    if (!adapter.supported) {
      setStatus('unsupported')
      return
    }
    setStatus('watching')
    const bg = adapter.background
    const stop = adapter.watch(
      (fix) => {
        // 不在畫面上時由系統偵測，這裡不處理，避免同一次進出通知兩次
        if (bg?.isOn() && document.hidden) return
        setStatus('watching')
        for (const e of tracker.current.update(useAppStore.getState().reminders, fix, new Date())) {
          if (bg?.isOn()) void bg.claim(e.reminder.id, e.kind).then((fresh) => fireReminder(e, fresh))
          else fireReminder(e)
        }
      },
      (err) => setStatus(err === 'denied' ? 'denied' : 'error'),
    )
    // 離開畫面期間的進出系統已經提醒過，回來後從目前位置重新開始判斷
    const restart = () => {
      if (bg?.isOn()) tracker.current = createTracker()
    }
    document.addEventListener('visibilitychange', restart)
    return () => {
      document.removeEventListener('visibilitychange', restart)
      stop()
    }
  }, [watchKey, setStatus])
}
