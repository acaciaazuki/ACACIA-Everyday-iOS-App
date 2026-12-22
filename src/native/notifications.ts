import { App } from '@capacitor/app'
import { LocalNotifications } from '@capacitor/local-notifications'
import type { NotifyAdapter, NotifyState } from '../adapters/notify'
import { upcomingEventReminders } from '../core/eventReminders'
import { formatTime } from '../core/time'
import { reminderText } from '../hooks/useEventReminderMonitor'
import i18n from '../i18n'
import { useAppStore } from '../store/useAppStore'

/**
 * iOS 本機通知：行程提醒預先排進系統，App 完全關掉也會準時跳出。
 * 行程有變動、切回 App、換語言時重新對齊（多的取消、少的補上）。
 */

/** iOS 每個 App 最多排 64 個通知，留幾個給「10 分鐘後再提醒」與防遺漏提醒 */
export const MAX_SCHEDULED = 58
/** 行程提醒的編號範圍 [1, 2^30)；更大的編號留給延後提醒（AcaciaViewController.swift）與防遺漏提醒 */
const EVENT_ID_LIMIT = 2 ** 30
/** 通知類型與延後按鈕的代碼，跟 ios/App/App/AcaciaViewController.swift 一致 */
const EVENT_ACTION_TYPE = 'acacia-event'
const SNOOZE_ACTION = 'acacia-snooze-10'

/** 同一個字串永遠得到同一個編號（FNV-1a），重排時才會取代舊的而不是多出一則 */
export function notificationId(key: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 0x01000193)
  return ((h >>> 0) % (EVENT_ID_LIMIT - 1)) + 1
}

/** 防遺漏提醒的通知編號；App 開著（這裡）或關著（PlaceMonitor.swift）發的都用同一個 */
export const alertNotificationId = (tag: string) => EVENT_ID_LIMIT + notificationId(tag) - 1

const toState = (display: string): NotifyState => (display === 'granted' || display === 'denied' ? display : 'default')

let state: NotifyState = 'default'

export async function refreshNotifyState() {
  try {
    state = toState((await LocalNotifications.checkPermissions()).display)
  } catch (e) {
    console.error('讀取通知權限失敗', e)
  }
}

export const nativeNotify: NotifyAdapter = {
  schedulesEvents: true,
  state: () => state,
  async request() {
    try {
      state = toState((await LocalNotifications.requestPermissions()).display)
    } catch (e) {
      console.error('要求通知權限失敗', e)
    }
    // 剛允許：把已經設好的行程提醒全部排進去
    void syncEventNotifications()
    return state
  },
  show(title, body, tag) {
    void LocalNotifications.schedule({ notifications: [{ id: alertNotificationId(tag), title, body, extra: { tag } }] }).catch((e) => console.error('發送通知失敗', e))
  },
}

async function syncNow() {
  // 資料還沒從檔案讀回來時行程是空的，這時對齊會把排好的通知全部取消
  if (state !== 'granted' || !useAppStore.persist.hasHydrated()) return
  const { events } = useAppStore.getState()
  const live = new Set(events.filter((e) => e.deletedAt === undefined).map((e) => e.id))
  const wanted = new Map(upcomingEventReminders(events, new Date(), MAX_SCHEDULED).map((r) => [notificationId(r.key), r]))

  const { notifications: pending } = await LocalNotifications.getPending()
  const stale = pending.filter((n) => {
    const eventId: unknown = n.extra?.eventId
    if (typeof eventId !== 'string') return false
    // 延後的提醒：只有行程被刪掉時才取消
    return n.id < EVENT_ID_LIMIT ? !wanted.has(n.id) : !live.has(eventId)
  })
  if (stale.length) await LocalNotifications.cancel({ notifications: stale.map(({ id }) => ({ id })) })
  if (wanted.size === 0) return
  await LocalNotifications.schedule({
    notifications: [...wanted].map(([id, r]) => ({
      id,
      title: i18n.t('event.remind.notifyTitle'),
      body: reminderText(r),
      schedule: { at: new Date(r.fireAt) },
      actionTypeId: EVENT_ACTION_TYPE,
      // snoozeBody：延後 10 分鐘後「10 分鐘後開始」已經不對，改用不含倒數的文字
      extra: { eventId: r.event.id, snoozeBody: `${r.event.title} · ${formatTime(r.start)}` },
    })),
  })
}

let queue: Promise<void> = Promise.resolve()
/** 依序執行，前一次還沒排完不會互相蓋掉 */
export function syncEventNotifications(): Promise<void> {
  queue = queue.then(syncNow).catch((e) => console.error('排程行程提醒失敗', e))
  return queue
}

const SYNC_DELAY_MS = 400
let timer: ReturnType<typeof setTimeout> | undefined
const syncSoon = () => {
  clearTimeout(timer)
  timer = setTimeout(() => void syncEventNotifications(), SYNC_DELAY_MS)
}

const registerActions = () =>
  LocalNotifications.registerActionTypes({ types: [{ id: EVENT_ACTION_TYPE, actions: [{ id: SNOOZE_ACTION, title: i18n.t('event.remind.snooze') }] }] }).catch((e) => console.error('註冊通知按鈕失敗', e))

/** 行程資料已經從檔案讀回來 */
const hydrated = () => (useAppStore.persist.hasHydrated() ? Promise.resolve() : new Promise<void>((r) => useAppStore.persist.onFinishHydration(() => r())))

/** 點通知打開那一筆行程（App 剛被通知叫醒時，要等資料讀回來才找得到） */
async function openEvent(id: unknown) {
  if (typeof id !== 'string') return
  await hydrated()
  const { router } = await import('../app/router')
  await router.navigate(`/calendar?open=${encodeURIComponent(id)}`)
}

/** 點防遺漏提醒的通知：打開提醒頁 */
async function openReminders() {
  const { router } = await import('../app/router')
  await router.navigate('/reminders')
}

export function startEventNotifications() {
  void registerActions()
  syncSoon()
  useAppStore.persist.onFinishHydration(syncSoon)
  useAppStore.subscribe((s, prev) => s.events !== prev.events && syncSoon())
  i18n.on('languageChanged', () => {
    void registerActions()
    syncSoon()
  })
  // 切回 App：權限可能在系統設定改過，重複行程也要往後補
  void App.addListener('resume', () => void refreshNotifyState().then(syncEventNotifications))
  void LocalNotifications.addListener('localNotificationActionPerformed', (e) => {
    if (e.actionId !== 'tap') return
    const extra = e.notification.extra
    if (String(extra?.tag ?? '').startsWith('reminder:')) void openReminders()
    else void openEvent(extra?.eventId)
  })
}
