import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'

type Pending = { id: number; title: string; body: string; extra?: { eventId?: string; snoozeBody?: string }; schedule?: { at: Date } }

const sys = vi.hoisted(() => ({ pending: new Map<number, unknown>(), display: 'granted', deleted: [] as string[], shared: [] as string[], shareFails: false }))
vi.mock('@capacitor/local-notifications', () => ({
  LocalNotifications: {
    checkPermissions: async () => ({ display: sys.display }),
    requestPermissions: async () => ({ display: (sys.display = 'granted') }),
    getPending: async () => ({ notifications: [...sys.pending.values()] }),
    schedule: async (o: { notifications: { id: number }[] }) => void o.notifications.forEach((n) => sys.pending.set(n.id, n)),
    cancel: async (o: { notifications: { id: number }[] }) => void o.notifications.forEach((n) => sys.pending.delete(n.id)),
  },
}))
vi.mock('@capacitor/app', () => ({ App: { addListener: async () => ({}) } }))
vi.mock('@capacitor/filesystem', () => ({
  Directory: { Cache: 'CACHE' },
  Encoding: { UTF8: 'utf8' },
  Filesystem: { writeFile: async (o: { path: string }) => ({ uri: `file:///${o.path}` }), deleteFile: async (o: { path: string }) => void sys.deleted.push(o.path) },
}))
vi.mock('@capacitor/share', () => ({
  Share: {
    share: async (o: { files: string[] }) => {
      if (sys.shareFails) throw new Error('Share canceled')
      sys.shared.push(...o.files)
    },
  },
}))

import { downloadText, setFileSaver } from '../adapters/downloadJson'
import { toLocalISO } from '../core/date'
import { emptyAppData, type CalendarEvent } from '../core/schema'
import { useAppStore } from '../store/useAppStore'
import { justCompletedOne } from './haptics'
import { toLocationError } from './location'
import { MAX_SCHEDULED, nativeNotify, notificationId, refreshNotifyState, syncEventNotifications } from './notifications'
import { shareFile } from './share'

const tomorrow = toLocalISO(new Date(Date.now() + 86_400_000))
const ev = (p: Partial<CalendarEvent>): CalendarEvent => ({ id: 'e1', title: '看牙醫', dateISO: tomorrow, start: '09:00', end: '10:00', note: '', remindMinutes: 10, ...p })
const pending = () => [...sys.pending.values()] as Pending[]
const SNOOZED = 2 ** 30 + 5

describe('iOS 行程提醒排程', () => {
  beforeEach(async () => {
    sys.pending.clear()
    sys.display = 'granted'
    vi.spyOn(useAppStore.persist, 'hasHydrated').mockReturnValue(true)
    useAppStore.setState({ ...emptyAppData(), events: [ev({})] })
    await refreshNotifyState()
  })

  it('排進系統通知：時間是開始前 10 分鐘，帶行程編號與延後時用的文字', async () => {
    await syncEventNotifications()
    expect(pending()).toHaveLength(1)
    const [n] = pending()
    expect(n!.schedule!.at).toEqual(new Date(`${tomorrow}T08:50:00`))
    expect(n!.body).toBe('10 分鐘後開始：看牙醫（09:00）')
    expect(n!.extra).toEqual({ eventId: 'e1', snoozeBody: '看牙醫 · 09:00' })
  })

  it('重複對齊不會多出通知；改時間會換掉舊的；刪掉行程會取消', async () => {
    await syncEventNotifications()
    await syncEventNotifications()
    expect(pending()).toHaveLength(1)
    useAppStore.setState({ events: [ev({ remindMinutes: 30 })] })
    await syncEventNotifications()
    expect(pending().map((n) => n.schedule!.at)).toEqual([new Date(`${tomorrow}T08:30:00`)])
    useAppStore.setState({ events: [ev({ deletedAt: 1 })] })
    await syncEventNotifications()
    expect(pending()).toEqual([])
  })

  it('延後的提醒：行程還在就保留，刪掉行程才取消；不是行程的通知不動', async () => {
    sys.pending.set(SNOOZED, { id: SNOOZED, title: '', body: '', extra: { eventId: 'e1' } })
    sys.pending.set(SNOOZED + 1, { id: SNOOZED + 1, title: '', body: '' })
    await syncEventNotifications()
    expect(sys.pending.has(SNOOZED)).toBe(true)
    useAppStore.setState({ events: [] })
    await syncEventNotifications()
    expect([...sys.pending.keys()]).toEqual([SNOOZED + 1])
  })

  it('資料還沒讀回來時不對齊，已經排好的通知不會被清掉', async () => {
    await syncEventNotifications()
    vi.spyOn(useAppStore.persist, 'hasHydrated').mockReturnValue(false)
    useAppStore.setState({ events: [] })
    await syncEventNotifications()
    expect(pending()).toHaveLength(1)
  })

  it('沒有權限時不排；允許之後馬上補排', async () => {
    sys.display = 'prompt'
    await refreshNotifyState()
    await syncEventNotifications()
    expect(nativeNotify.state()).toBe('default')
    expect(pending()).toEqual([])
    expect(await nativeNotify.request()).toBe('granted')
    await syncEventNotifications()
    expect(pending()).toHaveLength(1)
  })

  it('總數不超過 iOS 的上限', async () => {
    useAppStore.setState({ events: [ev({ recurrence: 'daily' }), ev({ id: 'e2', start: '12:00', recurrence: 'daily' })] })
    await syncEventNotifications()
    expect(pending()).toHaveLength(MAX_SCHEDULED)
  })

  it('通知編號固定，而且落在行程的範圍內', () => {
    expect(notificationId('a@2026-12-07@10')).toBe(notificationId('a@2026-12-07@10'))
    for (const k of ['a', 'b', '看牙醫', 'x'.repeat(200)]) {
      expect(notificationId(k)).toBeGreaterThan(0)
      expect(notificationId(k)).toBeLessThan(2 ** 30)
    }
  })
})

describe('iOS 其他原生功能', () => {
  it('觸覺回饋：只有剛好一筆變成完成時才震動', () => {
    const a = { id: 'a', done: false }
    const b = { id: 'b', done: false }
    const done = (x: typeof a) => ({ ...x, done: true })
    expect(justCompletedOne([a, b], [done(a), b])).toBe(true)
    expect(justCompletedOne([a, b], [done(a), b, { id: 'next', done: false }])).toBe(true)
    expect(justCompletedOne([done(a)], [a])).toBe(false)
    expect(justCompletedOne([a, b], [done(a), done(b)])).toBe(false)
    expect(justCompletedOne([], [done(a)])).toBe(false)
  })

  it('匯出改用分享面板；使用者取消時不出錯，暫存檔都會刪掉', async () => {
    const saver = vi.fn()
    setFileSaver(saver)
    downloadText('{}', 'acacia.json', 'application/json')
    setFileSaver(null)
    expect(saver).toHaveBeenCalledWith('{}', 'acacia.json')

    await shareFile('{}', 'a.json')
    expect(sys.shared).toEqual(['file:///export/a.json'])
    sys.shareFails = true
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    await expect(shareFile('{}', 'b.json')).resolves.toBeUndefined()
    expect(sys.deleted).toEqual(['export/a.json', 'export/b.json'])
  })

  it('定位錯誤代碼對應到畫面用的三種狀態', () => {
    expect(toLocationError({ code: 'OS-PLUG-GLOC-0003' })).toBe('denied')
    expect(toLocationError({ code: 'OS-PLUG-GLOC-0007' })).toBe('denied')
    expect(toLocationError({ code: 'OS-PLUG-GLOC-0010' })).toBe('timeout')
    expect(toLocationError(undefined)).toBe('unavailable')
  })
})
