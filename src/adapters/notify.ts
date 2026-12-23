import { iconVersion } from '../brand/acaciaArt'

export type NotifyState = 'unsupported' | 'default' | 'granted' | 'denied'

/**
 * 系統通知轉接層。網頁版用瀏覽器的 Web Notification；iOS App 啟動時由 src/native/notifications.ts
 * 用 setNotifyAdapter 換成 iOS 本機通知，畫面與提醒規則都不用改。
 */
export interface NotifyAdapter {
  /** 行程提醒由系統預先排程（App 關掉也會跳出）；true 時 App 開著也不用再自己發行程通知 */
  readonly schedulesEvents: boolean
  state(): NotifyState
  request(): Promise<NotifyState>
  show(title: string, body: string, tag: string): void
}

const NOTIFY_ICON = `/icon-192.png?v=${iconVersion()}`

export const webNotify: NotifyAdapter = {
  schedulesEvents: false,
  state: () => (typeof Notification === 'undefined' ? 'unsupported' : Notification.permission),
  async request() {
    if (typeof Notification === 'undefined') return 'unsupported'
    try {
      return await Notification.requestPermission()
    } catch {
      return this.state()
    }
  },
  show(title, body, tag) {
    try {
      new Notification(title, { body, tag, icon: NOTIFY_ICON })
    } catch {
      // 部分行動瀏覽器只允許從 Service Worker 發通知，失敗時還有頁面內的提醒橫幅
    }
  },
}

let current: NotifyAdapter = webNotify
export const setNotifyAdapter = (a: NotifyAdapter) => {
  current = a
}

export const notifyState = (): NotifyState => current.state()

/** 行程提醒是否由系統預先排程（iOS App） */
export const eventsScheduledBySystem = () => current.schedulesEvents

/** 要在使用者按下按鈕時呼叫，瀏覽器才會跳出授權視窗 */
export const requestNotify = (): Promise<NotifyState> => current.request()

/** tag 相同的通知會互相取代，同一條規則不會堆出一排 */
export function showNotification(title: string, body: string, tag: string) {
  if (notifyState() === 'granted') current.show(title, body, tag)
}
