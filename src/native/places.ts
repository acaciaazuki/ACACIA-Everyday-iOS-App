import { App } from '@capacitor/app'
import { registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import type { BackgroundPlaces } from '../adapters/geofence'
import { hasCoords, isDayActive, toMinutes } from '../core/reminders'
import type { Reminder } from '../core/schema'
import { reminderMessage, reminderTag } from '../hooks/useReminderMonitor'
import i18n from '../i18n'
import { useAppStore } from '../store/useAppStore'
import { useReminderRuntime } from '../store/useReminderRuntime'
import { alertNotificationId } from './notifications'

/**
 * 防遺漏提醒的背景偵測：把規則交給 ios/App/App/PlaceMonitor.swift，
 * App 關著時由 iOS 判斷進出、原生端檢查星期與時段後發通知。
 */
interface BackgroundPlacesPlugin {
  sync(o: { rules: string }): Promise<void>
  getState(): Promise<{ on: boolean }>
  requestAlways(): Promise<void>
  /** fresh：這次進出還沒通知過 */
  claim(o: { id: string; kind: 'arrive' | 'leave' }): Promise<{ fresh: boolean }>
  /** App 關著時發過、還沒在畫面上顯示的提醒 */
  takeAlerts(): Promise<{ alerts: { id: string; kind: 'arrive' | 'leave' }[] }>
  addListener(name: 'stateChange', fn: (s: { on: boolean }) => void): Promise<PluginListenerHandle>
}
const Places = registerPlugin<BackgroundPlacesPlugin>('BackgroundPlaces')

/** 傳給原生端的規則（格式對應 PlaceMonitor.swift 的 PlaceRule） */
export const toPlaceRules = (reminders: Reminder[]) =>
  reminders.flatMap((r) =>
    r.enabled && hasCoords(r)
      ? [
          {
            id: r.id,
            lat: r.lat,
            lng: r.lng,
            radius: r.radius,
            trigger: r.trigger,
            days: [0, 1, 2, 3, 4, 5, 6].filter((d) => isDayActive(r, d)),
            start: r.start ? toMinutes(r.start) : undefined,
            end: r.end ? toMinutes(r.end) : undefined,
            notificationId: alertNotificationId(reminderTag(r, r.trigger)),
            tag: reminderTag(r, r.trigger),
            ...reminderMessage(r, r.trigger),
          },
        ]
      : [],
  )

let on = false
const listeners = new Set<() => void>()
const setOn = (next: boolean) => {
  if (next === on) return
  on = next
  listeners.forEach((fn) => fn())
}

export const nativeBackground: BackgroundPlaces = {
  isOn: () => on,
  subscribe(fn) {
    listeners.add(fn)
    return () => listeners.delete(fn)
  },
  request: () => void Places.requestAlways().catch((e) => console.error('要求背景定位權限失敗', e)),
  async claim(id, kind) {
    try {
      return (await Places.claim({ id, kind })).fresh
    } catch {
      return true // 問不到就照樣通知，寧可多一則也不要漏掉
    }
  },
}

export async function syncPlaces() {
  // 資料還沒從檔案讀回來時提醒是空的，這時同步會把監測全部取消
  if (!useAppStore.persist.hasHydrated()) return
  await Places.sync({ rules: JSON.stringify(toPlaceRules(useAppStore.getState().reminders)) }).catch((e) => console.error('同步地點提醒失敗', e))
}

/** App 關著時發過的提醒，打開 App 後補上可以勾選物品的卡片 */
export async function showMissedAlerts() {
  if (!useAppStore.persist.hasHydrated()) return
  const { alerts } = await Places.takeAlerts().catch(() => ({ alerts: [] }))
  for (const a of alerts) {
    const r = useAppStore.getState().reminders.find((x) => x.id === a.id)
    if (r) useReminderRuntime.getState().push(r, a.kind)
  }
}

export function startBackgroundPlaces() {
  const load = () => void syncPlaces().then(showMissedAlerts)
  void Places.addListener('stateChange', (s) => setOn(s.on))
  void Places.getState().then((s) => setOn(s.on)).catch((e) => console.error('讀取背景定位狀態失敗', e))
  load()
  useAppStore.persist.onFinishHydration(load)
  useAppStore.subscribe((s, prev) => s.reminders !== prev.reminders && void syncPlaces())
  i18n.on('languageChanged', () => void syncPlaces())
  void App.addListener('resume', () => void showMissedAlerts())
}
