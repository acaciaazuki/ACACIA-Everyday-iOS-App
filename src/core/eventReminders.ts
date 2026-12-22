import { addDays, toLocalISO } from './date'
import type { CalendarEvent } from './schema'
import { coversDay, spanOn } from './span'

/**
 * 行程提醒：在行程開始前幾分鐘提醒（存在行程的 remindMinutes）。
 * 只有有開始時間的行程才有提醒（整天行程沒有「開始前」）；重複行程每一期都提醒，略過的那一期不提醒。
 * 這裡只負責算「哪些提醒到時間了」，通知與畫面提示在 hooks/useEventReminderMonitor。
 */

/** 表單提供的選項（分鐘）：準時、5、10、15、30 分鐘、1、2 小時、1 天前 */
export const REMIND_OPTIONS = [0, 5, 10, 15, 30, 60, 120, 1440] as const
/**
 * 錯過多久以內還補提醒：電腦睡眠、分頁在背景被暫停後醒來，10 分鐘內的提醒照樣跳出；
 * 再晚就不補，免得打開 App 時一次跳出一堆早就過去的提醒。
 */
export const REMIND_GRACE_MS = 10 * 60_000

export interface DueReminder {
  /** 同一期、同一個提前時間只提醒一次的識別字串 */
  key: string
  event: CalendarEvent
  /** 這一期的開始日 */
  dateISO: string
  /** 開始時間（HH:mm） */
  start: string
  minutes: number
}

const at = (iso: string, hhmm: string) => new Date(`${iso}T${hhmm}:00`)

/** 有提醒的行程（沒被刪除、有開始時間） */
const hasReminder = (e: CalendarEvent) => e.remindMinutes !== undefined && e.deletedAt === undefined && Boolean(e.start) && Boolean(e.dateISO)

/** 行程在 iso 那天開始的那一期要在什麼時候提醒；那天沒有開始任何一期時回傳 null */
function reminderOn(e: CalendarEvent, iso: string): { reminder: DueReminder; fireAt: number } | null {
  const minutes = e.remindMinutes
  if (minutes === undefined || !coversDay(e, iso)) return null
  // 跨日行程只在第一天的開始時間提醒
  const pos = spanOn(e, iso).pos
  if (pos !== 'single' && pos !== 'start') return null
  return { reminder: { key: `${e.id}@${iso}@${minutes}`, event: e, dateISO: iso, start: e.start, minutes }, fireAt: at(iso, e.start).getTime() - minutes * 60_000 }
}

/**
 * 在 (from, to] 這段時間到期的提醒（to 往前超過 REMIND_GRACE_MS 的不算）。
 * 開始日可能是今天或明天（提前一天的提醒），所以檢查 from 那天起到 to 隔天為止的每一天。
 */
export function dueEventReminders(events: readonly CalendarEvent[], from: Date, to: Date): DueReminder[] {
  const lower = Math.max(from.getTime(), to.getTime() - REMIND_GRACE_MS)
  const upper = to.getTime()
  if (upper <= lower) return []
  const out: DueReminder[] = []
  const firstDay = toLocalISO(new Date(lower))
  const lastDay = addDays(toLocalISO(to), 1)
  for (const e of events) {
    if (!hasReminder(e)) continue
    for (let iso = firstDay; iso <= lastDay; iso = addDays(iso, 1)) {
      const r = reminderOn(e, iso)
      if (r && r.fireAt > lower && r.fireAt <= upper) out.push(r.reminder)
    }
  }
  return out
}

/** 重複行程往後預排幾天（每次打開 App 都會重新往後補） */
export const SCHEDULE_DAYS = 60

/**
 * from 之後的提醒，由近到遠最多 limit 個（iOS App 用來預先排進系統通知，App 關掉也會跳出）。
 * 單次行程不限多久以後；重複行程只看未來 SCHEDULE_DAYS 天。
 */
export function upcomingEventReminders(events: readonly CalendarEvent[], from: Date, limit: number): (DueReminder & { fireAt: number })[] {
  const out: (DueReminder & { fireAt: number })[] = []
  const today = toLocalISO(from)
  const lastDay = addDays(today, SCHEDULE_DAYS)
  const add = (e: CalendarEvent, iso: string) => {
    const r = reminderOn(e, iso)
    if (r && r.fireAt > from.getTime()) out.push({ ...r.reminder, fireAt: r.fireAt })
  }
  for (const e of events) {
    if (!hasReminder(e)) continue
    if (!e.recurrence || e.recurrence === 'none') add(e, e.dateISO)
    else for (let iso = e.dateISO > today ? e.dateISO : today; iso <= lastDay; iso = addDays(iso, 1)) add(e, iso)
  }
  return out.sort((a, b) => a.fireAt - b.fireAt).slice(0, limit)
}
