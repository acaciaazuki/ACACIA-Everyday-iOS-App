import { describe, expect, it } from 'vitest'
import { SCHEDULE_DAYS, dueEventReminders, upcomingEventReminders } from './eventReminders'
import type { CalendarEvent } from './schema'

const ev = (p: Partial<CalendarEvent>): CalendarEvent => ({ id: 'e', title: '看牙醫', dateISO: '2026-12-07', start: '09:00', end: '10:00', note: '', ...p })
const t = (iso: string, hhmm: string) => new Date(`${iso}T${hhmm}:00`)

describe('行程提醒到期判斷', () => {
  it('開始前 10 分鐘：區間跨過 08:50 才提醒，同一段時間只出現一次', () => {
    const e = ev({ remindMinutes: 10 })
    expect(dueEventReminders([e], t('2026-12-07', '08:49'), t('2026-12-07', '08:50'))).toHaveLength(1)
    expect(dueEventReminders([e], t('2026-12-07', '08:50'), t('2026-12-07', '08:51'))).toHaveLength(0)
    expect(dueEventReminders([e], t('2026-12-07', '08:40'), t('2026-12-07', '08:49'))).toHaveLength(0)
  })

  it('沒設提醒、整天行程、已刪除的行程都不提醒', () => {
    const from = t('2026-12-07', '08:00')
    const to = t('2026-12-07', '09:30')
    expect(dueEventReminders([ev({}), ev({ start: '', end: '', remindMinutes: 0 }), ev({ remindMinutes: 0, deletedAt: 1 })], from, to)).toEqual([])
  })

  it('一天前的提醒會在前一天跳出；開始時提醒（0 分鐘）在開始時跳出', () => {
    const [r] = dueEventReminders([ev({ remindMinutes: 1440 })], t('2026-12-06', '08:59'), t('2026-12-06', '09:00'))
    expect(r).toMatchObject({ dateISO: '2026-12-07', minutes: 1440, key: 'e@2026-12-07@1440' })
    expect(dueEventReminders([ev({ remindMinutes: 0 })], t('2026-12-07', '08:59'), t('2026-12-07', '09:00'))).toHaveLength(1)
  })

  it('重複行程每一期都提醒，略過的那一期不提醒', () => {
    const e = ev({ remindMinutes: 5, recurrence: 'weekly', weekDays: [1, 3], excludedDates: ['2026-12-09'] })
    expect(dueEventReminders([e], t('2026-12-14', '08:54'), t('2026-12-14', '08:55'))).toHaveLength(1)
    expect(dueEventReminders([e], t('2026-12-09', '08:54'), t('2026-12-09', '08:55'))).toHaveLength(0)
    expect(dueEventReminders([e], t('2026-12-10', '08:54'), t('2026-12-10', '08:55'))).toHaveLength(0)
  })

  it('錯過超過 10 分鐘的不補提醒（打開 App 時不會一次跳出一堆）', () => {
    const e = ev({ remindMinutes: 0 })
    expect(dueEventReminders([e], t('2026-12-07', '06:00'), t('2026-12-07', '09:05'))).toHaveLength(1)
    expect(dueEventReminders([e], t('2026-12-07', '06:00'), t('2026-12-07', '09:11'))).toHaveLength(0)
  })

  it('跨日行程只在第一天的開始時間提醒', () => {
    const e = ev({ start: '22:00', end: '02:00', endDateISO: '2026-12-08', remindMinutes: 0 })
    expect(dueEventReminders([e], t('2026-12-07', '21:59'), t('2026-12-07', '22:00'))).toHaveLength(1)
    expect(dueEventReminders([e], t('2026-12-08', '21:59'), t('2026-12-08', '22:00'))).toHaveLength(0)
  })
})

describe('未來提醒的預先排程（iOS 本機通知）', () => {
  const from = t('2026-12-07', '08:55')

  it('由近到遠排列，已經過去的不排，筆數不超過上限', () => {
    const events = [ev({ id: 'later', dateISO: '2026-12-09', remindMinutes: 0 }), ev({ id: 'past', remindMinutes: 10 }), ev({ id: 'soon', remindMinutes: 0 })]
    const out = upcomingEventReminders(events, from, 10)
    expect(out.map((r) => r.event.id)).toEqual(['soon', 'later'])
    expect(out[0]!.fireAt).toBe(t('2026-12-07', '09:00').getTime())
    expect(upcomingEventReminders(events, from, 1).map((r) => r.event.id)).toEqual(['soon'])
  })

  it('單次行程不限多久以後；重複行程只排未來一段時間，略過的那一期不排', () => {
    expect(upcomingEventReminders([ev({ dateISO: '2027-12-07', remindMinutes: 0 })], from, 10)).toHaveLength(1)
    const daily = upcomingEventReminders([ev({ remindMinutes: 0, recurrence: 'daily', excludedDates: ['2026-12-08'] })], from, 999)
    expect(daily).toHaveLength(SCHEDULE_DAYS)
    expect(daily[1]!.dateISO).toBe('2026-12-09')
  })

  it('沒設提醒、整天、已刪除的行程不排；跨日行程只在第一天提醒', () => {
    expect(upcomingEventReminders([ev({}), ev({ start: '', end: '', remindMinutes: 0 }), ev({ remindMinutes: 0, deletedAt: 1 })], from, 10)).toEqual([])
    expect(upcomingEventReminders([ev({ endDateISO: '2026-12-09', remindMinutes: 0 })], from, 10).map((r) => r.dateISO)).toEqual(['2026-12-07'])
  })
})
