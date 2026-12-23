import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'

type Alert = { id: string; kind: 'arrive' | 'leave' }
const sys = vi.hoisted(() => ({ synced: [] as string[], alerts: [] as { id: string; kind: string }[] }))
vi.mock('@capacitor/core', async (original) => ({
  ...(await original<object>()),
  registerPlugin: () => ({
    sync: async (o: { rules: string }) => void sys.synced.push(o.rules),
    takeAlerts: async () => ({ alerts: sys.alerts.splice(0) as Alert[] }),
    claim: async () => Promise.reject(new Error('沒有回應')),
  }),
}))
vi.mock('@capacitor/local-notifications', () => ({ LocalNotifications: {} }))
vi.mock('@capacitor/app', () => ({ App: {} }))

import { emptyAppData, type Reminder } from '../core/schema'
import i18n from '../i18n'
import { useAppStore } from '../store/useAppStore'
import { useReminderRuntime } from '../store/useReminderRuntime'
import { alertNotificationId } from './notifications'
import { nativeBackground, showMissedAlerts, syncPlaces, toPlaceRules } from './places'

const rem = (p: Partial<Reminder> = {}): Reminder => ({ id: 'r1', place: '公司', lat: 25.033, lng: 121.5654, radius: 300, trigger: 'leave', days: 'weekdays', customDays: [], start: '08:00', end: '', items: ['錢包', '鑰匙'], enabled: true, ...p })

describe('App 關著時的防遺漏提醒', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('zh-TW')
    sys.synced = []
    sys.alerts = []
    vi.spyOn(useAppStore.persist, 'hasHydrated').mockReturnValue(true)
    useAppStore.setState({ ...emptyAppData(), reminders: [rem()] })
    useReminderRuntime.setState({ alerts: [] })
  })

  it('規則換成原生端的格式，文字是使用者的語言', () => {
    expect(toPlaceRules([rem()])).toEqual([
      { id: 'r1', lat: 25.033, lng: 121.5654, radius: 300, trigger: 'leave', days: [1, 2, 3, 4, 5], start: 480, end: undefined, notificationId: alertNotificationId('reminder:r1:leave'), tag: 'reminder:r1:leave', title: '防遺漏提醒', body: '離開公司：請確認 錢包、鑰匙' },
    ])
  })

  it('停用或沒有座標的提醒不監測', () => {
    expect(toPlaceRules([rem({ enabled: false }), rem({ lat: undefined, lng: undefined })])).toEqual([])
  })

  it('資料還沒讀回來時不同步，已經在監測的地點不會被清掉', async () => {
    vi.spyOn(useAppStore.persist, 'hasHydrated').mockReturnValue(false)
    await syncPlaces()
    expect(sys.synced).toEqual([])
  })

  it('打開 App 時補上關著期間的提醒卡片；提醒已刪除就不顯示', async () => {
    sys.alerts = [{ id: 'r1', kind: 'leave' }, { id: 'gone', kind: 'leave' }]
    await showMissedAlerts()
    expect(useReminderRuntime.getState().alerts.map((a) => a.id)).toEqual(['r1:leave'])
  })

  it('原生端沒有回應時照樣通知', async () => {
    expect(await nativeBackground.claim('r1', 'leave')).toBe(true)
  })
})
